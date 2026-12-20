import { describe, expect, it } from "vitest";
import { calculerSerie, prochainesEpreuves } from "./sources";
import type { Epreuve } from "./types";

describe("Prépa", () => {
  it("calcule la série de révisions Anki", () => {
    const auj = new Date(2026, 11, 18, 9);
    expect(calculerSerie([["2026-12-18", 30], ["2026-12-17", 12], ["2026-12-16", 4], ["2026-12-14", 9]], auj)).toBe(3);
    // Pas encore révisé aujourd'hui : la série d'hier compte toujours.
    expect(calculerSerie([["2026-12-17", 12], ["2026-12-16", 4]], auj)).toBe(2);
    expect(calculerSerie([["2026-12-15", 12]], auj)).toBe(0);
  });

  it("garde l'épreuve en cours et trie les suivantes", () => {
    const e = (id: string, debut: string, dureeMin = 60): Epreuve => ({ id, type: "DS", matiere: id, debut, dureeMin, lieu: "" });
    const liste = [e("b", "2026-12-20T08:00"), e("a", "2026-12-18T14:00", 240), e("passe", "2026-12-17T08:00")];
    expect(prochainesEpreuves(liste, new Date(2026, 11, 18, 15)).map((x) => x.id)).toEqual(["a", "b"]);
  });
});

describe("plusieurs agendas iCal", () => {
  it("sépare les adresses et convertit webcal", async () => {
    const { adressesIcal } = await import("./sources");
    expect(adressesIcal("https://a/x.ics  webcal://b/y.ics\nhttps://c/z.ics")).toEqual(["https://a/x.ics", "https://b/y.ics", "https://c/z.ics"]);
    expect(adressesIcal("  ")).toEqual([]);
  });
});
