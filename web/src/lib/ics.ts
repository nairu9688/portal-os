import type { Evenement } from "./types";

type Brut = Record<string, { valeur: string; params: string }>;

/**
 * Lecteur iCalendar minimal : suffisant pour l'adresse secrète iCal de Google Agenda
 * (VEVENT, DTSTART/DTEND en UTC, en heure locale ou en date seule, RRULE hebdomadaire simple).
 */
export function lireIcs(texte: string, depuis: Date, jusqua: Date): Evenement[] {
  const lignes = deplier(texte);
  const bruts: Brut[] = [];
  let ev: Brut | null = null;
  for (const ligne of lignes) {
    if (ligne === "BEGIN:VEVENT") ev = {};
    else if (ligne === "END:VEVENT") {
      if (ev) bruts.push(ev);
      ev = null;
    } else if (ev) {
      const i = ligne.indexOf(":");
      if (i < 0) continue;
      const [nom, ...params] = ligne.slice(0, i).split(";");
      const valeur = ligne.slice(i + 1);
      // Google écrit une ligne EXDATE par date annulée (vacances, jours fériés) : on les garde toutes.
      ev[nom] = { valeur: nom === "EXDATE" && ev.EXDATE ? ev.EXDATE.valeur + "," + valeur : valeur, params: params.join(";") };
    }
  }
  // Une séance modifiée à part (déplacée, annulée) remplace celle de la série : on retire l'originale.
  const remplacees = new Map<string, number[]>();
  for (const b of bruts) {
    const uid = b.UID?.valeur;
    if (uid && b["RECURRENCE-ID"]) remplacees.set(uid, [...(remplacees.get(uid) ?? []), lireDate(b["RECURRENCE-ID"].valeur).date.getTime()]);
  }
  const out = bruts.flatMap((b) => developper(b, depuis, jusqua, remplacees.get(b.UID?.valeur ?? "") ?? []));
  return out.sort((a, b) => a.debut.getTime() - b.debut.getTime());
}

function deplier(t: string): string[] {
  return t.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}

function lireDate(v: string): { date: Date; journee: boolean } {
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!m) return { date: new Date(NaN), journee: false };
  const [, a, mo, j, h, mi, s, z] = m;
  if (!h) return { date: new Date(+a, +mo - 1, +j), journee: true };
  if (z) return { date: new Date(Date.UTC(+a, +mo - 1, +j, +h, +mi, +s)), journee: false };
  // TZID ignoré : on suppose le fuseau de l'appareil (Paris).
  return { date: new Date(+a, +mo - 1, +j, +h, +mi, +s), journee: false };
}

function texteIcs(v = ""): string {
  return v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
}

const JOURS_RRULE = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

function developper(ev: Brut, depuis: Date, jusqua: Date, remplacees: number[]): Evenement[] {
  if (!ev.DTSTART) return [];
  if (ev.STATUS?.valeur === "CANCELLED") return [];
  const { date: debut, journee } = lireDate(ev.DTSTART.valeur);
  const fin = ev.DTEND ? lireDate(ev.DTEND.valeur).date : new Date(debut.getTime() + (journee ? 86400000 : 3600000));
  const duree = fin.getTime() - debut.getTime();
  const base = {
    titre: texteIcs(ev.SUMMARY?.valeur) || "Sans titre",
    lieu: texteIcs(ev.LOCATION?.valeur) || undefined,
    journee,
    source: "ical" as const,
  };
  const uid = ev.UID?.valeur ?? Math.random().toString(36);
  const dans = (d: Date) => d.getTime() + duree > depuis.getTime() && d.getTime() < jusqua.getTime();

  const rrule = ev.RRULE?.valeur;
  if (!rrule) return dans(debut) ? [{ id: uid, debut, fin, ...base }] : [];

  const regle = Object.fromEntries(rrule.split(";").map((p) => p.split("=")));
  const exclus = new Set([
    ...(ev.EXDATE?.valeur ?? "").split(",").filter(Boolean).map((v) => lireDate(v).date.getTime()),
    ...remplacees,
  ]);
  const limite = regle.UNTIL ? lireDate(regle.UNTIL).date : null;
  const max = regle.COUNT ? Number(regle.COUNT) : Infinity;
  const pas = Number(regle.INTERVAL ?? 1);
  const out: Evenement[] = [];
  if (regle.FREQ !== "DAILY" && regle.FREQ !== "WEEKLY") return dans(debut) ? [{ id: uid, debut, fin, ...base }] : [];
  const joursSemaine: number[] =
    regle.FREQ === "WEEKLY" && regle.BYDAY ? regle.BYDAY.split(",").map((j: string) => JOURS_RRULE.indexOf(j.slice(-2))) : [debut.getDay()];
  let n = 0;
  for (let i = 0; i < 800 && n < max; i++) {
    const d = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate() + i, debut.getHours(), debut.getMinutes(), debut.getSeconds());
    if (limite && d > limite) break;
    if (d > jusqua) break;
    const semaine = Math.floor(i / 7);
    if (regle.FREQ === "DAILY" && i % pas !== 0) continue;
    if (regle.FREQ === "WEEKLY" && (semaine % pas !== 0 || !joursSemaine.includes(d.getDay()))) continue;
    n++;
    if (exclus.has(d.getTime())) continue;
    if (dans(d)) out.push({ id: uid + "-" + i, debut: d, fin: new Date(d.getTime() + duree), ...base });
  }
  return out;
}
