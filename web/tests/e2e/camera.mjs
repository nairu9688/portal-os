/** Gemini avec caméra, réglages, interrupteur général et écran noir, avec le natif simulé. Même serveur que captures.mjs. */
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE_URL ?? "http://localhost:4173/";
const OUT = "tests/e2e/captures/";
const nav = await chromium.launch();
const ctx = await nav.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
page.setDefaultTimeout(6000);
let erreurs = 0;
page.on("pageerror", (e) => { erreurs++; console.log("✗ erreur JS", String(e)); });
const etape = async (nom, f) => {
  try { await f(); console.log("✓", nom); } catch (e) { erreurs++; console.log("✗", nom, e.message.split("\n")[0]); }
};
const emettre = (n, d) => page.evaluate(([n, d]) => window.__portal.emit(n, JSON.stringify(d)), [n, d]);
const photo = (n) => page.screenshot({ path: `${OUT}c-${n}.png` });
// Écran d'une vraie photo pour juger la mise en page.
const image = await page.evaluate(() => {
  const c = document.createElement("canvas"); c.width = 640; c.height = 360; const x = c.getContext("2d");
  const g = x.createLinearGradient(0, 0, 640, 360); g.addColorStop(0, "#c9b79c"); g.addColorStop(1, "#5d6f8a"); x.fillStyle = g; x.fillRect(0, 0, 640, 360);
  x.fillStyle = "#fff"; x.fillRect(200, 60, 240, 260); x.fillStyle = "#222"; x.font = "28px sans-serif"; x.fillText("3x + 7 = 22", 240, 160);
  return c.toDataURL("image/jpeg").split(",")[1];
});
const ouvrir = async () => {
  await page.goto(BASE);
  await page.getByTestId("ouvrir-assistant").click();
  await emettre("assistant", { type: "etat", phase: "ecoute" });
};

await page.goto(BASE);
await page.evaluate(() => {
  const r = JSON.parse(localStorage.getItem("portal:reglages") ?? "{}");
  localStorage.setItem("portal:reglages", JSON.stringify({ ...r, sources: { ...(r.sources ?? {}), geminiCleGratuite: "essai" } }));
});
await etape("Gemini sans caméra : bouton Montrer", async () => {
  await ouvrir();
  await page.getByTestId("camera-gemini").filter({ hasText: "Montrer" }).waitFor();
  await photo("gemini-voix");
});
await etape("le bouton allume la caméra, la vue apparaît", async () => {
  await page.getByTestId("camera-gemini").click();
  await page.getByAltText("Ce que Gemini voit").waitFor();
  await page.evaluate((b) => window.__portal.emit("camera-image", b), image);
  await emettre("assistant", { type: "entendu", texte: "Regarde cet exercice, je commence par quoi ?" });
  await emettre("assistant", { type: "etat", phase: "parle" });
  await emettre("assistant", { type: "reponse", texte: "C'est une équation du premier degré. Commence par isoler le terme en x : enlève 7 des deux côtés." });
  await page.getByTestId("camera-gemini").filter({ hasText: "Couper la caméra" }).waitFor();
  await page.waitForTimeout(400);
  await photo("gemini-video");
});
await etape("carte affichée pendant la vidéo", async () => {
  await emettre("assistant", { type: "outils", appels: [{ id: "1", name: "afficher", args: { type: "etapes", titre: "Résoudre 3x + 7 = 22", elements: [{ titre: "Isoler", detail: "3x = 15" }, { titre: "Diviser par 3", detail: "x = 5" }] } }] });
  await page.getByTestId("carte-assistant").waitFor();
  await page.waitForTimeout(500);
  await photo("gemini-video-carte");
});
await etape("« regarde ça » et « coupe » à la voix", async () => {
  await page.getByTestId("camera-gemini").click();
  await page.getByTestId("vue-camera").waitFor({ state: "detached" });
  await emettre("assistant", { type: "outils", appels: [{ id: "2", name: "camera", args: { action: "allumer" } }] });
  await page.getByTestId("vue-camera").waitFor();
  await emettre("assistant", { type: "outils", appels: [{ id: "3", name: "camera", args: { action: "couper" } }] });
  await page.getByTestId("vue-camera").waitFor({ state: "detached" });
});
await etape("centre de contrôle : tout couper", async () => {
  await page.goto(BASE);
  await page.getByRole("button", { name: "Centre de contrôle", exact: true }).click();
  await page.waitForTimeout(500);
  await photo("centre");
  await page.getByTestId("tuile-camera").click();
  await page.getByTestId("tuile-camera").filter({ hasText: "Tout est coupé" }).waitFor();
});
await etape("réglages : la surveillance exige un code, tapé deux fois", async () => {
  await page.goto(BASE + "?ecran=reglages");
  await page.getByTestId("section-camera").click();
  await photo("reglages");
  await page.getByRole("switch", { name: "Surveillance possible" }).click();
  const taper = async (c) => { for (const x of c) await page.getByTestId("choix-code").getByRole("button", { name: x, exact: true }).click(); };
  await taper("246810");
  await page.getByText("Tape-le une seconde fois").waitFor();
  await photo("reglages-code");
  await taper("246811");
  await page.getByText("Les deux codes sont différents").waitFor();
  await taper("246810");
  await taper("246810");
  await page.getByRole("switch", { name: "Surveillance possible", checked: true }).waitFor();
});
await etape("écran noir quand la pièce est vide, retour à l'arrivée ou d'un toucher", async () => {
  await page.clock.install();
  await page.goto(BASE);
  await emettre("presence", { dernier: Date.now() });
  await page.clock.fastForward("05:30");
  await page.getByTestId("ecran-noir").waitFor();
  await emettre("presence", { dernier: Date.now() });
  await page.getByTestId("ecran-noir").waitFor({ state: "detached" });
  await page.clock.fastForward("05:30");
  await page.getByTestId("ecran-noir").waitFor();
  await page.mouse.click(640, 400);
  await page.getByTestId("ecran-noir").waitFor({ state: "detached" });
  // Touché, mais la caméra ne confirme personne : on n'éteint plus.
  await page.clock.fastForward("02:00");
  await page.clock.fastForward("08:00");
  assert.equal(await page.getByTestId("ecran-noir").count(), 0);
});
await etape("portrait : Gemini avec caméra", async () => {
  await page.setViewportSize({ width: 800, height: 1280 });
  await ouvrir();
  await page.getByTestId("camera-gemini").click();
  await page.evaluate((b) => window.__portal.emit("camera-image", b), image);
  await emettre("assistant", { type: "reponse", texte: "C'est une équation du premier degré." });
  await page.waitForTimeout(300);
  await photo("gemini-portrait");
});
await nav.close();
console.log(erreurs ? `${erreurs} problème(s)` : "Caméra : tout est bon");
process.exit(erreurs ? 1 : 0);
