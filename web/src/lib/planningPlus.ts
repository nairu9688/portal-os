import { bridge } from "./bridge";
import { reglages } from "./etat";
import { useRessource, invaliderRessource } from "./ressource";
import type { Epreuve } from "./types";

/** Données de `GET /api/v1/widget` de Planning Plus (seuls les champs utilisés ici). */
export interface PPExamen {
  id: string;
  title: string;
  short: string;
  subject: string | null;
  color: string | null;
  start: string;
  location: string | null;
  teacher?: string | null;
  daysLeft: number;
  countdownText: string;
}

export interface PPDevoir {
  id: string;
  title: string;
  subject: string | null;
  color: string | null;
  due: string | null;
  dueLabel: string | null;
  overdue: boolean;
  dueToday: boolean;
  status: string;
}

export interface PPPostIt {
  id: string;
  content: string;
  color: string | null;
  pinned: boolean;
}

export interface PPSessionSoir {
  id: string;
  mode: string;
  status: string;
  startLabel: string;
  endLabel: string;
  ended: boolean;
  plannedMinutes: number;
  slotMinutes: number;
  items: { id: string; label: string; subject: string | null; color: string | null; minutes: number; done: boolean }[];
}

export interface PPChrono {
  running: boolean;
  startedAt?: string;
  label?: string;
  color?: string | null;
}

export interface PPWidget {
  ds: PPExamen[];
  kholles: PPExamen[];
  cb?: PPExamen | null;
  homework: PPDevoir[];
  streak: number;
  weekWork?: { realMinutes: number; plannedMinutes: number; byDay?: { short: string; minutes: number; isToday: boolean }[] };
  /** Matières pas travaillées depuis longtemps (days null : jamais). */
  neglected?: { name: string; color: string | null; days: number | null }[];
  notes?: PPPostIt[];
  tonight?: PPSessionSoir | null;
  focus?: PPChrono;
}

/** Couleurs des post-it de Planning Plus. */
export const COULEURS_POSTIT: Record<string, { fond: string; texte: string }> = {
  yellow: { fond: "#FBE38A", texte: "#3d3418" },
  pink: { fond: "#F7B6CF", texte: "#43202e" },
  blue: { fond: "#A9D2F7", texte: "#16304a" },
  green: { fond: "#B7E4B0", texte: "#1d3a1a" },
  orange: { fond: "#F9C58D", texte: "#45290f" },
  purple: { fond: "#CDB8F2", texte: "#2b1e47" },
};
export const couleurPostIt = (c: string | null) => COULEURS_POSTIT[c ?? "yellow"] ?? COULEURS_POSTIT.yellow;

/** Matières reconnues par l'API (clé → nom affiché). */
export const MATIERES_PP: { cle: string; nom: string }[] = [
  { cle: "maths", nom: "Maths" },
  { cle: "eco", nom: "Économie" },
  { cle: "droit", nom: "Droit" },
  { cle: "management", nom: "Management" },
  { cle: "anglais", nom: "Anglais" },
  { cle: "espagnol", nom: "Espagnol" },
  { cle: "lettres", nom: "Lettres" },
  { cle: "philo", nom: "Philo" },
];

async function ecrire(chemin: string, corps?: object) {
  const { base, jeton } = config();
  const rep = await bridge.http(base + chemin, {
    method: "POST",
    headers: { Authorization: "Bearer " + jeton, "Content-Type": "application/json" },
    body: corps ? JSON.stringify(corps) : "",
    timeoutMs: 15000,
  });
  if (rep.status === 403) throw new Error("Le jeton Planning Plus n'a pas le droit d'écriture");
  if (rep.status < 200 || rep.status >= 300) throw new Error("Planning Plus inaccessible (" + rep.status + ")");
  invaliderRessource("planning-plus");
  return rep.body ? JSON.parse(rep.body) : null;
}

/** Lance le chrono de travail sur une matière (le temps s'ajoute au réel de Planning Plus). */
/** Matière facultative : sans elle, session libre. */
export const demarrerChrono = (matiere = "") => ecrire("/api/v1/focus/start", matiere ? { subject: matiere } : {});
export const arreterChrono = () => ecrire("/api/v1/focus/stop");
export const ajouterPostIt = (content: string, color = "yellow") => ecrire("/api/v1/notes", { content, color });
export const rangerPostIt = (id: string) => ecrire(`/api/v1/notes/${id}/done`);


function config() {
  const { planningPlus, planningPlusJeton } = reglages.get().sources;
  return { base: planningPlus.replace(/\/+$/, ""), jeton: planningPlusJeton };
}

async function appel(chemin: string, methode = "GET") {
  const { base, jeton } = config();
  const rep = await bridge.http(base + chemin, { method: methode, headers: { Authorization: "Bearer " + jeton }, timeoutMs: 15000 });
  if (rep.status === 401) throw new Error("Jeton Planning Plus refusé");
  if (rep.status === 403) throw new Error("Le jeton n'a pas le droit d'écriture");
  if (rep.status < 200 || rep.status >= 300) throw new Error("Planning Plus inaccessible (" + rep.status + ")");
  return rep.body ? JSON.parse(rep.body) : null;
}

/** Planning Plus réglé (adresse et jeton) ? */
export function usePlanningPlusActif(): boolean {
  const s = reglages.use().sources;
  return !!(s.planningPlus && s.planningPlusJeton);
}

export function usePlanningPlus() {
  const actif = usePlanningPlusActif();
  const { planningPlus } = reglages.use().sources;
  return useRessource<PPWidget | null>(`planning-plus:${planningPlus}`, async () => (actif ? ((await appel("/api/v1/widget?days=7")) as PPWidget) : null), 10 * 60000);
}

/** Durée par défaut : l'API donne l'heure de début mais pas la fin. */
export function epreuvesDepuisPP(w: PPWidget): Epreuve[] {
  const conv = (e: PPExamen, type: Epreuve["type"], dureeMin: number): Epreuve => ({
    id: "pp-" + e.id,
    type,
    matiere: e.subject ?? e.short,
    debut: e.start,
    dureeMin,
    lieu: e.location ?? "",
  });
  return [...w.ds.map((e) => conv(e, "DS", 240)), ...w.kholles.map((e) => conv(e, "Khôlle", 60)), ...(w.cb ? [conv(w.cb, "Concours", 240)] : [])];
}

/** Coche un devoir dans Planning Plus (et donc dans Google Tasks). */
export async function devoirFait(id: string) {
  await appel(`/api/v1/homework/${id}/done`, "POST");
  invaliderRessource("planning-plus");
}

/** Ajoute un devoir dans Planning Plus (qui le recopie dans Google Tasks). */
export async function ajouterDevoir(titre: string) {
  const { base, jeton } = config();
  const rep = await bridge.http(base + "/api/v1/homework", {
    method: "POST",
    headers: { Authorization: "Bearer " + jeton, "Content-Type": "application/json" },
    body: JSON.stringify({ title: titre }),
    timeoutMs: 15000,
  });
  if (rep.status === 403) throw new Error("Le jeton n'a pas le droit d'écriture");
  if (rep.status < 200 || rep.status >= 300) throw new Error("Planning Plus inaccessible (" + rep.status + ")");
  invaliderRessource("planning-plus");
}

/** Lecture directe (hors React), pour l'assistant vocal. */
export async function lirePlanningPlus(): Promise<PPWidget | null> {
  const { base, jeton } = config();
  if (!base || !jeton) return null;
  return (await appel("/api/v1/widget?days=7")) as PPWidget;
}
