import { useSyncExternalStore } from "react";
import { Canal, depuisB64, lireCle, versB64 } from "./canal";
import type { ActionTelecommande, AppDistante, CameraDistante, ControlesDistants, EtatWeb, MediaDistant } from "./protocole";

/** Connexion au Portal : jeton du téléphone, WebSocket, et dernier état reçu. */

export interface Etat {
  /** association : ce téléphone n'est pas (ou plus) connu du Portal. */
  phase: "association" | "connexion" | "connecte";
  pointeur: boolean;
  /** Heure du Portal moins heure du téléphone, en ms (positions de lecture et minuteurs). */
  ecart: number;
  web: EtatWeb | null;
  media: MediaDistant | null;
  pochette: string | null;
  controles: ControlesDistants | null;
  apps: AppDistante[] | null;
  icones: Record<string, string>;
  annonce: { id: number; texte: string; ok: boolean } | null;
  camera: CameraDistante | null;
  /** Ce téléphone a reçu la clé de la caméra (par le QR code). */
  cle: boolean;
  vue: Vue;
}

/** Ce que voit le téléphone par la caméra du Portal. */
export interface Vue {
  phase: "fermee" | "ouverture" | "direct";
  image: string | null;
  /** Fin prévue (heure du téléphone). */
  fin: number;
  message: string | null;
}
const VUE_FERMEE: Vue = { phase: "fermee", image: null, fin: 0, message: null };

const CLE = "portal-jeton";
const CLE_CAMERA = "portal-cle-camera";
let etat: Etat = {
  phase: "connexion", pointeur: false, ecart: 0, web: null, media: null, pochette: null, controles: null, apps: null, icones: {}, annonce: null,
  camera: null, cle: false, vue: VUE_FERMEE,
};
const abonnes = new Set<() => void>();

function maj(p: Partial<Etat>) {
  etat = { ...etat, ...p };
  abonnes.forEach((f) => f());
}

export function useEtat(): Etat {
  return useSyncExternalStore(
    (f) => {
      abonnes.add(f);
      return () => abonnes.delete(f);
    },
    () => etat,
  );
}

/* ---------- Jeton ---------- */

function adresse(): URLSearchParams {
  return new URLSearchParams(location.hash.slice(1));
}

function lireJeton(): string | null {
  // Le jeton est aussi dans l'adresse : une page ajoutée à l'écran d'accueil de l'iPhone ne partage pas
  // toujours la mémoire de Safari, mais elle garde son adresse.
  let garde: string | null = null;
  try {
    garde = localStorage.getItem(CLE);
  } catch {
    /* navigation privée */
  }
  return adresse().get("jeton") ?? garde;
}

/** Clé de la caméra : dans l'adresse (écran d'accueil) ou la mémoire de Safari, comme le jeton. */
function cleCamera(): string | null {
  let garde: string | null = null;
  try {
    garde = localStorage.getItem(CLE_CAMERA);
  } catch {
    /* navigation privée */
  }
  return adresse().get("cle") ?? garde;
}

function garderJeton(j: string | null, cle: string | null = null) {
  try {
    for (const [k, v] of [[CLE, j], [CLE_CAMERA, cle]] as const) {
      if (v) localStorage.setItem(k, v);
      else localStorage.removeItem(k);
    }
  } catch {
    /* navigation privée */
  }
  history.replaceState(null, "", j ? `#jeton=${j}${cle ? `&cle=${cle}` : ""}` : location.pathname);
}

/** Échange le code affiché sur le Portal contre un jeton. Renvoie un message d'erreur, ou null si tout va bien. */
export async function associer(code: string, cle: string | null = null): Promise<string | null> {
  let rep: Response;
  try {
    rep = await fetch("/api/associer", { method: "POST", body: JSON.stringify({ code }) });
  } catch {
    return "Le Portal ne répond pas. Vérifie que l'iPhone est sur le même Wi-Fi.";
  }
  const r = (await rep.json().catch(() => ({}))) as { jeton?: string; erreur?: string };
  if (!r.jeton) return r.erreur ?? "Association impossible.";
  garderJeton(r.jeton, lireCle(cle) ? cle : null);
  connecter();
  return null;
}

