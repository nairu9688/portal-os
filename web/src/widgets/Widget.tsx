import type { CSSProperties } from "react";
import type { Taille, Theme, WidgetKind } from "../lib/types";
import { REGISTRE } from "./registry";
import { cx } from "../ui/base";
import { aller } from "../lib/etat";

export const DIMENSIONS: Record<Taille, [number, number]> = {
  petit: [289, 290],
  moyen: [598, 290],
  grand: [598, 600],
};

/**
 * Un widget de l'accueil : `kind` choisit le composant dans le registre,
 * `taille` sa disposition, `theme` la matière du panneau (lu sur le document par défaut).
 */
export function Widget({
  kind,
  taille,
  theme,
  apercu,
  className,
  style,
}: {
  kind: WidgetKind;
  taille: Taille;
  theme?: Theme;
  apercu?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const def = REGISTRE[kind];
  const Composant = def.composant;
  const fond =
    def.fond === "accent" ? "panneau-accent" : def.fond === "anki" ? "!bg-[#5B4FC9]/90 !border-white/25" : "";
  return (
    <div
      data-theme={theme}
      data-widget={kind}
      data-taille={taille}
      className={cx("panneau h-full w-full overflow-hidden", fond, taille === "petit" ? "p-6" : "px-7 py-6", !apercu && def.ecran && "appui cursor-pointer", className)}
      style={style}
      onClick={() => !apercu && def.ecran && aller(def.ecran)}
    >
      <Composant taille={taille} apercu={apercu} />
    </div>
  );
}
