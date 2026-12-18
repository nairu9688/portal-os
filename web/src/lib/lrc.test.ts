import { describe, expect, it } from "vitest";
import { ligneCourante, lireLrc } from "./lrc";

const lrc = `[ar:Daft Punk]
[00:12.50] Like the legend of the phoenix
[00:16.8]All ends with beginnings
[00:20.00][01:20.00] Refrain
[00:25.00]`;

describe("paroles LRC", () => {
  it("lit les temps, y compris les lignes à plusieurs horodatages", () => {
    const l = lireLrc(lrc);
    expect(l.map((x) => x.tempsMs)).toEqual([12500, 16800, 20000, 25000, 80000]);
    expect(l[0].texte).toBe("Like the legend of the phoenix");
    expect(l[3].texte).toBe("");
  });

  it("trouve la ligne en cours avec le décalage", () => {
    const l = lireLrc(lrc);
    expect(ligneCourante(l, 0)).toBe(-1);
    expect(ligneCourante(l, 12500)).toBe(0);
    expect(ligneCourante(l, 19999)).toBe(1);
    expect(ligneCourante(l, 19500, 500)).toBe(2);
    expect(ligneCourante(l, 999999)).toBe(4);
  });
});
