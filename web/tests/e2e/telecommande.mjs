/**
 * Télécommande : la page de l'iPhone face à un faux Portal (WebSocket et association simulés).
 * Vérifie l'association, chaque ordre envoyé, l'état reçu, et les tailles minimales (17 px, 56 px).
 * Usage : npm run build, puis npx vite preview --port 4173, puis node tests/e2e/telecommande.mjs
 */
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const URL_BASE = process.env.URL_BASE ?? "http://localhost:4173";
const SORTIE = new URL("./captures/", import.meta.url).pathname;
mkdirSync(SORTIE, { recursive: true });

const PIXEL = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" fill="#5A7BD8"/></svg>');
const WEB = {
  ecran: "accueil", nuit: false, veille: false, tve: false, assistant: false, nomAssistant: "Gemini", theme: "verre", minuteurs: [],
  playlists: [{ id: "mainly-pop", nom: "mainly pop", couleur: "#FA2D55" }, { id: "luismi", nom: "luismi", couleur: "#C8102E" }],
};
const APPS = [["Netflix", "com.netflix.mediaclient"], ["SmartTube", "org.smarttube.stable"], ["Claude", "com.anthropic.claude"], ["Muse", "com.facebook.aura"], ["AirPlay Server", "io.github.jqssun.airplay"]];

let erreurs = 0;
const verifier = (nom, ok, detail = "") => {
  if (!ok) erreurs++;
  console.log(`${ok ? "✓" : "✗"} ${nom}${ok ? "" : " " + detail}`);
};

const nav = await chromium.launch();
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
page.on("pageerror", (e) => verifier("aucune erreur JavaScript", false, String(e)));

let recus = [];
let prise = null;
let jetonAttendu = "a".repeat(32);
await page.route("**/api/associer", async (r) => {
  const { code } = JSON.parse(r.request().postData());
  if (code === "482913") await r.fulfill({ json: { jeton: jetonAttendu } });
  else await r.fulfill({ status: 403, json: { erreur: "Code incorrect." } });
});
// Côté Portal du canal chiffré, avec l'AES-GCM de Node (indépendant de la bibliothèque de la page).
const CLE = randomBytes(32);
const DEFI = "c0ffee";
let numero = 0;
const chiffrer = (sens, contenu) => {
  const nonce = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", CLE, nonce).setAAD(Buffer.from(`portal-camera-v1|${sens}|${DEFI}`));
  const tete = Buffer.alloc(8);
  tete.writeUInt32BE(++numero, 4);
  return Buffer.concat([nonce, c.update(Buffer.concat([tete, contenu])), c.final(), c.getAuthTag()]);
};
const dechiffrer = (b64) => {
  const o = Buffer.from(b64, "base64");
  const d = createDecipheriv("aes-256-gcm", CLE, o.subarray(0, 12)).setAAD(Buffer.from(`portal-camera-v1|ordre|${DEFI}`));
  d.setAuthTag(o.subarray(-16));
  return JSON.parse(Buffer.concat([d.update(o.subarray(12, -16)), d.final()]).subarray(8).toString());
};
const JPEG = Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/wAALCAAIAAgBAREA/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAA/AKpgH//Z", "base64");
let camera = { autorisee: true, usage: null, surveillance: { activee: true, bloquee: false, minutes: 15, enCours: false } };
await page.routeWebSocket(/\/ws$/, (s) => {
  prise = s;
  const dire = (o) => s.send(JSON.stringify(o));
  s.onMessage((t) => {
    const m = JSON.parse(t);
    recus.push(m);
    if (m.t === "jeton") {
      if (m.v !== jetonAttendu) return dire({ t: "refuse" });
      dire({ t: "bonjour", pointeur: true, heure: Date.now() });
      dire({ t: "controles", v: { volume: 8, volumeMax: 15, luminosite: 0.6 } });
      dire({ t: "web", v: WEB });
      dire({ t: "media", v: { titre: "La Media Vuelta", artiste: "Luis Miguel", album: "Segundo Romance", dureeMs: 170000, positionMs: 42000, horodatage: Date.now(), enLecture: true, source: "Apple Music", paquet: "com.apple.android.music" } });
      dire({ t: "pochette", v: PIXEL });
      dire({ t: "camera", v: camera, defi: DEFI });
    } else if (m.t === "cam") {
      const o = dechiffrer(m.v);
      recus.push({ t: "cam-clair", ...o });
      if (o.op !== "ouvrir") return;
      const ok = o.code === "246810";
      dire({ t: "cam", v: chiffrer("reponse", Buffer.from(JSON.stringify(ok ? { ok, minutes: 15 } : { ok, message: "Code incorrect." }))).toString("base64") });
      if (ok) for (let i = 0; i < 3; i++) s.send(chiffrer("image", JPEG));
    } else if (m.t === "camera-couper") {
      camera = { ...camera, autorisee: false };
      dire({ t: "camera", v: camera, defi: DEFI });
    } else if (m.t === "apps") {
      dire({ t: "apps", v: APPS.map(([label, p]) => ({ label, package: p })) });
      APPS.forEach(([, p]) => dire({ t: "icone", pkg: p, v: PIXEL }));
    } else if (m.id) dire({ t: "reponse", id: m.id, v: { ok: true, message: m.action === "post-it" ? "Post-it ajouté" : undefined } });
  });
});

