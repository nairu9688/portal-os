import { describe, expect, it } from "vitest";
import { ajouter, deplacer, deposer, envoyerVersPage, layoutValide, pagesValides, peutPlacer, placeLibre, redimensionner, sansPagesVides, versPortrait, pagesSuivantes } from "./layout";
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

describe("versPortrait", () => {
  const P = (kind: string, taille: "petit" | "moyen" | "grand", col: number, row: number) => ({ id: kind, kind: kind as never, taille, col, row });

  it("met la moitié gauche en haut et la moitié droite en dessous", () => {
    const l = [P("horloge", "moyen", 0, 0), P("cd", "petit", 2, 0), P("meteo", "petit", 3, 0), P("agenda", "moyen", 0, 1), P("assistant", "moyen", 2, 1)];
    const p = versPortrait(l);
    const pos = Object.fromEntries(p.map((x) => [x.id, [x.col, x.row]]));
    expect(pos).toEqual({ horloge: [0, 0], agenda: [0, 1], cd: [0, 2], meteo: [1, 2], assistant: [0, 3] });
  });

  it("replace un widget à cheval sur les deux moitiés", () => {
    const l = [P("a", "petit", 0, 0), P("b", "moyen", 1, 0), P("c", "petit", 3, 0)];
    const p = versPortrait(l);
    expect(p.find((x) => x.id === "b")).toMatchObject({ col: 0, row: 1 });
    expect(p).toHaveLength(3);
  });

  it("garde un grand widget entier", () => {
    const p = versPortrait([P("g", "grand", 2, 0), P("h", "moyen", 0, 0)]);
    expect(p.find((x) => x.id === "g")).toMatchObject({ col: 0, row: 2 });
  });
});

describe("pagesSuivantes", () => {
  it("range tous les widgets absents de la page 1, sans chevauchement", () => {
    const page1: Placement[] = [{ id: "a", kind: "horloge", taille: "moyen", col: 0, row: 0 }];
    const tous = ["horloge", "meteo", "agenda", "taches", "anki", "pomodoro", "musique"] as never[];
    const pages = pagesSuivantes(page1, tous, (k) => ((k as string) === "agenda" ? "grand" : "petit"));
    const kinds = pages.flat().map((p) => p.kind);
    expect(kinds).not.toContain("horloge");
    expect(kinds.sort()).toEqual(["agenda", "anki", "meteo", "musique", "pomodoro", "taches"]);
    for (const p of pages) expect(layoutValide(p)).toBe(true);
  });
});

describe("pages modifiables", () => {
  const p = (id: string, kind: string, taille: "petit" | "moyen" | "grand", col: number, row: number) => ({ id, kind: kind as never, taille, col, row });

  it("valide une liste de pages", () => {
    expect(pagesValides([[p("a", "meteo", "petit", 0, 0)], []])).toBe(true);
    expect(pagesValides([])).toBe(false);
    expect(pagesValides([[p("a", "meteo", "grand", 3, 0)]])).toBe(false);
  });

  it("envoie un widget vers une autre page, en le réduisant s'il le faut", () => {
    const pages = [[p("a", "agenda", "grand", 0, 0)], [p("b", "meteo", "grand", 0, 0), p("c", "horloge", "moyen", 2, 0)]];
    const r = envoyerVersPage(pages, 0, "a", 1, ["moyen", "grand"])!;
    expect(r[0]).toEqual([]);
    expect(r[1].find((x) => x.id === "a")).toMatchObject({ taille: "moyen", col: 2, row: 1 });
    expect(envoyerVersPage(pages, 0, "a", 0, ["grand"])).toBeNull();
  });

  it("retire les pages vides mais en garde toujours une", () => {
    expect(sansPagesVides([[], [p("a", "meteo", "petit", 0, 0)], []])).toHaveLength(1);
    expect(sansPagesVides([[], []])).toEqual([[]]);
  });
});
