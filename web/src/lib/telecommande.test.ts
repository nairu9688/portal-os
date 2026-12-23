import { beforeEach, describe, expect, it } from "vitest";
import { memeMedia } from "./media";
import { bridge, type MediaState } from "./bridge";
import { navigation, reglages } from "./etat";
import { executerTelecommande } from "./telecommande";
import { centreOuvert } from "../ui/CentreControle";
import { veilleActive } from "./veille";

describe("ordres de la télécommande", () => {
  beforeEach(() => {
    navigation.set({ ecran: "accueil", modifier: false, nuit: false });
    veilleActive.set(false);
  });
  it("ouvre un écran et sort de la nuit et de la veille", async () => {
    navigation.set((n) => ({ ...n, nuit: true }));
    veilleActive.set(true);
    centreOuvert.set(true);
    expect((await executerTelecommande("ecran", "agenda")).ok).toBe(true);
    expect(navigation.get()).toMatchObject({ ecran: "agenda", nuit: false });
    expect(veilleActive.get()).toBe(false);
    expect(centreOuvert.get()).toBe(false);
  });
  it("refuse ce qu'elle ne connaît pas", async () => {
    expect((await executerTelecommande("ecran", "n-importe-quoi")).ok).toBe(false);
    expect((await executerTelecommande("theme", "rose")).ok).toBe(false);
    expect((await executerTelecommande("playlist", "absente")).ok).toBe(false);
    expect((await executerTelecommande("effacer-tout", "")).ok).toBe(false);
    expect(navigation.get().ecran).toBe("accueil");
  });
  it("change de thème", async () => {
    await executerTelecommande("theme", "aube");
    expect(reglages.get().theme).toBe("aube");
  });
});

describe("memeMedia", () => {
  const m: MediaState = { ...bridge.media()!, positionMs: 30000, horodatage: Date.now(), enLecture: true };
  it("ignore quelques millisecondes d'écart, pas un vrai changement", () => {
    expect(memeMedia(m, { ...m, positionMs: 32005, horodatage: m.horodatage + 2000 })).toBe(true);
    expect(memeMedia(m, { ...m, positionMs: 90000 })).toBe(false);
    expect(memeMedia(m, { ...m, enLecture: false })).toBe(false);
    expect(memeMedia(m, null)).toBe(false);
  });
});
