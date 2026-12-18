import { describe, expect, it } from "vitest";
import { DEGRADES, luminance, opaciteVoile, styleFond } from "./fonds";

describe("fonds d'écran", () => {
  it("donne le style d'une couleur, d'un dégradé et d'une image", () => {
    expect(styleFond("couleur:#1B2A5C", "verre")).toEqual({ backgroundColor: "#1B2A5C" });
    expect(styleFond("degrade:" + DEGRADES[0].id, "verre").backgroundImage).toContain("linear-gradient");
    expect(styleFond("auto", "aube").backgroundImage).toContain("aube-lac");
    expect(styleFond("auto", "verre").backgroundImage).toContain("verre-graphite");
  });

  it("revient à l'image du thème si la photo ou le dégradé n'existe pas", () => {
    expect(styleFond("photo:inconnue", "verre").backgroundImage).toContain("verre-graphite");
    expect(styleFond("degrade:inconnu", "aube").backgroundImage).toContain("aube-lac");
  });

  it("mesure la clarté d'une couleur", () => {
    expect(luminance("#000000")).toBe(0);
    expect(luminance("#FFFFFF")).toBeCloseTo(1);
    expect(luminance("#1B2A5C")).toBeLessThan(0.05);
  });

  it("dose le voile automatique", () => {
    expect(opaciteVoile("couleur:#1B2A5C", "auto")).toBe(0);
    expect(opaciteVoile("couleur:#F5F0E6", "auto")).toBeGreaterThan(0.4);
    expect(opaciteVoile("photo:abc", "auto")).toBeGreaterThan(0);
    expect(opaciteVoile("aube-lac", "auto")).toBe(0);
    expect(opaciteVoile("aube-lac", "fort")).toBeGreaterThan(0.4);
    expect(opaciteVoile("photo:abc", "aucun")).toBe(0);
  });
});
