import type { Taille } from "../lib/types";

export interface WidgetProps {
  taille: Taille;
  /** Rendu dans la bibliothèque ou en mode Modifier : pas d'interaction. */
  apercu?: boolean;
}
