import type { Placement, Taille, WidgetKind } from "./types";
import { uid } from "./store";

export const COLONNES = 4;
export const RANGEES = 2;

export const SPANS: Record<Taille, [number, number]> = {
  petit: [1, 1],
  moyen: [2, 1],
  grand: [2, 2],
};

export function cellules(p: Pick<Placement, "taille" | "col" | "row">): [number, number][] {
  const [w, h] = SPANS[p.taille];
  const out: [number, number][] = [];
  for (let c = p.col; c < p.col + w; c++) for (let r = p.row; r < p.row + h; r++) out.push([c, r]);
  return out;
}

export function tientDansLaGrille(p: Pick<Placement, "taille" | "col" | "row">): boolean {
  const [w, h] = SPANS[p.taille];
  return p.col >= 0 && p.row >= 0 && p.col + w <= COLONNES && p.row + h <= RANGEES;
}

function occupees(layout: Placement[], sauf?: string): Set<string> {
  const set = new Set<string>();
  for (const p of layout) if (p.id !== sauf) for (const [c, r] of cellules(p)) set.add(c + ":" + r);
  return set;
}

export function peutPlacer(layout: Placement[], p: Pick<Placement, "taille" | "col" | "row">, sauf?: string): boolean {
  if (!tientDansLaGrille(p)) return false;
  const occ = occupees(layout, sauf);
  return cellules(p).every(([c, r]) => !occ.has(c + ":" + r));
}

/** Première place libre, en lisant la grille ligne par ligne. */
export function placeLibre(layout: Placement[], taille: Taille): { col: number; row: number } | null {
  for (let row = 0; row < RANGEES; row++)
    for (let col = 0; col < COLONNES; col++) if (peutPlacer(layout, { taille, col, row })) return { col, row };
  return null;
}

export function ajouter(layout: Placement[], kind: WidgetKind, taille: Taille): Placement[] | null {
  const spot = placeLibre(layout, taille);
  if (!spot) return null;
  return [...layout, { id: uid(), kind, taille, ...spot }];
}

export function retirer(layout: Placement[], id: string): Placement[] {
  return layout.filter((p) => p.id !== id);
}

/** Recale une position pour que le widget reste dans la grille. */
export function recaler(taille: Taille, col: number, row: number) {
  const [w, h] = SPANS[taille];
  return {
    col: Math.max(0, Math.min(col, COLONNES - w)),
    row: Math.max(0, Math.min(row, RANGEES - h)),
  };
}

/**
 * Pose `cible` à sa position ; les widgets qu'il recouvre sont replacés
 * d'abord à l'ancienne place de `cible` si possible, sinon à la première place libre.
 * Renvoie null si l'un d'eux ne trouve plus de place.
 */
function poserEnDeplacant(layout: Placement[], cible: Placement, anciennePlace?: { col: number; row: number }): Placement[] | null {
  if (!tientDansLaGrille(cible)) return null;
  const zone = new Set(cellules(cible).map(([c, r]) => c + ":" + r));
  const deplaces: Placement[] = [];
  const restants: Placement[] = [];
  for (const p of layout) {
    if (p.id === cible.id) continue;
    if (cellules(p).some(([c, r]) => zone.has(c + ":" + r))) deplaces.push(p);
    else restants.push(p);
  }
  let resultat: Placement[] = [...restants, cible];
  for (const d of deplaces) {
    let spot: { col: number; row: number } | null = null;
    if (anciennePlace && peutPlacer(resultat, { taille: d.taille, ...anciennePlace })) spot = anciennePlace;
    spot = spot ?? placeLibre(resultat, d.taille);
    if (!spot) return null;
    resultat = [...resultat, { ...d, ...spot }];
  }
  return ordonner(resultat);
}

export function deplacer(layout: Placement[], id: string, col: number, row: number): Placement[] | null {
  const p = layout.find((x) => x.id === id);
  if (!p) return null;
  const pos = recaler(p.taille, col, row);
  if (pos.col === p.col && pos.row === p.row) return layout;
  return poserEnDeplacant(layout, { ...p, ...pos }, { col: p.col, row: p.row });
}

export function redimensionner(layout: Placement[], id: string, taille: Taille): Placement[] | null {
  const p = layout.find((x) => x.id === id);
  if (!p) return null;
  if (p.taille === taille) return layout;
  const pos = recaler(taille, p.col, p.row);
  return poserEnDeplacant(layout, { ...p, taille, ...pos });
}

/** Pose un nouveau widget à un endroit précis (glisser depuis la bibliothèque). */
export function deposer(layout: Placement[], kind: WidgetKind, taille: Taille, col: number, row: number): Placement[] | null {
  const pos = recaler(taille, col, row);
  return poserEnDeplacant(layout, { id: uid(), kind, taille, ...pos });
}

function ordonner(layout: Placement[]): Placement[] {
  return [...layout].sort((a, b) => a.row - b.row || a.col - b.col);
}

