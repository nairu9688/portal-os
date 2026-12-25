import type { ComponentType } from "react";
import type { Categorie, Ecran, Taille, WidgetKind } from "../lib/types";
import type { WidgetProps } from "./types";
import { Assistant, DailyBrief, DailyBriefEn, DailyBriefEs, Horloge, Meteo } from "./infos";
import { Agenda, Anki, CompteARebours, Pomodoro, Taches } from "./prepa";
import { Espanol, Musique } from "./medias";
import { Prise, Routines } from "./maison";
import { PostIts } from "./postits";
import { Playlists, SessionTravail } from "./raccourcis";
import { EcouterBrief, Kholles, Minuteurs, MotDuJour, Photo, Reveil, Soleil, Telediario, TravailSemaine, VacancesWidget } from "./plus";

export interface DefinitionWidget {
  kind: WidgetKind;
  nom: string;
  categorie: Categorie;
  tailles: Taille[];
  composant: ComponentType<WidgetProps>;
  /** Écran ouvert quand on touche le widget. */
  ecran?: Ecran;
  /** Panneau plein (bleu marine, violet…) au lieu de la matière du thème. */
  fond?: "accent" | "anki";
  /** Pastille de la bibliothèque */
  couleur: string;
  sigle: string;
}

/** Registre central : tout widget de l'accueil est déclaré ici. */
export const REGISTRE: Record<WidgetKind, DefinitionWidget> = {
  horloge: { kind: "horloge", nom: "Horloge et salutation", categorie: "Infos", tailles: ["petit", "moyen", "grand"], composant: Horloge, couleur: "#64748B", sigle: "H" },
  "compte-a-rebours": { kind: "compte-a-rebours", nom: "Prochain DS", categorie: "Prépa", tailles: ["petit", "moyen"], composant: CompteARebours, ecran: "prepa", fond: "accent", couleur: "#1B2A5C", sigle: "DS" },
  meteo: { kind: "meteo", nom: "Météo", categorie: "Infos", tailles: ["petit", "moyen", "grand"], composant: Meteo, couleur: "#3B82F6", sigle: "M" },
  agenda: { kind: "agenda", nom: "Agenda du jour", categorie: "Prépa", tailles: ["moyen", "grand"], composant: Agenda, ecran: "agenda", couleur: "#0EA5E9", sigle: "A" },
  assistant: { kind: "assistant", nom: "Assistant", categorie: "Infos", tailles: ["moyen", "grand"], composant: Assistant, couleur: "#D97757", sigle: "IA" },
  "daily-brief": { kind: "daily-brief", nom: "Daily Brief · Français", categorie: "Infos", tailles: ["petit", "moyen", "grand"], composant: DailyBrief, ecran: "brief", couleur: "#F29A4A", sigle: "FR" },
  "daily-brief-en": { kind: "daily-brief-en", nom: "Daily Brief · English", categorie: "Infos", tailles: ["petit", "moyen", "grand"], composant: DailyBriefEn, ecran: "brief", couleur: "#16A34A", sigle: "EN" },
  "daily-brief-es": { kind: "daily-brief-es", nom: "Daily Brief · Español", categorie: "Infos", tailles: ["petit", "moyen", "grand"], composant: DailyBriefEs, ecran: "brief", couleur: "#CA8A04", sigle: "ES" },
  taches: { kind: "taches", nom: "Google Tasks", categorie: "Prépa", tailles: ["petit", "moyen", "grand"], composant: Taches, ecran: "agenda", couleur: "#34A86B", sigle: "T" },
  anki: { kind: "anki", nom: "Révisions Anki", categorie: "Prépa", tailles: ["petit", "moyen"], composant: Anki, ecran: "prepa", fond: "anki", couleur: "#7B68EE", sigle: "A" },
  postits: { kind: "postits", nom: "Post-it", categorie: "Prépa", tailles: ["petit", "moyen", "grand"], composant: PostIts, ecran: "prepa", couleur: "#E8B930", sigle: "PI" },
  "session-travail": { kind: "session-travail", nom: "Session de travail", categorie: "Prépa", tailles: ["petit", "moyen", "grand"], composant: SessionTravail, ecran: "prepa", couleur: "#2563EB", sigle: "S" },
  pomodoro: { kind: "pomodoro", nom: "Pomodoro", categorie: "Prépa", tailles: ["petit", "moyen"], composant: Pomodoro, couleur: "#E85D5D", sigle: "P" },
  musique: { kind: "musique", nom: "Musique · AirPlay", categorie: "Médias", tailles: ["petit", "moyen", "grand"], composant: Musique, ecran: "musique", couleur: "#FA2D55", sigle: "♪" },
  playlists: { kind: "playlists", nom: "Playlists", categorie: "Médias", tailles: ["petit", "moyen", "grand"], composant: Playlists, couleur: "#FA2D55", sigle: "PL" },
  espanol: { kind: "espanol", nom: "Español · JT et articles", categorie: "Médias", tailles: ["moyen", "grand"], composant: Espanol, ecran: "espanol", couleur: "#C8102E", sigle: "ES" },
  routines: { kind: "routines", nom: "Routines", categorie: "Maison", tailles: ["petit", "moyen", "grand"], composant: Routines, ecran: "routines", couleur: "#6B7280", sigle: "R" },
  "ecouter-brief": { kind: "ecouter-brief", nom: "Écouter le Daily Brief", categorie: "Infos", tailles: ["petit", "moyen"], composant: EcouterBrief, ecran: "brief", couleur: "#F29A4A", sigle: "EB" },
  telediario: { kind: "telediario", nom: "Dernier Telediario", categorie: "Médias", tailles: ["petit", "moyen", "grand"], composant: Telediario, ecran: "tve", couleur: "#C8102E", sigle: "TD" },
  reveil: { kind: "reveil", nom: "Réveil soleil", categorie: "Maison", tailles: ["petit", "moyen"], composant: Reveil, ecran: "routines", couleur: "#F59E0B", sigle: "RS" },
  minuteurs: { kind: "minuteurs", nom: "Minuteur", categorie: "Maison", tailles: ["petit", "moyen"], composant: Minuteurs, couleur: "#0D9488", sigle: "MN" },
  photo: { kind: "photo", nom: "Photo de l'album", categorie: "Maison", tailles: ["petit", "moyen", "grand"], composant: Photo, couleur: "#DB2777", sigle: "PH" },
  kholles: { kind: "kholles", nom: "Prochaines khôlles", categorie: "Prépa", tailles: ["petit", "moyen", "grand"], composant: Kholles, ecran: "prepa", couleur: "#9333EA", sigle: "K" },
  "travail-semaine": { kind: "travail-semaine", nom: "Travail de la semaine", categorie: "Prépa", tailles: ["petit", "moyen", "grand"], composant: TravailSemaine, ecran: "prepa", couleur: "#0284C7", sigle: "TS" },
  vacances: { kind: "vacances", nom: "Vacances", categorie: "Prépa", tailles: ["petit", "moyen"], composant: VacancesWidget, couleur: "#10B981", sigle: "V" },
  "mot-du-jour": { kind: "mot-du-jour", nom: "Palabra del día", categorie: "Prépa", tailles: ["petit", "moyen"], composant: MotDuJour, couleur: "#CA8A04", sigle: "MJ" },
  soleil: { kind: "soleil", nom: "Lever et coucher du soleil", categorie: "Infos", tailles: ["petit", "moyen"], composant: Soleil, couleur: "#F97316", sigle: "SO" },
  prise: { kind: "prise", nom: "Prise connectée", categorie: "Maison", tailles: ["petit"], composant: Prise, couleur: "#EAB308", sigle: "P" },
};

export const WIDGETS = Object.values(REGISTRE);
export const CATEGORIES: Categorie[] = ["Prépa", "Infos", "Médias", "Maison"];
export const LIBELLE_TAILLE: Record<Taille, string> = { petit: "Petit", moyen: "Moyen", grand: "Grand" };
export const INITIALE_TAILLE: Record<Taille, string> = { petit: "P", moyen: "M", grand: "G" };