/* ---------- WebSocket ---------- */

let ws: WebSocket | null = null;
let essais = 0;
let relance = 0;
let vie = 0;
let derniereReponse = 0;

function connecter() {
  clearTimeout(relance);
  const jeton = lireJeton();
  if (!jeton) return maj({ phase: "association" });
  if (ws) {
    ws.onclose = null;
    ws.close();
  }
  maj({ phase: "connexion" });
  const s = new WebSocket(`ws://${location.host}/ws`);
  ws = s;
  s.binaryType = "arraybuffer";
  s.onopen = () => s.send(JSON.stringify({ t: "jeton", v: jeton }));
  s.onmessage = (e) => {
    if (ws !== s) return;
    if (typeof e.data === "string") recevoir(JSON.parse(e.data));
    else recevoirImage(new Uint8Array(e.data as ArrayBuffer));
  };
  s.onclose = () => {
    if (ws !== s) return;
    ws = null;
    clearInterval(vie);
    canal = null;
    if (etat.vue.phase !== "fermee") finirVue("Connexion au Portal perdue");
    if (etat.phase === "association") return;
    maj({ phase: "connexion" });
    relance = window.setTimeout(connecter, Math.min(5000, 500 * 2 ** essais++));
  };
}

function recevoir(m: { t: string; v?: unknown; id?: string; pkg?: string; pointeur?: boolean; heure?: number; defi?: string | null }) {
  derniereReponse = Date.now();
  switch (m.t) {
    case "refuse":
      garderJeton(null);
      return maj({ phase: "association" });
    case "bonjour":
      essais = 0;
      clearInterval(vie);
      vie = window.setInterval(() => {
        // iOS endort la page sans fermer la connexion : sans réponse, on la refait.
        if (Date.now() - derniereReponse > 35_000) return connecter();
        envoyer({ t: "vie" });
      }, 15_000);
      maj({ phase: "connecte", pointeur: !!m.pointeur, ecart: (m.heure ?? Date.now()) - Date.now() });
      if (!etat.apps) envoyer({ t: "apps" });
      return;
    case "web": {
      const web = m.v as EtatWeb;
      if (web.theme) document.documentElement.dataset.theme = web.theme;
      return maj({ web: web.ecran ? web : null });
    }
    case "media":
      return maj({ media: m.v as MediaDistant | null });
    case "pochette":
      return maj({ pochette: m.v as string | null });
    case "controles":
      return maj({ controles: m.v as ControlesDistants });
    case "camera": {
      const cle = lireCle(cleCamera());
      if (!m.defi || !cle) canal = null;
      else if (canal?.defi !== m.defi) canal = new Canal(cle, m.defi);
      return maj({ camera: m.v as CameraDistante, cle: !!canal });
    }
    case "cam":
      return recevoirReponse(String(m.v));
    case "apps":
      return maj({ apps: m.v as AppDistante[] });
    case "icone":
      return maj({ icones: { ...etat.icones, [m.pkg!]: m.v as string } });
    case "reponse": {
      const r = m.v as { ok: boolean; message?: string };
      if (m.id && attendues.delete(m.id) && (r.message || !r.ok)) annoncer(r.message ?? "Échec", r.ok);
      return;
    }
  }
}

export function envoyer(m: Record<string, unknown>): boolean {
  if (ws?.readyState !== WebSocket.OPEN) return false;
  ws.send(JSON.stringify(m));
  return true;
}

/* ---------- Caméra ---------- */

let canal: Canal | null = null;
let signes = 0;

function ordre(o: Record<string, unknown>) {
  if (canal) envoyer({ t: "cam", v: versB64(canal.chiffrer("ordre", new TextEncoder().encode(JSON.stringify(o)))) });
}

