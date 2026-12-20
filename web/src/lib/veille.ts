import { useEffect, useMemo, useState } from "react";
import { bridge, on } from "./bridge";
import { photosFond, donneesPhoto } from "./fonds";
import { memoire, persisted } from "./store";

/** Une photo à montrer : adresse, taille d'origine (pour savoir si elle est en portrait), date de prise de vue. */
export interface PhotoVeille {
  id: string;
  url: string;
  largeur: number;
  hauteur: number;
  date?: number;
  album?: string;
}

export type ModeVeille = "alterner" | "sans-photo" | "magazine-sombre" | "galerie" | "cadre" | "diptyque" | "mosaique" | "kenburns" | "horloge" | "polaroid" | "magazine" | "pellicule" | "hublot" | "tableau" | "musique" | "nuit";

export const MODES_VEILLE: { id: ModeVeille; nom: string; description: string }[] = [
  { id: "alterner", nom: "Tout alterner", description: "Passe d'un style avec photos à l'autre" },
  { id: "sans-photo", nom: "Sans photo", description: "Magazine et Tableau de bord sans tes photos, quand tu reçois du monde" },
  { id: "galerie", nom: "Galerie", description: "Photo en plein écran, heure et météo par-dessus, lecture en cours sur le côté" },
  { id: "cadre", nom: "Cadre", description: "Photo entière posée sur un fond flou, heure et infos à côté" },
  { id: "diptyque", nom: "Diptyque", description: "Deux photos en portrait côte à côte" },
  { id: "mosaique", nom: "Mosaïque", description: "Plusieurs photos et une tuile horloge, qui changent une à une" },
  { id: "kenburns", nom: "Travelling", description: "Photo en plein écran qui avance lentement, heure discrète" },
  { id: "horloge", nom: "Grande horloge", description: "L'heure en très grand sur la photo assombrie" },
  { id: "polaroid", nom: "Polaroïds", description: "Tirages posés en vrac sur une table, un nouveau arrive à chaque fois" },
  { id: "magazine", nom: "Magazine", description: "Mise en page éditoriale : grande photo, heure et date en serif" },
  { id: "magazine-sombre", nom: "Magazine sombre", description: "La même mise en page, en sombre" },
  { id: "pellicule", nom: "Pellicule", description: "Une bande de photos qui défile lentement sous l'heure" },
  { id: "hublot", nom: "Hublot", description: "Photo dans un cercle, entourée de l'avancée de la journée" },
  { id: "tableau", nom: "Tableau de bord", description: "Agenda, météo des prochains jours et une photo, d'un coup d'œil" },
  { id: "musique", nom: "Musique", description: "Pochette, titre et ligne de paroles en cours" },
  { id: "nuit", nom: "Nuit", description: "Fond noir, heure faiblement éclairée" },
];

/** Styles avec photos parcourus par « Tout alterner » (sans les styles de musique ni la nuit). */
export const STYLES_ALTERNES: ModeVeille[] = ["galerie", "cadre", "diptyque", "mosaique", "kenburns", "horloge", "polaroid", "magazine", "magazine-sombre", "pellicule", "hublot", "tableau"];

export interface ReglagesVeille {
  mode: ModeVeille;
  /** Styles parcourus par l'alternance (tous par défaut ; un seul = ce style uniquement). */
  styles: ModeVeille[];
  /** « Tout alterner » : secondes par style. */
  dureeStyle: number;
  /** Mode invités : aucune photo personnelle, ni en veille ni en fond d'écran. */
  photosMasquees: boolean;
  /** Passer en mode Musique quand quelque chose joue. */
  musiqueAuto: boolean;
  /** Passer en mode Nuit la nuit. */
  nuitAuto: boolean;
  nuitDebut: string;
  nuitFin: string;
  /** Secondes par photo. */
  duree: number;
  /** Minutes sans toucher l'écran avant la veille (0 = jamais). */
  delai: number;
  /** Adresse de l'album partagé iCloud (gardée sur l'appareil, jamais dans le code). */
  albumIcloud: string;
  /** Dernière synchronisation de l'album (ms). */
  derniereSync: number;
  /** Luminosité qui suit l'heure pendant la veille. */
  luminositeAuto: boolean;
  /** Post-it de Planning Plus sur la veille. */
  postIts: boolean;
}

export const veilleReglages = persisted<ReglagesVeille>("veille", {
  mode: "alterner",
  styles: [...STYLES_ALTERNES],
  dureeStyle: 30,
  photosMasquees: false,
  musiqueAuto: true,
  nuitAuto: true,
  nuitDebut: "23:00",
  nuitFin: "06:00",
  duree: 20,
  delai: 5,
  albumIcloud: "",
  derniereSync: 0,
  luminositeAuto: true,
  postIts: true,
});

/** Choix fait en touchant les boutons musique pendant l'alternance (le temps de la veille). */
export const forcageVeille = memoire<ModeVeille | null>(null);

/** Photos de démonstration servies par Vite (dossier ignoré par Git) pour les aperçus. */
export const photosDemo = memoire<PhotoVeille[]>([]);

export async function chargerDemo() {
  try {
    const r = await fetch("./demo-veille/index.json");
    if (r.ok) photosDemo.set(await r.json());
  } catch {
    /* pas de démo */
  }
}

/* ---------- Album iCloud (synchronisé par le Portal) ---------- */

export const photosAlbum = memoire<PhotoVeille[]>(bridge.photosAlbum<PhotoVeille>());
export const etatSync = memoire<{ fait?: number; total?: number; erreur?: string; termine?: boolean } | null>(null);