export function layoutValide(layout: unknown): layout is Placement[] {
  if (!Array.isArray(layout)) return false;
  const vus: Placement[] = [];
  for (const p of layout as Placement[]) {
    if (!p || typeof p.kind !== "string" || !(p.taille in SPANS)) return false;
    if (!peutPlacer(vus, p)) return false;
    vus.push(p);
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* Portrait : 2 colonnes × 4 rangées                                   */
/* ------------------------------------------------------------------ */

export const COLONNES_PORTRAIT = 2;
export const RANGEES_PORTRAIT = 4;

/**
 * Réorganise la disposition paysage (4 × 2) pour le portrait (2 × 4) :
 * la moitié gauche de l'accueil va en haut, la moitié droite en dessous.
 * Un widget à cheval sur les deux moitiés prend la première place libre ;
 * s'il n'y en a plus, il n'est pas affiché en portrait.
 */
export function versPortrait(layout: Placement[]): Placement[] {
  const occ = new Set<string>();
  const libre = (taille: Taille, col: number, row: number) => {
    const [w, h] = SPANS[taille];
    if (col < 0 || row < 0 || col + w > COLONNES_PORTRAIT || row + h > RANGEES_PORTRAIT) return false;
    for (let c = col; c < col + w; c++) for (let r = row; r < row + h; r++) if (occ.has(c + ":" + r)) return false;
    return true;
  };
  const prendre = (p: Placement, col: number, row: number): Placement => {
    const [w, h] = SPANS[p.taille];
    for (let c = col; c < col + w; c++) for (let r = row; r < row + h; r++) occ.add(c + ":" + r);
    return { ...p, col, row };
  };
  const ordre = [...layout].sort((a, b) => (a.col >= 2 ? 1 : 0) - (b.col >= 2 ? 1 : 0) || a.row - b.row || a.col - b.col);
  const places: Placement[] = [];
  const reportes: Placement[] = [];
  for (const p of ordre) {
    const [w] = SPANS[p.taille];
    const aCheval = p.col < 2 && p.col + w > 2;
    const col = p.col % 2;
    const row = p.row + (p.col >= 2 ? 2 : 0);
    if (!aCheval && libre(p.taille, col, row)) places.push(prendre(p, col, row));
    else reportes.push(p);
  }
  for (const p of reportes) {
    let place: Placement | null = null;
    for (let row = 0; row < RANGEES_PORTRAIT && !place; row++)
      for (let col = 0; col < COLONNES_PORTRAIT && !place; col++) if (libre(p.taille, col, row)) place = prendre(p, col, row);
    if (place) places.push(place);
  }
  return places;
}

/* ------------------------------------------------------------------ */
/* Pages suivantes de l'accueil : tous les widgets absents de la page 1 */
/* ------------------------------------------------------------------ */

/** Toutes les pages doivent être des dispositions valides, avec au moins une page. */
export function pagesValides(pages: unknown): pages is Placement[][] {
  return Array.isArray(pages) && pages.length > 0 && pages.every((p) => layoutValide(p));
}

/** Les sortes de widgets déjà posées, toutes pages confondues (un widget n'apparaît qu'une fois). */
export function sortesPresentes(pages: Placement[][]): Set<WidgetKind> {
  return new Set(pages.flat().map((p) => p.kind));
}

/** Retire les pages vides (sauf s'il n'en reste qu'une). */
export function sansPagesVides(pages: Placement[][]): Placement[][] {
  const pleines = pages.filter((p) => p.length > 0);
  return pleines.length ? pleines : [[]];
}

/** Envoie un widget d'une page à une autre, à la première place libre (taille gardée, sinon plus petite). */
export function envoyerVersPage(pages: Placement[][], de: number, id: string, vers: number, tailles: Taille[]): Placement[][] | null {
  const p = pages[de]?.find((x) => x.id === id);
  if (!p || !pages[vers] || de === vers) return null;
  const ordre = [p.taille, ...(["moyen", "petit", "grand"] as Taille[]).filter((t) => t !== p.taille && tailles.includes(t))];
  for (const t of ordre) {
    const spot = placeLibre(pages[vers], t);
    if (spot) {
      return pages.map((page, i) => (i === de ? page.filter((x) => x.id !== id) : i === vers ? [...page, { ...p, taille: t, ...spot }] : page));
    }
  }
  return null;
}

/**
 * Range, page après page (grille 4 × 2), les widgets qui ne sont pas sur la page 1,
 * chacun dans sa taille par défaut. Un widget trop grand pour la place restante passe à la page suivante.
 */
export function pagesSuivantes(page1: Placement[], tous: WidgetKind[], tailleDefaut: (k: WidgetKind) => Taille): Placement[][] {
  const presents = new Set(page1.map((p) => p.kind));
  const pages: Placement[][] = [];
  let page: Placement[] = [];
  for (const kind of tous.filter((k) => !presents.has(k))) {
    const taille = tailleDefaut(kind);
    let spot = placeLibre(page, taille);
    if (!spot) {
      pages.push(page);
      page = [];
      spot = placeLibre(page, taille);
    }
    if (spot) page.push({ id: "auto-" + kind, kind, taille, ...spot });
  }
  if (page.length) pages.push(page);
  return pages;
}
