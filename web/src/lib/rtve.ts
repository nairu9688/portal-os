import { bridge } from "./bridge";
import { memoire, persisted } from "./store";
import { useRessource } from "./ressource";

/**
 * RTVE sans l'app RTVE Play (qui exige les services Google) : les flux publics de RTVE,
 * lus directement dans Portal OS. Les épisodes complets des journaux sont en DASH non chiffré,
 * lisibles depuis la France, et RTVE autorise leur lecture depuis une page web (CORS ouvert).
 * Le direct de La 1 est réservé à l'Espagne : il n'est pas proposé.
 */

/** Journaux télévisés de RTVE dont les épisodes complets sont en ligne (identifiants de l'API RTVE). */
export const CATALOGUE: { id: string; nom: string; description: string }[] = [
  { id: "135931", nom: "Telediario Matinal", description: "Chaque matin, 7 h · environ 30 min" },
  { id: "45030", nom: "Telediario 1", description: "15 h, en semaine · environ 35 min" },
  { id: "135930", nom: "Telediario 2", description: "21 h, en semaine · environ 45 min" },
  { id: "135932", nom: "Telediario Fin de Semana", description: "Samedi et dimanche · environ 45 min" },
  { id: "1726", nom: "Telediario Internacional", description: "L'édition pour l'étranger · environ 30 min" },
  { id: "120150", nom: "Diario 24", description: "Canal 24 Horas · environ 3 h" },
  { id: "1631", nom: "Informe Semanal", description: "Magazine du samedi · environ 30 min" },
  { id: "1689", nom: "Parlamento", description: "La semaine au Parlement · environ 30 min" },
  { id: "1029778", nom: "Los Desayunos", description: "Débat du matin · environ 1 h" },
];

/** Journaux affichés (tous par défaut, dans l'ordre du catalogue). */
export const journauxChoisis = persisted<string[]>("rtve-journaux", CATALOGUE.map((c) => c.id));

export const DIRECTS = {
  // 24 Horas : la version HLS est lisible depuis la France.
  "24h": { nom: "24 Horas", url: "https://ztnr.rtve.es/ztnr/1694255.m3u8" },
} as const;
export type Direct = keyof typeof DIRECTS;

export interface Episode {
  id: string;
  titre: string;
  /** ms depuis 1970 */
  date: number;
  /** en secondes */
  duree: number;
  image?: string;
  url: string;
}

interface VideoApi {
  id: string;
  title: string;
  publicationDate: string;
  duration?: number;
  type?: { name?: string };
  thumbnail?: string;
  imageSEO?: string;
}

/** « 18-12-2026 14:55:00 » → horodatage local. */
export function dateRtve(s: string): number {
  const m = s.match(/(\d+)-(\d+)-(\d+) (\d+):(\d+):(\d+)/);
  if (!m) return 0;
  const [, j, mo, a, h, mi, se] = m.map(Number);
  return new Date(a, mo - 1, j, h, mi, se).getTime();
}

/** Garde les épisodes complets et les trie du plus récent au plus ancien. */
export function editionsCompletes(videos: VideoApi[]): Episode[] {
  return videos
    // Les « complets » de moins de 10 minutes sont des résumés (« Telediario en 4' »).
    .filter((v) => v.type?.name === "Completo" && (v.duration ?? 0) >= 10 * 60000)
    .map((v) => ({
      id: v.id,
      titre: v.title,
      date: dateRtve(v.publicationDate),
      duree: Math.round((v.duration ?? 0) / 1000),
      image: v.imageSEO ?? v.thumbnail,
      url: `https://ztnr.rtve.es/ztnr/${v.id}.mpd`,
    }))
    .sort((a, b) => b.date - a.date);
}

async function chargerEpisodes(programme: string): Promise<Episode[]> {
  const rep = await bridge.http(`https://www.rtve.es/api/programas/${programme}/videos.json?size=60`);
  if (rep.status !== 200) throw new Error("RTVE ne répond pas (" + rep.status + ")");
  return editionsCompletes((JSON.parse(rep.body) as { page: { items: VideoApi[] } }).page.items).slice(0, 12);
}

/** Derniers épisodes complets d'un journal. */
export function useEpisodes(programme: string | null) {
  return useRessource<Episode[]>(programme ? `rtve:${programme}` : null, () => chargerEpisodes(programme!), 15 * 60000);
}

/** Ce que joue le lecteur plein écran ; null quand il est fermé. */
export type Lecture = { type: "replay"; programme: string; episode: Episode } | { type: "direct"; chaine: Direct };
export const lecteurTve = memoire<Lecture | null>(null);

export const ouvrirDirect = (chaine: Direct) => lecteurTve.set({ type: "direct", chaine });
export const ouvrirEpisode = (programme: string, episode: Episode) => lecteurTve.set({ type: "replay", programme, episode });

/** Dernière édition complète d'un journal précis. */
export const dernierEpisode = (programme: string): Promise<Episode | null> => chargerEpisodes(programme).then((l) => l[0] ?? null);

/** Le plus récent des journaux choisis (pour la routine « JT espagnol » et la tuile TVE). */
export async function dernierJournal(): Promise<{ programme: string; episode: Episode } | null> {
  const ids = journauxChoisis.get();
  const listes = await Promise.all(ids.map((p) => chargerEpisodes(p).then((e) => e.slice(0, 1).map((ep) => ({ programme: p, episode: ep }))).catch(() => [])));
  return listes.flat().sort((a, b) => b.episode.date - a.episode.date)[0] ?? null;
}

export async function lancerDernierJournal() {
  const d = await dernierJournal();
  if (d) ouvrirEpisode(d.programme, d.episode);
}

export const nomJournal = (id: string) => CATALOGUE.find((c) => c.id === id)?.nom ?? "RTVE";