/** À appeler une fois : écoute la synchronisation et la relance toutes les 6 heures. */
export function brancherAlbum() {
  on("veille-photos", (e) => photosAlbum.set((typeof e === "string" ? JSON.parse(e) : e) as PhotoVeille[]));
  on("veille-sync", (e) => {
    const etat = (typeof e === "string" ? JSON.parse(e) : e) as NonNullable<ReturnType<typeof etatSync.get>>;
    etatSync.set(etat);
    if (etat.termine) veilleReglages.set((v) => ({ ...v, derniereSync: Date.now() }));
  });
  const verifier = () => {
    const v = veilleReglages.get();
    if (v.albumIcloud && Date.now() - v.derniereSync > 6 * 3600_000) synchroniserAlbum();
  };
  verifier();
  setInterval(verifier, 30 * 60_000);
}

export function synchroniserAlbum() {
  const { albumIcloud } = veilleReglages.get();
  if (!albumIcloud) return;
  etatSync.set({ fait: 0 });
  bridge.synchroniserAlbum(albumIcloud);
}

/** Mélange stable pour la journée : un ordre différent chaque jour, sans répétition. */
function melangeDuJour<T>(liste: T[]): T[] {
  const graine = Math.floor(Date.now() / 86_400_000);
  const r = [...liste];
  let x = graine;
  for (let i = r.length - 1; i > 0; i--) {
    x = (x * 1103515245 + 12345) % 2147483648;
    const j = x % (i + 1);
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/** Les photos disponibles : démo (aperçus), album iCloud, sinon photos importées dans les Réglages. */
export function usePhotosVeille(): PhotoVeille[] {
  const demo = photosDemo.use();
  const album = photosAlbum.use();
  const ids = photosFond.use();
  return useMemo(() => {
    if (demo.length) return demo;
    if (album.length) return melangeDuJour(album);
    return ids
      .map((id) => ({ id, url: donneesPhoto(id) ?? "", largeur: 1600, hauteur: 1000 }))
      .filter((p) => p.url);
  }, [demo, album, ids]);
}

/* ---------- Déclenchement : après quelques minutes sans toucher l'écran ---------- */

export const veilleActive = memoire(false);

export function lancerVeille() {
  veilleActive.set(true);
}

export function quitterVeille() {
  veilleActive.set(false);
  decalages.set({ photo: 0, style: 0 });
}

export const estPortrait = (p: PhotoVeille) => p.hauteur > p.largeur * 1.05;

/** Index de la photo en cours, qui avance toutes les `secondes`. `depart` décale le point de départ. */
/** Pour les aperçus : « ?depart=1 » commence le diaporama à la 2e photo. */
const DEPART_APERCU = Number(new URLSearchParams(location.search).get("depart") ?? 0) || 0;

/**
 * Avancées manuelles pendant la veille : glisser change de photo, la flèche change de style.
 * Remises à zéro quand la veille se ferme.
 */
export const decalages = memoire({ photo: 0, style: 0 });

export function photoSuivante(sens: 1 | -1) {
  decalages.set((d) => ({ ...d, photo: d.photo + sens }));
}

export function styleSuivant() {
  decalages.set((d) => ({ ...d, style: d.style + 1 }));
}

/**
 * Index qui avance toutes les `secondes`. Avec `manuel`, il suit aussi les gestes
 * (« photo » ou « style ») et le minuteur repart de zéro après chaque geste.
 */
export function useDiaporama(n: number, secondes: number, depart = DEPART_APERCU, manuel?: "photo" | "style"): number {
  const [i, setI] = useState(depart);
  const [, tic] = useState(0);
  const d = decalages.use();
  const geste = manuel ? d[manuel] : 0;
  const parHorloge = manuel === "photo";
  useEffect(() => {
    if (n < 2) return;
    if (parHorloge) {
      // Prochain changement calé sur l'horloge : tous les styles partagent la même position dans l'album.
      let t = 0;
      const planifier = () => {
        const ms = secondes * 1000;
        t = window.setTimeout(() => {
          tic((x) => x + 1);
          planifier();
        }, ms - (Date.now() % ms) + 20);
      };
      planifier();
      return () => clearTimeout(t);
    }
    const t = setInterval(() => setI((x) => (x + 1) % n), secondes * 1000);
    return () => clearInterval(t);
  }, [n, secondes, geste, parHorloge]);
  if (!n) return 0;
  // Photos : position = temps écoulé (en tranches de `secondes`), donc l'album défile en entier
  // avant qu'une photo revienne, même quand le style change.
  const base = parHorloge ? Math.floor(Date.now() / (secondes * 1000)) + depart : i;
  return (((base + geste) % n) + n) % n;
}

/** Vrai entre `debut` et `fin` (« 23:00 » → « 07:00 » passe minuit). */
export function dansPlage(d: Date, debut: string, fin: string): boolean {
  const m = d.getHours() * 60 + d.getMinutes();
  const [a, b] = [debut, fin].map((s) => {
    const [h, mi] = s.split(":").map(Number);
    return h * 60 + mi;
  });
  return a <= b ? m >= a && m < b : m >= a || m < b;
}

/**
 * Luminosité conseillée selon l'heure (0 à 1) : pleine en journée, plus douce le soir,
 * très basse la nuit. Transitions progressives sur une heure.
 */
export function luminositeSelonHeure(d: Date): number {
  const h = d.getHours() + d.getMinutes() / 60;
  const points: [number, number][] = [
    [0, 0.04],
    [6.5, 0.04],
    [7.5, 0.7],
    [9, 1],
    [18, 1],
    [20, 0.6],
    [22, 0.3],
    [23, 0.08],
    [24, 0.04],
  ];
  for (let k = 1; k < points.length; k++) {
    const [h0, v0] = points[k - 1];
    const [h1, v1] = points[k];
    if (h <= h1) return v0 + ((h - h0) / (h1 - h0)) * (v1 - v0);
  }
  return 0.04;
}
