import { useMemo } from "react";
import { bridge } from "./bridge";
import { epreuves, reglages, taches } from "./etat";
import { memoire, uid } from "./store";
import { lireIcs } from "./ics";
import { useRessource } from "./ressource";
import type { Epreuve, Evenement } from "./types";
import { agendaExemple, ANKI_EXEMPLE } from "../data/exemple";
import { BRIEF_EXEMPLE, type Brief } from "../data/brief";
import { ajouterDevoir, devoirFait, epreuvesDepuisPP, usePlanningPlus } from "./planningPlus";

/* ---------- Agenda ---------- */

function bornesDuJour(d: Date): [Date, Date] {
  const debut = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return [debut, new Date(debut.getTime() + 86400000)];
}

/** Les adresses iCal réglées (plusieurs agendas possibles, séparés par des espaces ou des retours à la ligne). */
export function adressesIcal(texte: string): string[] {
  return texte
    .split(/\s+/)
    .map((u) => u.trim().replace(/^webcal:/, "https:"))
    .filter((u) => /^https?:\/\//.test(u));
}

/** Agenda du jour : tous les agendas iCal réglés, fusionnés et triés ; sinon exemple. */
export function useAgenda(jour = new Date()) {
  const { icalUrl } = reglages.use().sources;
  const cleJour = jour.toDateString();
  const r = useRessource<{ evenements: Evenement[]; exemple: boolean }>(
    `agenda:${icalUrl}:${cleJour}`,
    async () => {
      const adresses = adressesIcal(icalUrl);
      if (!adresses.length) return { evenements: agendaExemple(), exemple: true };
      const [debut, fin] = bornesDuJour(jour);
      const reponses = await Promise.all(adresses.map((u) => bridge.http(u).catch(() => null)));
      const lus = reponses.filter((rep) => rep && rep.status === 200);
      if (!lus.length) throw new Error("Agenda inaccessible");
      const evenements = lus.flatMap((rep, k) => lireIcs(rep!.body, debut, fin).map((e) => ({ ...e, id: `${k}-${e.id}` })));
      evenements.sort((a, b) => a.debut.getTime() - b.debut.getTime());
      return { evenements, exemple: false };
    },
    15 * 60000,
  );
  return r;
}

/* ---------- Prépa ---------- */

export function dateEpreuve(e: Epreuve): Date {
  return new Date(e.debut);
}

/** Épreuves à venir (ou en cours), triées. */
export function prochainesEpreuves(liste: Epreuve[], maintenant = new Date()): Epreuve[] {
  return liste
    .filter((e) => dateEpreuve(e).getTime() + e.dureeMin * 60000 > maintenant.getTime())
    .sort((a, b) => dateEpreuve(a).getTime() - dateEpreuve(b).getTime());
}

/** Épreuves : celles de Planning Plus s'il est réglé, sinon la liste saisie dans Prépa. */
export function useEpreuves(): { liste: Epreuve[]; source: "planning-plus" | "local" } {
  const locales = epreuves.use();
  const pp = usePlanningPlus();
  if (pp.data) return { liste: epreuvesDepuisPP(pp.data), source: "planning-plus" };
  return { liste: locales, source: "local" };
}

export function useProchaineEpreuve(filtre?: (e: Epreuve) => boolean) {
  const { liste } = useEpreuves();
  return prochainesEpreuves(filtre ? liste.filter(filtre) : liste)[0];
}

/* ---------- Anki (AnkiConnect) ---------- */

export interface Anki {
  dues: number;
  serie: number;
  nouvelles: number;
  exemple: boolean;
}

async function ankiConnect(base: string, action: string, params: object = {}) {
  const rep = await bridge.http(base, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, version: 6, params }),
    timeoutMs: 5000,
  });
  const j = JSON.parse(rep.body);
  if (j.error) throw new Error(j.error);
  return j.result;
}

