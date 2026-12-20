// Captures de tous les écrans à 1280 × 800 (et 800 × 1280), avec contrôles automatiques :
// erreurs JS, texte sous 17 px, cibles tactiles trop petites.
// Usage : npm run build && npx vite preview --port 4173 & node tests/e2e/captures.mjs [dossier]
import { createRequire } from "node:module";
// Playwright installé globalement ou dans le projet (npm i -D playwright).
const { chromium } = createRequire(import.meta.url)("playwright");
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://localhost:4173/";
const OUT = process.argv[2] ?? "tests/e2e/captures";
mkdirSync(OUT, { recursive: true });

const CAS = [
  ["01-accueil-verre", "?theme=verre"],
  ["02-accueil-aube", "?theme=aube"],
  ["03-modifier", "?theme=verre&modifier=1"],
  ["04-apps", "?ecran=apps"],
  ["05-now-playing", "?ecran=musique"],
  ["05b-now-playing-vide", "?ecran=musique&silence=1"],
  ["06-watch", "?ecran=watch"],
  ["07-agenda", "?ecran=agenda"],
  ["08-brief", "?ecran=brief"],
  ["09-espanol", "?ecran=espanol"],
  ["10-prepa", "?ecran=prepa"],
  ["11-routines", "?ecran=routines"],
  ["12-reglages", "?ecran=reglages"],
  ["13-nuit", "?nuit=1"],
  ["14-routines-aube", "?ecran=routines&theme=aube"],
];

const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "localhost,127.0.0.1" } : undefined;
const navigateur = await chromium.launch({ proxy });
let problemes = 0;

async function verifier(page, nom, { ignorerTexte = false } = {}) {
  const res = await page.evaluate((ignorerTexte) => {
    const petits = [];
    const cibles = [];
    for (const el of document.querySelectorAll("body *")) {
      const st = getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden") continue;
      // Dans l'éditeur, les widgets sont des aperçus réduits : on ne les compte pas.
      if (el.closest("[data-widget]") && el.closest('[data-testid^="edition-"]')) continue;
      // Les miniatures de la bibliothèque sont des copies réduites, non touchables et masquées des aides : on ne les compte pas.
      if (el.closest('[aria-hidden="true"]')) continue;
      // Sous le mode nuit, seul l'écran de nuit compte.
      if (document.querySelector('[data-testid="nuit"]') && !el.closest('[data-testid="nuit"]')) continue;
      const aTexte = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      const echelle = (el.getBoundingClientRect().height || 1) / (el.offsetHeight || 1);
      const taille = parseFloat(st.fontSize) * (isFinite(echelle) && echelle > 0 ? echelle : 1);
      if (!ignorerTexte && aTexte && taille < 16.5) petits.push(`${el.tagName} ${Math.round(taille * 10) / 10}px « ${el.textContent.trim().slice(0, 30)} »`);
      if (el.matches("button, [role=switch], input[type=range]")) {
        const r = el.getBoundingClientRect();
        // Zone tactile agrandie par CSS (::after de 56 px)
        const h = el.dataset.cible === "etendue" ? Math.max(r.height, 56) : r.height;
        if (r.width > 0 && (r.width < 44 || h < 44)) cibles.push(`${el.getAttribute("aria-label") ?? el.textContent.trim().slice(0, 20)} ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
    }
    return { petits: [...new Set(petits)].slice(0, 8), cibles: [...new Set(cibles)].slice(0, 8) };
  }, ignorerTexte);
  if (res.petits.length || res.cibles.length) {
    problemes++;
    console.log(`  ! ${nom}`);
    res.petits.forEach((p) => console.log("    texte < 17 px :", p));
    res.cibles.forEach((p) => console.log("    cible < 44 px :", p));
  }
}

for (const [nom, q] of CAS) {
  const page = await navigateur.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const erreurs = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  // Les refus des API extérieures (429 d'Open-Meteo quand on relance souvent) ne sont pas des bugs de l'interface.
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && erreurs.push(m.text()));
  await page.goto(BASE + q);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${OUT}/${nom}.png` });
  console.log(`✓ ${nom}${erreurs.length ? "  erreurs : " + erreurs.join(" | ") : ""}`);
  if (erreurs.length) problemes++;
  await verifier(page, nom, { ignorerTexte: nom === "03-modifier" });
  await page.close();
}

// Portrait (le Portal pivote) : toute l'interface, puis les modes Lecture et Cadre photo.
const ECRANS_PORTRAIT = ["accueil", "apps", "musique", "watch", "agenda", "brief", "espanol", "prepa", "routines", "reglages"];
for (const [nom, q, mode] of [
  ...ECRANS_PORTRAIT.map((e, i) => [`p${String(i + 1).padStart(2, "0")}-${e}`, "?ecran=" + e, "interface"]),
  ["15-portrait-lecture", "", "lecture"],
  ["16-portrait-cadre", "", "cadre"],
]) {
  const page = await navigateur.newPage({ viewport: { width: 800, height: 1280 }, deviceScaleFactor: 1 });
  const erreurs = [];
  page.on("pageerror", (e) => erreurs.push(e.message));
  await page.goto(BASE);
  await page.evaluate((m) => {
    const r = JSON.parse(localStorage.getItem("portal:reglages") ?? "{}");
    localStorage.setItem("portal:reglages", JSON.stringify({ ...r, portrait: m }));
  }, mode);
  await page.goto(BASE + q);
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${OUT}/${nom}.png` });
  console.log(`✓ ${nom}${erreurs.length ? "  erreurs : " + erreurs.join(" | ") : ""}`);
  if (erreurs.length) problemes++;
  await verifier(page, nom);
  await page.close();
}

// Simulation de l'écran réel : 1280 × 800 physiques à densité 1,5 → 853 × 533 CSS.
{
  const page = await navigateur.newPage({ viewport: { width: 853, height: 533 }, deviceScaleFactor: 1.5 });
  await page.goto(BASE);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/17-densite-1-5.png` });
  console.log("✓ 17-densite-1-5");
  await page.close();
}

await navigateur.close();
console.log(problemes ? `${problemes} écran(s) à revoir` : "Aucun problème détecté");
process.exitCode = problemes ? 1 : 0;
