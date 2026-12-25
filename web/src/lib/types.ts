export type Theme = "verre" | "aube";
export type Taille = "petit" | "moyen" | "grand";
export type Categorie = "Prépa" | "Infos" | "Médias" | "Maison";

export type WidgetKind =
  | "horloge"
  | "compte-a-rebours"
  | "meteo"
  | "agenda"
  | "assistant"
  | "daily-brief"
  | "daily-brief-en"
  | "daily-brief-es"
  | "taches"
  | "anki"
  | "musique"
  | "espanol"
  | "routines"
  | "prise"
  | "pomodoro"
  | "postits"
  | "playlists"
  | "session-travail"
  | "ecouter-brief"
  | "reveil"
  | "kholles"
  | "travail-semaine"
  | "photo"
  | "mot-du-jour"
  | "minuteurs"
  | "telediario"
  | "soleil"
  | "vacances";

/** Un widget posé sur l'accueil. col 0–3, row 0–1. */
export interface Placement {
  id: string;
  kind: WidgetKind;
  taille: Taille;
  col: number;
  row: number;
}

export type Ecran =
  | "accueil"
  | "apps"
  | "musique"
  | "watch"
  | "agenda"
  | "brief"
  | "espanol"
  | "tve"
  | "prepa"
  | "routines"
  | "reglages";

export type ActionRoutine =
  | { type: "podcast"; cible: string }
  | { type: "daily-brief" }
  | { type: "mode-nuit" }
  | { type: "reveil" }
  | { type: "prise"; cible: string; etat: "on" | "off" }
  | { type: "ouvrir-app"; cible: string }
  /** Daily Brief lu à voix haute (MP3 du site). */
  | { type: "brief-audio"; langue: "fr" | "en" | "es" }
  /** Dernière édition d'un journal de RTVE (« dernier » : le plus récent de tous). */
  | { type: "journal"; programme: string }
  | { type: "direct-24h" }
  /** `minutes` 0 : la musique continue. */
  | { type: "playlist"; id: string; minutes: number };

export interface ReglagesReveil {
  /** Durée du lever de soleil, en minutes (0 : aucun). */
  aube: number;
  /** Volume à atteindre, de 0 à 1. */
  volume: number;
  /** Carillon jusqu'au lever, avant les autres sons. */
  carillon: boolean;
}

export interface Routine {
  id: string;
  nom: string;
  /** « HH:MM » */
  heure: string;
  /** 1 = lundi … 7 = dimanche */
  jours: number[];
  /** Éléments joués à la suite. */
  actions: ActionRoutine[];
  active: boolean;
  /** Présent : la routine est un réveil soleil. */
  reveil?: ReglagesReveil;
  /** Minutes d'avance de l'alarme (lu par le natif) : la durée du lever de soleil. */
  avance?: number;
  /** Se désactive après avoir sonné. */
  uneFois?: boolean;
}

export type TypeEpreuve = "DS" | "Khôlle" | "Concours" | "Oral";

export interface Epreuve {
  id: string;
  type: TypeEpreuve;
  matiere: string;
  /** ISO local « 2026-12-18T14:00 » */
  debut: string;
  dureeMin: number;
  lieu: string;
}

export interface Tache {
  id: string;
  titre: string;
  faite: boolean;
}

export interface Evenement {
  id: string;
  titre: string;
  debut: Date;
  fin: Date;
  lieu?: string;
  journee?: boolean;
  source: "ical" | "exemple" | "prepa";
}

export type IA = "claude" | "gemini" | "muse";

export interface Souvenir {
  id: string;
  texte: string;
}
