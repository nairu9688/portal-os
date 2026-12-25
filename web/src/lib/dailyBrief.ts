import { bridge } from "./bridge";
import { reglages } from "./etat";
import { useRessource } from "./ressource";
import { EDITION_EXEMPLE } from "../data/brief";
import { palabraDelDia, PALABRAS } from "../data/palabras";

/** Site Daily Brief de Naïm (API publique, sans connexion). Remplaçable dans Réglages → Sources. */
export const DAILY_BRIEF_DEFAUT = "https://daily-brief-naim1.vercel.app";

export type LangueBrief = "fr" | "en" | "es";

export interface Photo {
  src: string;
  width?: number;
  height?: number;
  author?: string;
  license?: string;
}

export interface Lieu {
  name: string;
  lon: number;
  lat: number;
  primary?: boolean;
}

export type Visuel =
  | { type: "photo"; query?: string; photo?: Photo | null }
  | { type: "map"; caption?: string; projection?: string; places?: Lieu[] }
  | { type: string; [cle: string]: unknown };

export interface Sujet {
  id: string;
  kicker?: string;
  title: string;
  summary: string;
  stats?: { value: string; label: string }[];
  quote?: { text: string; speaker?: string; translation?: string | null } | null;
  divergences?: { outlet?: string; text?: string; view?: string }[];
  visual?: Visuel | null;
  prepa?: { subject?: string; text?: string } | null;
  sources?: { outlet: string; url?: string }[];
}

export interface Rubrique {
  key: string;
  title: string;
  stories: Sujet[];
  briefs?: { outlet: string; title: string; url?: string }[];
}

export interface Edition {
  date: string;
  lang: LangueBrief;
  langs: LangueBrief[];
  headline: string;
  light?: boolean;
  generatedAt: string;
  morningBrief: { lead: string; text: string; rubric?: string; storyId?: string }[];
  sections: Rubrique[];
  vocab?: { title?: string; words: { term: string; pos?: string; translation: string; example?: string }[] } | null;
}

export type EditionChargee = Edition & { exemple: boolean };

export function baseBrief(): string {
  const u = reglages.get().sources.briefUrl.trim();
  return (u || DAILY_BRIEF_DEFAUT).replace(/\/+$/, "").replace(/\/api\/portal\/editions?.*$/, "");
}

/** Une édition du Daily Brief (la dernière publiée si `date` est absente). */
export function useEdition(langue: LangueBrief, date?: string) {
  const { briefUrl } = reglages.use().sources;
  return useRessource<EditionChargee>(
    `edition:${briefUrl}:${langue}:${date ?? ""}`,
    async () => {
      const q = new URLSearchParams({ lang: langue });
      if (date) q.set("date", date);
      try {
        const rep = await bridge.http(`${baseBrief()}/api/portal/edition?${q}`);
        if (rep.status !== 200) throw new Error(String(rep.status));
        return { ...(JSON.parse(rep.body) as Edition), exemple: false };
      } catch {
        // Hors ligne ou site indisponible : on montre l'exemple, signalé comme tel.
        return { ...EDITION_EXEMPLE[langue], exemple: true };
      }
    },
    20 * 60000,
  );
}

/** Dates des dernières éditions (archive), de la plus récente à la plus ancienne. */
export function useArchiveBrief() {
  const { briefUrl } = reglages.use().sources;
  return useRessource<string[]>(
    `archive:${briefUrl}`,
    async () => {
      try {
        const rep = await bridge.http(`${baseBrief()}/api/portal/editions?limit=30`);
        if (rep.status !== 200) return [];
        return (JSON.parse(rep.body) as { date: string }[]).map((e) => e.date);
      } catch {
        return [];
      }
    },
    60 * 60000,
  );
}

/** Tous les sujets d'une édition, dans l'ordre des rubriques. */
export function sujets(e: Edition): (Sujet & { rubrique: string })[] {
  return e.sections.flatMap((s) => s.stories.map((st) => ({ ...st, rubrique: s.title })));
}

/** Photo d'un sujet, s'il en a une. */
export function photoDe(s: Sujet): Photo | undefined {
  const v = s.visual;
  if (v && v.type === "photo" && (v as { photo?: Photo | null }).photo?.src) return (v as { photo: Photo }).photo;
  return undefined;
}

const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** « Samedi 19 décembre 2026 » à partir de « 2026-12-19 ». */
export function dateEdition(iso: string): string {
  const [a, m, j] = iso.split("-").map(Number);
  const d = new Date(a, m - 1, j);
  const t = `${JOURS[d.getDay()]} ${j} ${MOIS[m - 1]} ${a}`;
  return t[0].toUpperCase() + t.slice(1);
}

/** Date locale du jour au format AAAA-MM-JJ. */
export function aujourdhuiIso(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Mot du jour : le vocabulaire de l'édition espagnole du Daily Brief, sinon la liste locale. */
export function useMotDuJour() {
  const { data } = useEdition("es");
  const mots = data?.vocab?.words ?? [];
  if (mots.length) {
    const [m, ...suite] = mots;
    return { mot: m.term, sens: m.translation, exemple: m.example ?? "", autres: suite.map((x) => x.term) };
  }
  const p = palabraDelDia();
  return { ...p, autres: PALABRAS.filter((x) => x.mot !== p.mot).slice(0, 3).map((a) => a.mot) };
}

