import { describe, expect, it } from "vitest";
import { doitEteindre, doitOuvrirBrief, luminositePourLux, type Memoire, type ReglagesPresence } from "./presence";

const r: ReglagesPresence = { ecranNoir: true, delai: 5, brief: true, briefDebut: "06:00", briefFin: "10:30", lumiere: true };
const min = 60_000;
const t = 1_000 * min;
const m = (p: Partial<Memoire> = {}): Memoire => ({ dernier: t - 6 * min, signal: t - 6 * min, douteux: false, ...p });

describe("écran noir", () => {
  it("s'éteint après le délai sans personne", () => {
    expect(doitEteindre(m(), t, r, false)).toBe(true);
    expect(doitEteindre(m({ dernier: t - 4 * min }), t, r, false)).toBe(false);
  });
  it("dans le doute, reste allumé", () => {
    expect(doitEteindre(m({ signal: 0 }), t, r, false)).toBe(false);
    expect(doitEteindre(m({ douteux: true }), t, r, false)).toBe(false);
    expect(doitEteindre(m(), t, r, true)).toBe(false);
    expect(doitEteindre(m(), t, { ...r, ecranNoir: false }, false)).toBe(false);
  });
});

describe("Brief du matin", () => {
  const a = (h: number, mi = 0) => new Date(2026, 11, 24, h, mi);
  it("une fois par jour, à la première arrivée", () => {
    expect(doitOuvrirBrief(a(7), r, "", 8 * 60 * min)).toBe(true);
    expect(doitOuvrirBrief(a(7), r, a(7).toDateString(), 8 * 60 * min)).toBe(false);
  });
  it("ni hors de la plage, ni après une courte absence", () => {
    expect(doitOuvrirBrief(a(5, 59), r, "", 8 * 60 * min)).toBe(false);
    expect(doitOuvrirBrief(a(10, 30), r, "", 8 * 60 * min)).toBe(false);
    expect(doitOuvrirBrief(a(7), r, "", 5 * min)).toBe(false);
  });
});

it("luminosité : croissante, jamais nulle, au plus 1", () => {
  const v = [0, 5, 50, 300, 800, 20000].map(luminositePourLux);
  expect(v[0]).toBeGreaterThan(0);
  expect(v[5]).toBe(1);
  expect([...v].sort((x, y) => x - y)).toEqual(v);
});
