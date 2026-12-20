// Parcours utilisateur dans le navigateur : mode Modifier, routines, Prépa, navigation.
// Usage : npm run build && npx vite preview --port 4173 & node tests/e2e/interactions.mjs
import { createRequire } from "node:module";
import assert from "node:assert/strict";

const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE_URL ?? "http://localhost:4173/";
const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } : undefined;
const navigateur = await chromium.launch({ proxy });
const page = await navigateur.newPage({ viewport: { width: 1280, height: 800 }, hasTouch: false });
const erreurs = [];
page.on("pageerror", (e) => erreurs.push(e.message));

// La page 1 : celle des pages réglées dans « Modifier » si elles existent, sinon la disposition d'origine.
const disposition = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem("portal:pages-accueil") ?? "null")?.[0] ?? JSON.parse(localStorage.getItem("portal:disposition") ?? "null"));
let n = 0;
async function etape(nom, f) {
  await f();
  console.log(`✓ ${++n}. ${nom}`);
}

await page.goto(BASE);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForTimeout(800);

await etape("ouvrir le mode Modifier", async () => {
  await page.getByTestId("modifier").click();
  await page.getByTestId("editeur").waitFor();
});

await etape("grille pleine : ajouter un widget affiche un message", async () => {
  await page.getByRole("button", { name: "Ajouter Daily Brief · English" }).click();
  await page.getByText("Plus de place").waitFor();
});

await etape("retirer la météo", async () => {
  await page.getByRole("button", { name: "Retirer Météo" }).click();
  const d = await disposition();
  assert.ok(!d.some((p) => p.kind === "meteo"));
});

await etape("ajouter le Daily Brief à la place libérée", async () => {
  await page.getByRole("button", { name: "Ajouter Daily Brief · English" }).click();
  const d = await disposition();
  const b = d.find((p) => p.kind === "daily-brief-en");
  assert.deepEqual([b.col, b.row, b.taille], [3, 0, "petit"]);
});

await etape("passer l'horloge en Petit", async () => {
  await page.getByTestId("edition-horloge").click({ position: { x: 200, y: 60 } });
  await page.getByRole("tab", { name: "Petit" }).click();
  const d = await disposition();
  assert.equal(d.find((p) => p.kind === "horloge").taille, "petit");
});

await etape("glisser le Daily Brief sur la case libérée par l'horloge", async () => {
  await page.waitForTimeout(400); // fin de l'animation de redimensionnement
  const src = await page.locator('[data-testid="edition-daily-brief-en"] [data-widget]').boundingBox();
  const grille = await page.locator('[data-testid="edition-horloge"] [data-widget]').boundingBox();
  await page.mouse.move(src.x + src.width / 2, src.y + src.height / 2);
  await page.mouse.down();
  // case (1, 0) : juste à droite de l'horloge réduite
  const cibleX = grille.x + grille.width * 1.5 + 14;
  for (let i = 1; i <= 10; i++) await page.mouse.move(src.x + src.width / 2 + ((cibleX - src.x - src.width / 2) * i) / 10, src.y + src.height / 2);
  await page.mouse.up();
  const d = await disposition();
  const b = d.find((p) => p.kind === "daily-brief-en");
  assert.deepEqual([b.col, b.row], [1, 0]);
});

await etape("glisser un widget depuis la bibliothèque vers la zone de dépôt", async () => {
  await page.getByRole("button", { name: "Retirer Assistant" }).click();
  await page.getByPlaceholder("Rechercher un widget").fill("anki");
  const item = await page.getByTestId("biblio-anki").boundingBox();
  const zone = await page.getByText("Dépose un widget ici").boundingBox();
  await page.mouse.move(item.x + 100, item.y + item.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(item.x + 100 + ((zone.x + zone.width / 2 - item.x - 100) * i) / 10, item.y + item.height / 2 + ((zone.y + zone.height / 2 - item.y - item.height / 2) * i) / 10);
  await page.mouse.up();
  const d = await disposition();
  assert.ok(d.some((p) => p.kind === "anki"));
});

await etape("toucher un widget de la bibliothèque ouvre son aperçu", async () => {
  await page.getByPlaceholder("Rechercher un widget").fill("brief");
  await page.getByTestId("biblio-daily-brief-es").click();
  const apercu = page.getByTestId("apercu-widget");
  await apercu.waitFor();
  await apercu.getByRole("tab", { name: "Grand" }).click();
  assert.ok((await apercu.getByTestId("apercu-ajouter").textContent()).includes("Grand"));
  await page.getByRole("button", { name: "Fermer l'aperçu" }).click();
  assert.equal(await apercu.count(), 0);
  await page.getByPlaceholder("Rechercher un widget").fill("");
});

await etape("pages : modifier la page 2, créer une page, y envoyer un widget", async () => {
  await page.getByTestId("barre-pages").getByRole("button", { name: /^Page 2/ }).click();
  const premier = page.locator('[data-testid^="edition-"]').first();
  await premier.click();
  await page.getByTestId("nouvelle-page").click();
  await page.getByTestId("barre-pages").getByRole("button", { name: /^Page 2/ }).click();
  const kind = (await page.locator('[data-testid^="edition-"]').first().getAttribute("data-testid")).replace("edition-", "");
  await page.locator('[data-testid^="edition-"]').first().click();
  const derniere = await page.getByTestId("barre-pages").locator("button[aria-pressed]").count();
  await page.getByTestId("envoyer-vers").getByRole("button", { name: `page ${derniere}` }).click();
  const pages = await page.evaluate(() => JSON.parse(localStorage.getItem("portal:pages-accueil")));
  assert.ok(pages[derniere - 1].some((p) => p.kind === kind), "le widget est sur la nouvelle page");
  await page.getByTestId("barre-pages").getByRole("button", { name: /^Page 1/ }).click();
});

await etape("Terminé : la disposition est conservée après rechargement", async () => {
  await page.getByTestId("termine").click();
  const avant = await disposition();
  await page.reload();
  await page.waitForTimeout(500);
  assert.deepEqual(await disposition(), avant);
  await page.locator('[data-widget="anki"]').waitFor();
});

await etape("changer de thème", async () => {
  await page.getByRole("tab", { name: "Aube" }).first().click();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "aube");
});

