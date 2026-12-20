import { bridge } from "./bridge";
import { memoire } from "./store";
import { useRessource } from "./ressource";

/**
 * RTVE sans l'app RTVE Play (qui exige les services Google) : les flux publics de RTVE,
 * lus directement dans Portal OS. Le direct et les Telediario complets sont en DASH non chiffré,
 * et RTVE autorise leur lecture depuis une page web (CORS ouvert).
 */
export type ChaineTve = "la1" | "24h" | "telediario";

export const DIRECTS: Record<"la1" | "24h", { nom: string; url: string }> = {
  la1: { nom: "La 1", url: "https://ztnr.rtve.es/ztnr/1688877.mpd" },
  // 24 Horas : la version HLS est lisible depuis la France ; La 1 en direct est réservée à l'Espagne (VPN).
  "24h": { nom: "24 Horas", url: "https://ztnr.rtve.es/ztnr/1694255.m3u8" },
};

/** Programmes dont on cherche la dernière édition complète : Telediario 1 (15 h) et Telediario 2 (21 h). */
const PROGRAMMES = ["45030", "135930"];

export interface Edition {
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

/** Garde les éditions complètes et les trie de la plus récente à la plus ancienne. */
export function editionsCompletes(videos: VideoApi[]): Edition[] {
  return videos
    .filter((v) => v.type?.name === "Completo")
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

/** Les derniers Telediario complets (TD1 et TD2 mélangés). */
export function useTelediarios() {
  return useRessource<Edition[]>(
    "rtve:telediario",
    async () => {
      const listes = await Promise.all(
        PROGRAMMES.map(async (p) => {
          const rep = await bridge.http(`https://www.rtve.es/api/programas/${p}/videos.json?size=40`);
          if (rep.status !== 200) return [];
          return (JSON.parse(rep.body) as { page: { items: VideoApi[] } }).page.items;
        }),
      );
      return editionsCompletes(listes.flat()).slice(0, 6);
    },
    15 * 60000,
  );
}

/** Lecteur plein écran : null quand il est fermé. */
export const lecteurTve = memoire<{ chaine: ChaineTve; edition?: string } | null>(null);

export const ouvrirTve = (chaine: ChaineTve = "telediario") => lecteurTve.set({ chaine });