/** Série : nombre de jours consécutifs avec des révisions, jusqu'à aujourd'hui ou hier. */
export function calculerSerie(jours: [string, number][], aujourdhui = new Date()): number {
  const fait = new Set(jours.filter(([, n]) => n > 0).map(([d]) => d));
  const cle = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const d = new Date(aujourdhui);
  if (!fait.has(cle(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (fait.has(cle(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function useAnki() {
  const { ankiConnect: base } = reglages.use().sources;
  return useRessource<Anki>(
    `anki:${base}`,
    async () => {
      if (!base) return { ...ANKI_EXEMPLE, exemple: true };
      const dues: number[] = await ankiConnect(base, "findCards", { query: "is:due" });
      const nouvelles: number[] = await ankiConnect(base, "findCards", { query: "is:new" });
      const parJour: [string, number][] = await ankiConnect(base, "getNumCardsReviewedByDay");
      return { dues: dues.length, nouvelles: nouvelles.length, serie: calculerSerie(parJour), exemple: false };
    },
    5 * 60000,
  );
}

/* ---------- Daily Brief ---------- */

export function useBrief() {
  const { briefUrl } = reglages.use().sources;
  return useRessource<Brief & { exemple: boolean }>(
    `brief:${briefUrl}`,
    async () => {
      if (!briefUrl) return { ...BRIEF_EXEMPLE, exemple: true };
      const rep = await bridge.http(briefUrl);
      if (rep.status !== 200) throw new Error("Daily Brief inaccessible (" + rep.status + ")");
      return { ...(JSON.parse(rep.body) as Brief), exemple: false };
    },
    30 * 60000,
  );
}

/* ---------- Tâches : devoirs Planning Plus (Google Tasks) ou liste locale ---------- */

export interface TacheAffichee {
  id: string;
  titre: string;
  faite: boolean;
  detail?: string;
  couleur?: string | null;
}

const faitesPP = memoire<string[]>([]);

export function useTaches(): {
  liste: TacheAffichee[];
  source: "planning-plus" | "local";
  basculer: (id: string) => void;
  supprimer?: (id: string) => void;
  ajouter: (titre: string) => Promise<void>;
  erreur?: string;
} {
  const locales = taches.use();
  const pp = usePlanningPlus();
  const faites = faitesPP.use();
  if (pp.data) {
    const liste = pp.data.homework
      .filter((h) => h.status !== "done" && h.status !== "fait")
      .map((h) => ({
        id: h.id,
        titre: h.title,
        faite: faites.includes(h.id),
        detail: [h.subject, h.dueLabel].filter(Boolean).join(" · "),
        couleur: h.color,
      }));
    return {
      liste,
      source: "planning-plus",
      basculer: (id) => {
        if (faitesPP.get().includes(id)) return;
        faitesPP.set((f) => [...f, id]);
        devoirFait(id).catch(() => faitesPP.set((f) => f.filter((x) => x !== id)));
      },
      ajouter: ajouterDevoir,
    };
  }
  return {
    liste: locales,
    source: "local",
    basculer: (id) => taches.set((l) => l.map((x) => (x.id === id ? { ...x, faite: !x.faite } : x))),
    supprimer: (id) => taches.set((l) => l.filter((x) => x.id !== id)),
    ajouter: async (titre) => taches.set((l) => [{ id: uid(), titre, faite: false }, ...l]),
  };
}

/* ---------- Agenda sur plusieurs jours (vues 3 jours et semaine) ---------- */

/** Les agendas iCal bruts, téléchargés une fois pour toutes les vues (15 min). */
function useIcalBruts() {
  const { icalUrl } = reglages.use().sources;
  return useRessource<string[] | null>(
    `ical-brut:${icalUrl}`,
    async () => {
      const adresses = adressesIcal(icalUrl);
      if (!adresses.length) return null;
      const reponses = await Promise.all(adresses.map((u) => bridge.http(u).catch(() => null)));
      const corps = reponses.filter((r) => r && r.status === 200).map((r) => r!.body);
      if (!corps.length) throw new Error("Agenda inaccessible");
      return corps;
    },
    15 * 60000,
  );
}

/** Évènements de `nbJours` jours à partir de `debut` (minuit), tous agendas fusionnés. */
export function useAgendaPeriode(debut: Date, nbJours: number) {
  const bruts = useIcalBruts();
  const fin = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate() + nbJours);
  const cle = `${debut.toDateString()}:${nbJours}`;
  const evenements = useMemo(() => {
    if (bruts.data === null) {
      // Pas d'agenda réglé : l'exemple, seulement s'il tombe dans la période.
      return agendaExemple().filter((e) => e.debut >= debut && e.debut < fin);
    }
    if (!bruts.data) return [];
    const liste = bruts.data.flatMap((texte, k) => lireIcs(texte, debut, fin).map((e) => ({ ...e, id: `${k}-${e.id}` })));
    return liste.sort((a, b) => a.debut.getTime() - b.debut.getTime());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bruts.data, cle]);
  return { evenements, exemple: bruts.data === null, erreur: bruts.erreur, chargement: bruts.data === undefined && !bruts.erreur };
}
