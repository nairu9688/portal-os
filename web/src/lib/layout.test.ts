import { describe, expect, it } from "vitest";
import { ajouter, deplacer, deposer, layoutValide, peutPlacer, placeLibre, redimensionner } from "./layout";
import type { Placement } from "./types";

const base: Placement[] = [
  { id: "h", kind: "horloge", taille: "moyen", col: 0, row: 0 },
  { id: "d", kind: "compte-a-rebours", taille: "petit", col: 2, row: 0 },
  { id: "m", kind: "meteo", taille: "petit", col: 3, row: 0 },
  { id: "a", kind: "agenda", taille: "moyen", col: 0, row: 1 },
  { id: "s", kind: "assistant", taille: "moyen", col: 2, row: 1 },
];

describe("grille d'accueil", () => {
  it("la disposition par défaut est valide et pleine", () => {
    expect(layoutValide(base)).toBe(true);
    expect(placeLibre(base, "petit")).toBeNull();
  });

  it("refuse un widget qui déborde", () => {
    expect(peutPlacer([], { taille: "moyen", col: 3, row: 0 })).toBe(false);
    expect(peutPlacer([], { taille: "grand", col: 0, row: 1 })).toBe(false);
  });

  it("ajoute à la première place libre", () => {
    const l = ajouter(base.filter((p) => p.id !== "m"), "anki", "petit")!;
    expect(l.find((p) => p.kind === "anki")).toMatchObject({ col: 3, row: 0 });
    expect(ajouter(base, "anki", "petit")).toBeNull();
  });

  it("échange deux petits widgets", () => {
    const l = deplacer(base, "d", 3, 0)!;
    expect(l.find((p) => p.id === "d")).toMatchObject({ col: 3, row: 0 });
    expect(l.find((p) => p.id === "m")).toMatchObject({ col: 2, row: 0 });
    expect(layoutValide(l)).toBe(true);
  });

  it("échange deux moyens entre rangées", () => {
    const l = deplacer(base, "h", 0, 1)!;
    expect(l.find((p) => p.id === "h")).toMatchObject({ col: 0, row: 1 });
    expect(l.find((p) => p.id === "a")).toMatchObject({ col: 0, row: 0 });
  });

  it("recale un moyen lâché sur la dernière colonne", () => {
    const l = deplacer(base, "h", 3, 0)!;
    expect(l.find((p) => p.id === "h")).toMatchObject({ col: 2, row: 0 });
    expect(layoutValide(l)).toBe(true);
  });

  it("passer en grand déplace les voisins ou échoue proprement", () => {
    expect(redimensionner(base, "h", "grand")).toBeNull();
    const sansAgenda = base.filter((p) => p.id !== "a");
    const l = redimensionner(sansAgenda, "h", "grand")!;
    expect(l.find((p) => p.id === "h")).toMatchObject({ taille: "grand", col: 0, row: 0 });
    expect(layoutValide(l)).toBe(true);
  });

  it("dépose un widget de la bibliothèque sur une case vide", () => {
    const l = deposer(base.filter((p) => p.id !== "s"), "musique", "moyen", 3, 1)!;
    expect(l.find((p) => p.kind === "musique")).toMatchObject({ col: 2, row: 1 });
  });

  it("rejette une disposition corrompue", () => {
    expect(layoutValide([{ ...base[0] }, { ...base[0], id: "x" }])).toBe(false);
    expect(layoutValide("n'importe quoi")).toBe(false);
  });
});
