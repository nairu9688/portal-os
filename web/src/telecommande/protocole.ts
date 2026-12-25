/** Ce que se disent le téléphone et le Portal (voir Telecommande.kt et lib/telecommande.ts). Sans aucune dépendance. */

export type ActionTelecommande = "ecran" | "theme" | "nuit" | "veille" | "assistant" | "journal" | "playlist" | "post-it" | "devoir" | "minuteur" | "briefs" | "lecture";

export const ECRANS_TELECOMMANDE = [
  { id: "accueil", nom: "Accueil" },
  { id: "agenda", nom: "Agenda" },
  { id: "prepa", nom: "Prépa" },
  { id: "brief", nom: "Daily Brief" },
  { id: "espanol", nom: "Español" },
  { id: "musique", nom: "Now Playing" },
  { id: "watch", nom: "Watch" },
  { id: "tve", nom: "RTVE" },
  { id: "routines", nom: "Routines" },
  { id: "apps", nom: "Apps" },
  { id: "reglages", nom: "Réglages" },
] as const;

/** État de l'interface du Portal. */
export interface EtatWeb {
  ecran: string;
  nuit: boolean;
  veille: boolean;
  tve: boolean;
  assistant: boolean;
  nomAssistant: string;
  theme: "verre" | "aube";
  minuteurs: { nom: string; fin: number }[];
  /** Daily Brief audio ou suite en cours. */
  lecture?: { nom: string; rang: string; enLecture: boolean; audio: boolean; suite: boolean } | null;
  playlists: { id: string; nom: string; image?: string; couleur: string }[];
}

export interface MediaDistant {
  titre: string;
  artiste: string;
  album: string;
  dureeMs: number;
  positionMs: number;
  horodatage: number;
  enLecture: boolean;
  source: string;
  paquet: string;
}

export interface ControlesDistants {
  volume: number;
  volumeMax: number;
  luminosite: number;
}

/** État de la caméra du Portal. */
export interface CameraDistante {
  autorisee: boolean;
  usage: "gemini" | null;
}

export interface AppDistante {
  label: string;
  package: string;
}
