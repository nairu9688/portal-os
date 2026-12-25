import { describe, expect, it } from "vitest";
import { prochaineOccurrence } from "./actions";
import type { Routine } from "./types";

const r: Routine = { id: "x", nom: "JT", heure: "07:30", jours: [1, 2, 3, 4, 5], actions: [{ type: "journal", programme: "dernier" }], active: true };

describe("routines", () => {
  it("trouve la prochaine occurrence en sautant le week-end", () => {
    // vendredi 18 décembre 2026, 9 h → lundi 21 à 7:30
    const d = prochaineOccurrence(r, new Date(2026, 11, 18, 9))!;
    expect([d.getDate(), d.getHours(), d.getMinutes()]).toEqual([21, 7, 30]);
  });
  it("garde le jour même si l'heure n'est pas passée", () => {
    const d = prochaineOccurrence(r, new Date(2026, 11, 18, 6))!;
    expect(d.getDate()).toBe(18);
  });
  it("ignore une routine désactivée", () => {
    expect(prochaineOccurrence({ ...r, active: false })).toBeNull();
  });
});