const attendre = async (nom, test) => {
  for (let i = 0; i < 40; i++) {
    if (recus.some(test)) return verifier(nom, true);
    await page.waitForTimeout(50);
  }
  verifier(nom, false, JSON.stringify(recus.slice(-4)));
};
const lisible = async (ecran) => {
  const pb = await page.evaluate(() => {
    const p = [];
    for (const el of document.querySelectorAll("#root *")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const direct = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (direct && parseFloat(getComputedStyle(el).fontSize) < 17) p.push("texte " + el.textContent.slice(0, 20));
      if ((el.tagName === "BUTTON" || el.getAttribute("role") === "slider") && (r.height < 55.5 || r.width < 55.5)) p.push(`cible ${Math.round(r.width)}×${Math.round(r.height)} ${el.getAttribute("aria-label") ?? el.textContent}`);
      if (r.right > innerWidth + 1 && getComputedStyle(el).position !== "absolute") p.push("déborde " + (el.className || el.tagName));
    }
    return p;
  });
  verifier(`${ecran} : textes et cibles`, pb.length === 0, pb.slice(0, 5).join(" ; "));
};
const capture = (n) => page.screenshot({ path: `${SORTIE}t-${n}.png` });
const onglet = (n) => page.locator("nav button", { hasText: n }).click();

// Association
await page.goto(`${URL_BASE}/telecommande.html`);
await page.getByLabel("Code à 6 chiffres").fill("111111");
await page.getByText("Code incorrect.").waitFor();
verifier("mauvais code refusé", true);
await lisible("association");
await capture("association");
await page.getByLabel("Code à 6 chiffres").fill("482913");
await page.getByTestId("pave").waitFor();
verifier("bon code accepté", page.url().includes("#jeton="));

// Pavé
await lisible("pavé");
await capture("pave");
recus = [];
await page.getByTestId("pave").tap();
await attendre("toucher", (m) => m.t === "toucher");
const z = await page.getByTestId("pave").boundingBox();
await page.mouse.move(z.x + 100, z.y + 100);
await page.mouse.down();
await page.mouse.move(z.x + 180, z.y + 130, { steps: 6 });
await page.mouse.up();
await attendre("pointeur", (m) => m.t === "curseur" && m.dx > 0);
verifier("un glissement n'est pas un toucher", recus.filter((m) => m.t === "toucher").length === 1);
const cdp = await ctx.newCDPSession(page);
const doigts = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: z.x + 100, y, id: 1 }, { x: z.x + 200, y, id: 2 }] });
await doigts("touchStart", z.y + 200);
for (let i = 1; i <= 6; i++) await doigts("touchMove", z.y + 200 - i * 12);
await doigts("touchEnd");
await attendre("défilement à deux doigts", (m) => m.t === "defiler" && m.dy < 0);
await page.getByRole("button", { name: "Retour", exact: true }).click();
await attendre("retour", (m) => m.t === "retour");
await page.getByRole("button", { name: "Clavier" }).click();
await page.getByPlaceholder("Ton texte").fill("Bonjour");
await capture("clavier");
await page.getByRole("button", { name: "Envoyer" }).click();
await attendre("texte", (m) => m.t === "texte" && m.v === "Bonjour");
await page.getByLabel("Volume").click({ position: { x: 300, y: 30 } });
await attendre("volume", (m) => m.t === "volume" && m.v > 8);

