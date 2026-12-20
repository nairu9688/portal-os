import { describe, expect, it } from "vitest";
import { normaliser, raccourciPour } from "./musique";

describe("raccourcis musique", () => {
  it("reconnaît la phrase la plus précise", () => {
    expect(raccourciPour("Mets ma musique de vieux s'il te plaît")?.playlist).toBe("Old Money");
    expect(raccourciPour("mets ma musique")?.playlist).toBe("Mainly Pop");
    expect(raccourciPour("mets du Luis Miguel")?.playlist).toBe("Luismi");
    expect(raccourciPour("lance wesh wesh")?.playlist).toBe("Wesh Wesh");
    expect(raccourciPour("mets du Daft Punk")).toBeUndefined();
  });
  it("normalise accents et ponctuation", () => {
    expect(normaliser("  Été — Pop !")).toBe("ete pop");
  });
});
