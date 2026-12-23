import { useEffect, useState } from "react";
import { bridge, on, positionActuelle, type MediaState } from "./bridge";
import { cacheParoles, reglages } from "./etat";
import { lireLrc, type LigneParoles } from "./lrc";
import { memoire, persisted } from "./store";

/* ---------- Lecture en cours ---------- */

const media = memoire<MediaState | null>(bridge.media());
on("media", (m) => media.set((m as MediaState | null) ?? null));
// Filet de sécurité si un évènement natif se perd.
setInterval(() => {
  const m = bridge.media();
  const a = media.get();
  if (!memeMedia(m, a)) media.set(m);
}, 5000);

/** Même lecture ? La position est comparée à l'instant présent : à moins d'une seconde près, rien n'a changé. */
export function memeMedia(a: MediaState | null, b: MediaState | null): boolean {
  if (!a || !b) return a === b;
  const { positionMs: _p1, horodatage: _h1, ...resteA } = a;
  const { positionMs: _p2, horodatage: _h2, ...resteB } = b;
  return Math.abs(positionActuelle(a) - positionActuelle(b)) < 1000 && JSON.stringify(resteA) === JSON.stringify(resteB);
}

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
    // Paroles synchronisées d'abord, puis la version dont la durée colle le mieux au morceau.
    .sort(
      (a, b) =>
        Number(!!b.syncedLyrics) - Number(!!a.syncedLyrics) ||
        Math.abs(a.duration - m.dureeMs / 1000) - Math.abs(b.duration - m.dureeMs / 1000),
    )[0];
  return versCache(proche ?? null);
}

/* ---------- Décalage des paroles, mémorisé par morceau ---------- */

/** Décalage propre à chaque morceau (ms, positif = paroles plus tôt), qui remplace le réglage général. */
export const decalagesParMorceau = persisted<Record<string, number>>("decalages-paroles", {});

export function cleMorceau(m: Pick<MediaState, "artiste" | "titre">) {
  return `${m.artiste}|${m.titre}`.toLowerCase();
}

/** Décalage à appliquer à ce morceau, et s'il lui est propre ou vient du réglage général. */
export function useDecalage(m: MediaState | null): { valeur: number; propre: boolean } {
  const general = reglages.use().decalageParoles;
  const parMorceau = decalagesParMorceau.use();
  if (!m) return { valeur: general, propre: false };
  const v = parMorceau[cleMorceau(m)];
  return v === undefined ? { valeur: general, propre: false } : { valeur: v, propre: true };
}

export function reglerDecalage(m: MediaState, ms: number) {
  const valeur = Math.round(ms / 50) * 50;
  decalagesParMorceau.set((d) => {
    const cles = Object.keys(d);
    const reste = cles.length >= 500 ? Object.fromEntries(cles.slice(-400).map((k) => [k, d[k]])) : d;
    return { ...reste, [cleMorceau(m)]: valeur };
  });
}

export function oublierDecalage(m: MediaState) {
  decalagesParMorceau.set((d) => {
    const { [cleMorceau(m)]: _, ...reste } = d;
    return reste;
  });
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
