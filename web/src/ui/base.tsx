import type { CSSProperties, ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { aller } from "../lib/etat";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function Panneau({
  children,
  accent,
  className,
  style,
  onClick,
  testId,
}: {
  children?: ReactNode;
  accent?: boolean;
  className?: string;
  style?: CSSProperties;
  onClick?: () => void;
  testId?: string;
}) {
  return (
    <div
      data-testid={testId}
      className={cx("panneau", accent && "panneau-accent", onClick && "appui", className)}
      style={style}
      onClick={onClick}
    >
      {children}
    </div>
  );
}

/** Contrôle segmenté en capsule (Verre / Aube, Petit / Moyen / Grand…). */
export function Segments<T extends string>({
  options,
  valeur,
  onChange,
  taille = "normal",
  className,
  creux,
}: {
  options: { valeur: T; libelle: string }[];
  valeur: T;
  onChange: (v: T) => void;
  taille?: "normal" | "compact";
  className?: string;
  creux?: boolean;
}) {
  return (
    <div className={cx("flex items-center gap-1 rounded-full p-1", creux ? "creux" : "capsule", className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.valeur}
          role="tab"
          aria-selected={o.valeur === valeur}
          onClick={(e) => {
            e.stopPropagation();
            onChange(o.valeur);
          }}
          data-cible="etendue"
          className={cx(
            "appui cible-etendue rounded-full text-[17px] leading-[22px]",
            taille === "compact" ? "px-4 py-[7px]" : "px-5 py-[9px] min-h-[44px]",
            o.valeur === valeur ? "actif font-semibold" : "font-medium texte-2",
          )}
        >
          {o.libelle}
        </button>
      ))}
    </div>
  );
}

export function Bouton({
  children,
  onClick,
  variante = "capsule",
  className,
  icone,
  testId,
  disabled,
  label,
}: {
  children?: ReactNode;
  label?: string;
  onClick?: () => void;
  variante?: "capsule" | "plein" | "accent" | "creux";
  className?: string;
  icone?: ReactNode;
  testId?: string;
  disabled?: boolean;
}) {
  return (
    <button
      data-testid={testId}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      className={cx(
        "appui cible inline-flex items-center justify-center gap-2 rounded-full px-6 text-[18px] font-semibold leading-[24px]",
        variante === "capsule" && "capsule",
        variante === "plein" && "bg-white text-encre",
        variante === "accent" && "bg-[rgba(27,42,92,0.9)] text-white border border-white/20",
        variante === "creux" && "creux",
        disabled && "opacity-50",
        className,
      )}
    >
      {icone}
      {children}
    </button>
  );
}

export function BoutonRond({
  children,
  onClick,
  className,
  label,
  plein,
  taille = 56,
}: {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  label: string;
  plein?: boolean;
  taille?: number;
}) {
  return (
    <button
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      style={{ width: taille, height: taille }}
      className={cx(
        "appui flex flex-none items-center justify-center rounded-full",
        plein ? "bg-white text-encre" : "capsule",
        className,
      )}
    >
      {children}
    </button>
  );
}

/** En-tête des écrans secondaires : retour à l'accueil + titre + actions. */
export function EnTete({ titre, sousTitre, actions, retour = true }: { titre: string; sousTitre?: string; actions?: ReactNode; retour?: boolean }) {
  return (
    <div className="flex flex-none items-center gap-4 px-2 portrait:flex-wrap portrait:gap-y-3">
      {retour && (
        <BoutonRond label="Retour à l'accueil" onClick={() => aller("accueil")}>
          <ChevronLeft size={30} strokeWidth={1.75} />
        </BoutonRond>
      )}
      <div className="min-w-0 grow portrait:min-w-[300px]">
        <h1 className="text-[32px] font-semibold leading-[38px] tracking-[-0.01em]">{titre}</h1>
        {sousTitre && <p className="texte-2 text-[18px] leading-[24px]">{sousTitre}</p>}
      </div>
      {actions && <div className="flex flex-none items-center gap-3 portrait:ml-auto">{actions}</div>}
    </div>
  );
}

/** Petite étiquette « Exemple » pour signaler que la vraie source n'est pas branchée. */
export function Exemple({ visible = true }: { visible?: boolean }) {
  if (!visible) return null;
  return (
    <span className="creux texte-2 rounded-full px-3 py-[2px] text-[17px] font-medium leading-[22px]" title="Données d'exemple : source à régler dans les Réglages">
      Exemple
    </span>
  );
}

export function Interrupteur({ actif, onChange, label }: { actif: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={actif}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!actif);
      }}
      className="cible flex flex-none items-center justify-center"
    >
      <span className={cx("relative h-[34px] w-[60px] rounded-full transition-colors", actif ? "bg-[#4A6CF7]" : "bg-white/25")}>
        <span className={cx("absolute top-[3px] h-[28px] w-[28px] rounded-full bg-white shadow transition-all", actif ? "left-[29px]" : "left-[3px]")} />
      </span>
    </button>
  );
}

export function Vide({ titre, texte, action }: { titre: string; texte?: string; action?: ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-[24px] font-semibold leading-[30px]">{titre}</p>
      {texte && <p className="texte-2 max-w-[520px] text-[20px] leading-[28px]">{texte}</p>}
      {action}
    </div>
  );
}