export function ouvrirCamera(code: string) {
  if (!canal) return;
  maj({ vue: { ...VUE_FERMEE, phase: "ouverture" } });
  ordre({ op: "ouvrir", code });
}

function recevoirReponse(v: string) {
  const clair = canal?.dechiffrer("reponse", depuisB64(v));
  if (!clair) return;
  const r = JSON.parse(new TextDecoder().decode(clair)) as { ok: boolean; fin?: boolean; message?: string; minutes?: number };
  if (!r.ok) return finirVue(r.fin ? `Vue arrêtée : ${r.message}` : (r.message ?? "Refusé"));
  maj({ vue: { ...etat.vue, fin: Date.now() + (r.minutes ?? 15) * 60_000 } });
  clearInterval(signes);
  // Sans ce signe de vie, le Portal coupe la caméra au bout de 12 s.
  signes = window.setInterval(() => ordre({ op: "vie" }), 4000);
}

function recevoirImage(o: Uint8Array) {
  if (etat.vue.phase === "fermee") return;
  const jpeg = canal?.dechiffrer("image", o);
  if (!jpeg) return;
  const avant = etat.vue.image;
  maj({ vue: { ...etat.vue, phase: "direct", image: URL.createObjectURL(new Blob([jpeg as BlobPart], { type: "image/jpeg" })) } });
  // L'ancienne image reste valable le temps que la nouvelle s'affiche.
  if (avant) setTimeout(() => URL.revokeObjectURL(avant), 1000);
}

function finirVue(message: string | null) {
  clearInterval(signes);
  if (etat.vue.image) URL.revokeObjectURL(etat.vue.image);
  maj({ vue: { ...VUE_FERMEE, message } });
}

export function fermerCamera() {
  if (etat.vue.phase !== "fermee") ordre({ op: "fermer" });
  finirVue(null);
}

/** Coupe toute la caméra de Portal OS. Volontairement impossible à annuler d'ici : la réactivation se fait sur le Portal. */
export function couperCameraPortal() {
  finirVue(null);
  annoncer(envoyer({ t: "camera-couper" }) ? "Caméra coupée. Elle se réactive sur le Portal." : "Le Portal n'est pas joignable", etat.phase === "connecte");
}

const attendues = new Set<string>();
let compteur = 0;
export function nouvelId(): string {
  const id = "t" + ++compteur + "-" + Math.random().toString(36).slice(2, 7);
  attendues.add(id);
  return id;
}

/** Demande une action à l'interface du Portal (elle passe au premier plan, sauf `devant: false`). */
export function agir(action: ActionTelecommande, v = "", devant = true) {
  if (!envoyer({ t: "web", id: nouvelId(), action, v, devant })) annoncer("Le Portal n'est pas joignable", false);
}

let finAnnonce = 0;
export function annoncer(texte: string, ok = true) {
  clearTimeout(finAnnonce);
  maj({ annonce: { id: Date.now(), texte, ok } });
  finAnnonce = window.setTimeout(() => maj({ annonce: null }), 3000);
}

/** Le volume ou la luminosité bougent tout de suite à l'écran, sans attendre le retour du Portal. */
export function regler(cle: "volume" | "luminosite", v: number) {
  if (etat.controles) maj({ controles: { ...etat.controles, [cle]: v } });
  envoyer({ t: cle, v });
}

export function demarrer() {
  const code = adresse().get("code");
  const cle = adresse().get("cle");
  if (code) {
    history.replaceState(null, "", location.pathname);
    void associer(code, cle).then((erreur) => {
      if (!erreur) return;
      annoncer(erreur, false);
      connecter();
    });
  } else connecter();
  // Téléphone rangé ou page quittée : la caméra se coupe tout de suite.
  addEventListener("pagehide", fermerCamera);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" && etat.vue.phase !== "fermee") fermerCamera();
    if (document.visibilityState !== "visible" || etat.phase === "association") return;
    essais = 0;
    if (ws?.readyState !== WebSocket.OPEN || Date.now() - derniereReponse > 20_000) connecter();
  });
}