await etape("créer une routine et changer son heure", async () => {
  await page.goto(BASE + "?ecran=routines");
  await page.getByTestId("nouvelle-routine").click();
  await page.getByRole("button", { name: "5 min" }).last().click();
  await page.getByTestId("heure-routine").filter({ hasText: "08:05" }).waitFor();
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("portal:routines")));
  assert.ok(r.some((x) => x.heure === "08:05"));
});

await etape("ajouter une épreuve dans Prépa", async () => {
  await page.goto(BASE + "?ecran=prepa");
  await page.getByTestId("ajouter-epreuve").click();
  await page.getByPlaceholder("Matière (Maths, Économie…)").fill("Anglais");
  await page.getByRole("tab", { name: "Khôlle" }).click();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.getByText("Khôlle d'anglais").first().waitFor();
});

await etape("paroles : le décalage se règle", async () => {
  await page.goto(BASE + "?ecran=musique");
  await page.getByRole("button", { name: "Avancer les paroles" }).click({ timeout: 15000 });
  await page.getByTestId("decalage").filter({ hasText: "+0,25" }).waitFor();
});

await etape("paroles : le décalage est propre au morceau, et revient au réglage général", async () => {
  const d = await page.evaluate(() => JSON.parse(localStorage.getItem("portal:decalages-paroles") ?? "{}"));
  assert.equal(Object.values(d)[0], 250);
  await page.getByTestId("decalage-general").click();
  await page.getByTestId("decalage").filter({ hasText: "0,00" }).waitFor();
});

await etape("paroles : un appui long sur une ligne cale le morceau", async () => {
  const ligne = page.locator('[data-ligne="3"]');
  await ligne.scrollIntoViewIfNeeded();
  const b = await ligne.boundingBox();
  await page.mouse.move(b.x + 40, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await page.getByText("Paroles calées sur ce morceau").waitFor();
  const d = await page.evaluate(() => JSON.parse(localStorage.getItem("portal:decalages-paroles") ?? "{}"));
  assert.equal(Object.keys(d).length, 1);
});

await etape("mode nuit : un toucher en sort", async () => {
  await page.goto(BASE + "?nuit=1");
  await page.getByTestId("nuit").click();
  assert.equal(await page.getByTestId("nuit").count(), 0);
});

await etape("fond : un dégradé, puis une couleur unie", async () => {
  await page.goto(BASE + "?ecran=reglages");
  await page.getByRole("tab", { name: "Couleurs" }).click();
  await page.getByTestId("degrade-crepuscule").click();
  await page.locator('[data-testid="fond"][data-fond="degrade:crepuscule"]').waitFor();
  await page.getByTestId("couleur-Sapin").click();
  await page.locator('[data-testid="fond"][data-fond="couleur:#2E4A3E"]').waitFor();
});

await etape("fond : importer deux photos et les faire défiler", async () => {
  await page.getByRole("tab", { name: "Mes photos" }).click();
  const photo = new URL("../../../design/wallpapers/aube-lac.jpg", import.meta.url).pathname;
  await page.getByLabel("Ajouter des photos").setInputFiles([photo, photo]);
  await page.getByTestId("photo-fond").nth(1).waitFor();
  await page.locator('[data-testid="fond"][data-fond^="photo:"]').first().waitFor();
  assert.ok((await page.getByTestId("voile").count()) === 1, "voile automatique sur une photo");
  await page.getByRole("switch", { name: "Faire défiler mes photos" }).click();
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem("portal:reglages")));
  assert.equal(r.fond, "photos");
});

await etape("fond : supprimer les photos ramène l'image du thème", async () => {
  await page.getByRole("button", { name: "Supprimer la photo 2" }).click();
  await page.getByRole("button", { name: "Supprimer la photo 1" }).click();
  assert.equal(await page.getByTestId("photo-fond").count(), 0);
  await page.locator('[data-testid="fond"][data-fond="auto"]').waitFor();
  const restes = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("portal:photo/")));
  assert.deepEqual(restes, []);
  await page.reload();
  await page.locator('[data-testid="fond"]').first().waitFor();
});

await navigateur.close();
assert.deepEqual(erreurs, [], "erreurs JavaScript : " + erreurs.join(" | "));
console.log("Parcours terminé sans erreur");