// Musique
await onglet("Musique");
await lisible("musique");
await capture("musique");
await page.getByRole("button", { name: "Suivant" }).click();
await attendre("morceau suivant", (m) => m.t === "media" && m.v === "next");
await page.getByLabel("Position dans le morceau").click({ position: { x: 179, y: 28 } });
await attendre("avance dans le morceau", (m) => m.t === "media" && m.v === "seek" && Math.abs(m.pos - 85000) < 4000);
await page.getByRole("button", { name: "luismi" }).click();
await attendre("playlist", (m) => m.action === "playlist" && m.v === "luismi" && m.devant === false);

// Portal
await onglet("Portal");
await lisible("portal");
await capture("portal");
await page.getByRole("button", { name: "Agenda" }).click();
await attendre("écran agenda", (m) => m.action === "ecran" && m.v === "agenda");
await page.getByRole("button", { name: "Post-it" }).click();
await page.getByPlaceholder("Ce que tu veux retenir").fill("Rendre le DM");
await page.getByRole("button", { name: "Ajouter" }).click();
await attendre("post-it", (m) => m.action === "post-it" && m.v === "Rendre le DM");
await page.getByText("Post-it ajouté").waitFor();
await page.getByRole("button", { name: "Minuteur" }).click();
await capture("minuteur");
await page.getByRole("button", { name: "25 min" }).click();
await attendre("minuteur", (m) => m.action === "minuteur" && m.v === "25");
await page.getByRole("radio", { name: "Aube" }).click();
await attendre("thème", (m) => m.action === "theme" && m.v === "aube");
prise.send(JSON.stringify({ t: "web", v: { ...WEB, theme: "aube", ecran: "agenda", minuteurs: [{ nom: "Minuteur", fin: Date.now() + 1500000 }] } }));
await page.locator("header", { hasText: "Agenda" }).waitFor();
await page.locator(".zone-defile").evaluate((e) => e.scrollTo(0, 0));
await capture("portal-aube");

// Caméra : sans la clé du QR code, rien à voir
await page.getByText("associe de nouveau ce téléphone").waitFor();
verifier("caméra : refusée sans la clé du QR code", (await page.getByRole("button", { name: "Voir la pièce" }).count()) === 0);
await page.goto("about:blank");
await page.goto(`${URL_BASE}/telecommande.html#code=482913&cle=${CLE.toString("base64url")}`);
await page.getByTestId("pave").waitFor();
verifier("clé absente du réseau", !JSON.stringify(recus).includes(CLE.toString("base64url")));
await onglet("Portal");
await page.getByRole("button", { name: "Voir la pièce" }).click();
await page.getByLabel("Ton code de surveillance").fill("111111");
await page.getByText("Code incorrect.").waitFor();
verifier("caméra : mauvais code refusé", true);
await capture("camera-code");
await page.getByLabel("Ton code de surveillance").fill("246810");
await page.getByAltText("La pièce, vue par le Portal").waitFor();
verifier("caméra : image déchiffrée", await page.getByAltText("La pièce, vue par le Portal").evaluate((i) => i.decode().then(() => i.naturalWidth === 8)));
await lisible("caméra");
await capture("camera-direct");
verifier("code jamais envoyé en clair", !recus.some((m) => m.t !== "cam-clair" && JSON.stringify(m).includes("246810")));
await page.getByRole("button", { name: "Arrêter" }).click();
await attendre("caméra : arrêt", (m) => m.t === "cam-clair" && m.op === "fermer");
await page.getByRole("button", { name: "Couper la caméra" }).click();
await attendre("caméra : tout couper", (m) => m.t === "camera-couper");
await page.getByText("dans le centre de contrôle").waitFor();
await capture("camera-coupee");

// Apps
await onglet("Apps");
await lisible("apps");
await capture("apps");
await page.getByRole("button", { name: "Netflix" }).first().click();
await attendre("ouverture d'app", (m) => m.t === "app" && m.v === "com.netflix.mediaclient");

// Coupure, puis téléphone oublié par le Portal
recus = [];
await prise.close();
await attendre("reconnexion automatique", (m) => m.t === "jeton");
jetonAttendu = "b".repeat(32);
await prise.close();
await page.getByLabel("Code à 6 chiffres").waitFor();
verifier("téléphone oublié : retour à l'association", !page.url().includes("jeton"));

await nav.close();
console.log(erreurs ? `${erreurs} problème(s)` : "Télécommande : tout est bon");
process.exit(erreurs ? 1 : 0);
