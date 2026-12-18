import { bridge } from "./bridge";
import { epreuves, reglages } from "./etat";
import { lireIcs } from "./ics";
import { useRessource } from "./ressource";
import type { Epreuve, Evenement } from "./types";
import { agendaExemple, ANKI_EXEMPLE } from "../data/exemple";
import { BRIEF_EXEMPLE, type Brief } from "../data/brief";

/* ---------- Agenda ---------- */

function bornesDuJour(d: Date): [Date, Date] {
  const debut = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return [debut, new Date(debut.getTime() + 86400000)];
}

/** Agenda du jour : adresse iCal si elle est réglée, sinon exemple. */
export function useAgenda(jour = new Date()) {
  const { icalUrl } = reglages.use().sources;
  const cleJour = jour.toDateString();
  const r = useRessource<{ evenements: Evenement[]; exemple: boolean }>(
    `agenda:${icalUrl}:${cleJour}`,
    async () => {
      if (!icalUrl) return { evenements: agendaExemple(), exemple: true };
      const rep = await bridge.http(icalUrl.replace(/^webcal:/, "https:"));
      if (rep.status !== 200) throw new Error("Agenda inaccessible (" + rep.status + ")");
      const [debut, fin] = bornesDuJour(jour);
      return { evenements: lireIcs(rep.body, debut, fin), exemple: false };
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

export function useProchaineEpreuve(filtre?: (e: Epreuve) => boolean) {
  const liste = epreuves.use();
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
