import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { migrerRoutines, routines } from "./etat";
import { arreterSuite, lancerSuite, suite, suivant } from "./enchainement";
import { arreterReveil, avancement, declencherReveil, heureVisee, luminositeAube, repousser, reveilSoleil } from "./reveil";
import type { Routine } from "./types";

const r: Routine = { id: "rv", nom: "Réveil", heure: "07:00", jours: [1, 2, 3, 4, 5], active: true, actions: [], reveil: { aube: 20, volume: 0.6, carillon: true }, avance: 20 };
const le = (h: number, m: number, j = 28) => new Date(2026, 11, j, h, m);

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  arreterReveil();
  arreterSuite();
  vi.useRealTimers();
});

describe("réveil soleil", () => {
  it("vise la bonne heure, même autour de minuit", () => {
    expect(heureVisee(r, le(6, 40))).toBe(le(7, 0).getTime());
    expect(heureVisee({ ...r, heure: "00:10" }, le(23, 50))).toBe(le(0, 10, 29).getTime());
  });
  it("se lève doucement, sonne à l'heure, et la seconde alarme ne le relance pas", () => {
    vi.setSystemTime(le(6, 40));
    declencherReveil(r);
    expect(reveilSoleil.get()?.phase).toBe("aube");
    vi.advanceTimersByTime(10 * 60_000);
    expect(avancement(reveilSoleil.get()!, Date.now())).toBeCloseTo(0.5, 2);
    vi.advanceTimersByTime(10 * 60_000 + 1000);
    expect(reveilSoleil.get()?.phase).toBe("sonne");
    declencherReveil(r);
    expect(reveilSoleil.get()?.phase).toBe("sonne");
    arreterReveil();
    declencherReveil(r);
    expect(reveilSoleil.get()).toBeNull();
  });
  it("sonne tout de suite si le Portal a redémarré pendant l'aube", () => {
    vi.setSystemTime(le(7, 0, 29));
    declencherReveil(r);
    vi.advanceTimersByTime(1000);
    expect(reveilSoleil.get()?.phase).toBe("sonne");
  });
  it("« Encore 9 min » resonne 9 minutes plus tard", () => {
    vi.setSystemTime(le(7, 0, 30));
    declencherReveil(r);
    vi.advanceTimersByTime(1000);
    repousser();
    vi.advanceTimersByTime(8 * 60_000);
    expect(reveilSoleil.get()?.phase).toBe("repousse");
    vi.advanceTimersByTime(61_000);
    expect(reveilSoleil.get()?.phase).toBe("sonne");
  });
  it("s'arrête seul au bout de 45 minutes sans personne", () => {
    vi.setSystemTime(new Date(2027, 0, 4, 7, 0));
    declencherReveil(r);
    vi.advanceTimersByTime(46 * 60_000);
    expect(reveilSoleil.get()).toBeNull();
  });
  it("un réveil ponctuel se désactive après avoir sonné", () => {
    vi.setSystemTime(le(7, 0, 31));
    routines.set([{ ...r, id: "une", uneFois: true }]);
    declencherReveil(routines.get()[0]);
    expect(routines.get()[0].active).toBe(false);
  });
  it("la lumière monte sans à-coup", () => {
    expect(luminositeAube(0)).toBeCloseTo(0.01);
    expect(luminositeAube(0.5)).toBeLessThan(0.3);
    expect(luminositeAube(1)).toBe(1);
  });
});

describe("suites", () => {
  it("convertit les anciennes routines", () => {
    const [a] = migrerRoutines([{ id: "1", nom: "JT", heure: "07:30", jours: [1], active: true, action: { type: "jt-espagnol" } }]);
    expect(a.actions).toEqual([{ type: "journal", programme: "dernier" }]);
    expect("action" in a).toBe(false);
  });
  it("passe d'un élément au suivant, et se termine", () => {
    lancerSuite([{ type: "brief-audio", langue: "en" }, { type: "brief-audio", langue: "fr" }], "Test");
    expect(suite.get()?.index).toBe(0);
    suivant();
    expect(suite.get()?.index).toBe(1);
    suivant();
    expect(suite.get()).toBeNull();
  });
});
