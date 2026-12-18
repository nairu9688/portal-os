import { useEffect, useState } from "react";
import { bridge, on, positionActuelle, type MediaState } from "./bridge";
import { cacheParoles } from "./etat";
import { lireLrc, type LigneParoles } from "./lrc";
import { memoire } from "./store";

/* ---------- Lecture en cours ---------- */

const media = memoire<MediaState | null>(bridge.media());
on("media", (m) => media.set((m as MediaState | null) ?? null));
// Filet de sécurité si un évènement natif se perd.
setInterval(() => {
  const m = bridge.media();
  const a = media.get();
  if (JSON.stringify(m) !== JSON.stringify(a)) media.set(m);
}, 5000);

export function useMedia(): MediaState | null {
  return media.use();
}

/** Position de lecture qui avance toute seule, rafraîchie `pasMs`. */
export function usePosition(m: MediaState | null, pasMs = 250): number {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!m?.enLecture) return;
    const t = setInterval(() => tick((n) => n + 1), pasMs);
    return () => clearInterval(t);
  }, [m, pasMs]);
  return m ? positionActuelle(m) : 0;
}

/* ---------- Paroles (LRCLIB) ---------- */

export type EtatParoles =
  | { etat: "chargement" }
  | { etat: "synchro"; lignes: LigneParoles[] }
  | { etat: "texte"; texte: string }
  | { etat: "aucune" }
  | { etat: "erreur" };

function cle(m: MediaState) {
  return `${m.artiste}|${m.titre}|${Math.round(m.dureeMs / 1000)}`.toLowerCase();
}

/** Convertit la réponse LRCLIB en texte à mettre en cache (« lrc: » ou « txt: »). */
function versCache(j: { syncedLyrics?: string | null; plainLyrics?: string | null; instrumental?: boolean } | null): string | null {
  if (!j || j.instrumental) return null;
  if (j.syncedLyrics) return "lrc:" + j.syncedLyrics;
  if (j.plainLyrics) return "txt:" + j.plainLyrics;
  return null;
}

export async function chercherParoles(m: Pick<MediaState, "titre" | "artiste" | "album" | "dureeMs">): Promise<string | null> {
  const p = new URLSearchParams({ track_name: m.titre, artist_name: m.artiste });
  if (m.album) p.set("album_name", m.album);
  if (m.dureeMs) p.set("duration", String(Math.round(m.dureeMs / 1000)));
  const r = await fetch("https://lrclib.net/api/get?" + p);
  if (r.ok) {
    const c = versCache(await r.json());
    if (c) return c;
  } else if (r.status !== 404) throw new Error("LRCLIB " + r.status);
  // Plan B : recherche plus large, en gardant une durée proche (± 4 s).
  const s = await fetch("https://lrclib.net/api/search?" + new URLSearchParams({ track_name: m.titre, artist_name: m.artiste }));
  if (!s.ok) throw new Error("LRCLIB " + s.status);
  const liste: { duration: number; syncedLyrics?: string; plainLyrics?: string; instrumental?: boolean }[] = await s.json();
  const proche = liste
    .filter((x) => !m.dureeMs || Math.abs(x.duration - m.dureeMs / 1000) <= 4)
    .sort((a, b) => Number(!!b.syncedLyrics) - Number(!!a.syncedLyrics))[0];
  return versCache(proche ?? null);
}

export function useParoles(m: MediaState | null): EtatParoles {
  const [etat, setEtat] = useState<EtatParoles>({ etat: "chargement" });
  const k = m ? cle(m) : "";
  useEffect(() => {
    if (!m) return;
    const enCache = cacheParoles.get()[k];
    const appliquer = (c: string | null) =>
      setEtat(
        c == null
          ? { etat: "aucune" }
          : c.startsWith("lrc:")
            ? { etat: "synchro", lignes: lireLrc(c.slice(4)) }
            : { etat: "texte", texte: c.slice(4) },
      );
    if (enCache !== undefined) return appliquer(enCache);
    let annule = false;
    setEtat({ etat: "chargement" });
    chercherParoles(m)
      .then((c) => {
        cacheParoles.set((all) => ({ ...limiter(all), [k]: c }));
        if (!annule) appliquer(c);
      })
      .catch(() => !annule && setEtat({ etat: "erreur" }));
    return () => {
      annule = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);
  return m ? etat : { etat: "aucune" };
}

/** Garde le cache sous 200 titres. */
function limiter(all: Record<string, string | null>) {
  const cles = Object.keys(all);
  if (cles.length < 200) return all;
  return Object.fromEntries(cles.slice(-150).map((c) => [c, all[c]]));
}
