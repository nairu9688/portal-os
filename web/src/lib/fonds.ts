import { useEffect, useState } from "react";
import { bridge } from "./bridge";
import { persisted, uid } from "./store";
import type { Theme } from "./types";
import verre from "../../../design/wallpapers/verre-graphite.jpg";
import aube from "../../../design/wallpapers/aube-lac.jpg";

/**
 * Fond d'écran, enregistré sous forme de texte dans les réglages :
 * - "auto" : l'image du thème (Graphite pour Verre, Lac pour Aube) ;
 * - "verre-graphite", "aube-lac" : une des deux images fournies ;
 * - "couleur:#RRGGBB" : une couleur unie ;
 * - "degrade:<id>" : un dégradé prédéfini ;
 * - "photo:<id>" : une photo importée ;
 * - "photos" : toutes les photos importées, en alternance.
 */
export type FondId = string;

export const IMAGES: { id: FondId; nom: string }[] = [
  { id: "auto", nom: "Selon le thème" },
  { id: "verre-graphite", nom: "Graphite" },
  { id: "aube-lac", nom: "Lac à l'aube" },
];

export const COULEURS: { couleur: string; nom: string }[] = [
  { couleur: "#1B2A5C", nom: "Marine" },
  { couleur: "#1B2230", nom: "Encre" },
  { couleur: "#2F3B45", nom: "Ardoise" },
  { couleur: "#3A2A3F", nom: "Prune" },
  { couleur: "#5A2630", nom: "Bordeaux" },
  { couleur: "#2E4A3E", nom: "Sapin" },
  { couleur: "#6B5A45", nom: "Sable" },
  { couleur: "#0E0E12", nom: "Noir" },
];

export const DEGRADES: { id: string; nom: string; css: string }[] = [
  { id: "nuit-marine", nom: "Nuit marine", css: "linear-gradient(160deg, #24386F 0%, #1B2A5C 45%, #0B1024 100%)" },
  { id: "crepuscule", nom: "Crépuscule", css: "linear-gradient(170deg, #3B2D5C 0%, #8A4A63 55%, #D08A62 100%)" },
  { id: "aurore", nom: "Aurore", css: "linear-gradient(150deg, #0F2A3A 0%, #1F5A5A 50%, #5FA08A 100%)" },
  { id: "brume", nom: "Brume", css: "linear-gradient(180deg, #5A6478 0%, #3A4152 60%, #232733 100%)" },
  { id: "braise", nom: "Braise", css: "linear-gradient(160deg, #2A1414 0%, #6B2A22 55%, #C2643A 100%)" },
  { id: "lagon", nom: "Lagon", css: "linear-gradient(140deg, #0E3B5C 0%, #156B8A 50%, #3FA7B5 100%)" },
];

/** Identifiants des photos importées (les données sont stockées à part, une clé par photo). */
export const photosFond = persisted<string[]>("photos-fond", []);

const cleePhoto = (id: string) => "photo/" + id;
const cache = new Map<string, string>();

export function donneesPhoto(id: string): string | null {
  if (!cache.has(id)) {
    const v = bridge.storageGet(cleePhoto(id));
    if (!v) return null;
    cache.set(id, v);
  }
  return cache.get(id)!;
}

export const MAX_PHOTOS = 24;

/**
 * Réduit la photo à la taille de l'écran (côté long 1600 px, le Portal fait
 * 1280 × 800 et peut pivoter) puis l'enregistre en JPEG.
 */
export async function importerPhoto(fichier: File): Promise<string> {
  if (photosFond.get().length >= MAX_PHOTOS) throw new Error(`${MAX_PHOTOS} photos au maximum : supprime-en une d'abord.`);
  const url = URL.createObjectURL(fichier);
  try {
    const img = await chargerImage(url);
    const echelle = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const l = Math.round(img.naturalWidth * echelle);
    const h = Math.round(img.naturalHeight * echelle);
    const canvas = document.createElement("canvas");
    canvas.width = l;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(img, 0, 0, l, h);
    const donnees = canvas.toDataURL("image/jpeg", 0.85);
    const id = uid();
    try {
      bridge.storageSet(cleePhoto(id), donnees);
    } catch {
      throw new Error("Plus assez de place pour enregistrer cette photo.");
    }
    cache.set(id, donnees);
    photosFond.set((p) => [...p, id]);
    return id;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function chargerImage(url: string): Promise<HTMLImageElement> {
  return new Promise((ok, ko) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ko(new Error("Ce fichier n'est pas une image lisible."));
    img.src = url;
  });
}

export function supprimerPhoto(id: string) {
  photosFond.set((p) => p.filter((x) => x !== id));
  bridge.storageRemove(cleePhoto(id));
  cache.delete(id);
}

/** Propriétés CSS du fond (image, couleur ou dégradé). Null si la photo n'existe plus. */
export function styleFond(fond: FondId, theme: Theme): { backgroundImage?: string; backgroundColor?: string } {
  if (fond.startsWith("couleur:")) return { backgroundColor: fond.slice(8) };
  if (fond.startsWith("degrade:")) {
    const d = DEGRADES.find((x) => x.id === fond.slice(8));
    if (d) return { backgroundImage: d.css };
  }
  if (fond.startsWith("photo:")) {
    const donnees = donneesPhoto(fond.slice(6));
    if (donnees) return { backgroundImage: `url(${donnees})` };
  }
  const image = fond === "verre-graphite" ? verre : fond === "aube-lac" ? aube : theme === "aube" ? aube : verre;
  return { backgroundImage: `url(${image})` };
}

/** Luminance relative (0 = noir, 1 = blanc) d'une couleur #RRGGBB. */
export function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return 0;
  const [r, g, b] = m.slice(1).map((x) => {
    const c = parseInt(x, 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Opacité du voile noir posé sur le fond pour que le texte blanc reste lisible.
 * « auto » : aucun voile sur les fonds fournis, léger sur les photos,
 * et dosé selon la clarté pour une couleur unie.
 */
export function opaciteVoile(fond: FondId, voile: "auto" | "aucun" | "leger" | "fort"): number {
  if (voile === "aucun") return 0;
  if (voile === "leger") return 0.2;
  if (voile === "fort") return 0.42;
  if (fond.startsWith("photo")) return 0.22;
  if (fond.startsWith("couleur:")) {
    const l = luminance(fond.slice(8));
    return l > 0.18 ? Math.min(0.55, 0.15 + l * 0.5) : 0;
  }
  return 0;
}

/**
 * Diaporama : renvoie l'identifiant de la photo à afficher, en changeant toutes
 * les `minutes` minutes. Le choix dépend de l'heure, donc il reste stable au rechargement.
 */
export function usePhotoDuMoment(ids: string[], minutes: number): string | null {
  const [tranche, setTranche] = useState(() => Math.floor(Date.now() / (minutes * 60_000)));
  useEffect(() => {
    const t = setInterval(() => setTranche(Math.floor(Date.now() / (minutes * 60_000))), 15_000);
    return () => clearInterval(t);
  }, [minutes]);
  if (ids.length === 0) return null;
  return ids[tranche % ids.length];
}
