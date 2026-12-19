import { describe, expect, it } from "vitest";
import { heureEnLettres, nombreEnLettres } from "./horloges";

const d = (h: number, m: number) => new Date(2026, 11, 19, h, m);

describe("heure en toutes lettres", () => {
  it("écrit les nombres", () => {
    expect(nombreEnLettres(21)).toBe("vingt et une");
    expect(nombreEnLettres(38)).toBe("trente-huit");
    expect(nombreEnLettres(50)).toBe("cinquante");
    expect(nombreEnLettres(17)).toBe("dix-sept");
  });
  it("écrit l'heure", () => {
    expect(heureEnLettres(d(23, 38))).toBe("Vingt-trois heures trente-huit");
    expect(heureEnLettres(d(0, 0))).toBe("Minuit pile");
    expect(heureEnLettres(d(12, 5))).toBe("Midi cinq");
    expect(heureEnLettres(d(1, 1))).toBe("Une heure une");
    expect(heureEnLettres(d(21, 21))).toBe("Vingt et une heures vingt et une");
  });
});
