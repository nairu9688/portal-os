/**
 * Pont vers le natif Android (window.PortalNative, voir PortalBridge.kt).
 * Dans un navigateur, une simulation prend le relais pour développer sans le Portal.
 */

export interface AppInfo {
  label: string;
  package: string;
}

export interface DeviceInfo {
  fabricant: string;
  modele: string;
  android: string;
  sdk: number;
  abis: string[];
  empreinte?: string;
  ecran: { largeurPx: number; hauteurPx: number; densiteDpi: number; echelle: number; orientation: string };
  webview: { paquet: string | null; version: string | null };
  servicesGoogle: { gms: string | null; gsf: string | null; playStore: string | null };
  widevine: { supporte: boolean; securityLevel?: string; version?: string; hdcpLevel?: string };
  launcherParDefaut: string | null;
  estLauncherParDefaut: boolean;
  accesNotifications?: boolean;
}

export interface MediaState {
  titre: string;
  artiste: string;
  album: string;
  dureeMs: number;
  /** Position au moment `horodatage` (ms depuis l'epoch). */
  positionMs: number;
  horodatage: number;
  enLecture: boolean;
  /** Data URL de la pochette, si l'app source en fournit une. */
  pochette: string | null;
  /** Nom de l'app qui joue (« AirPlay », « Apple Music »…). */
  source: string;
  paquet: string;
  /** File d'attente de l'app qui joue (si elle la publie), morceau en cours compris. */
  file?: { titre: string; artiste: string; dureeMs?: number; enCours?: boolean }[];
}

export type MediaCommand = "play" | "pause" | "toggle" | "next" | "previous" | "seek";

export interface HttpResponse {
  status: number;
  body: string;
}

import type { EtatCamera, EtatCameraComplet } from "./camera";

type Listener = (payload: unknown) => void;

interface NativeRaw {
  getDeviceInfo(): string;
  listApps(): string;
  getAppIcon(pkg: string): string;
  launchApp(pkg: string): boolean;
  openUrl(url: string, pkg: string): boolean;
  shareText(pkg: string, text: string): boolean;
  storageGet(key: string): string | null;
  storageSet(key: string, value: string): void;
  storageRemove(key: string): void;
  exportStorage(): string;
  takeImportConfig(): string | null;
  syncAlbum(lien: string): void;
  getAlbumPhotos(): string;
  assistantDemarrer?(config: string): void;
  assistantArreter?(): void;
  assistantOutils?(reponses: string): void;
  assistantTexte?(texte: string): void;
  playFromSearch?(paquet: string, recherche: string): boolean;
  musiqueParcourir?(paquet: string, parent: string, demande: string): void;
  musiqueJouer?(paquet: string, mediaId: string, aleatoire: boolean): void;
  musiqueRechercher?(paquet: string, recherche: string, type: string, aleatoire: boolean): void;
  musiqueJouerLien?(paquet: string, lien: string, aleatoire: boolean): void;
  reveilActiver?(mots: string): void;
  reveilDesactiver?(): void;
  reveilEtat?(): string;
  museAppel?(): boolean;
  claudeVocal?(): boolean;
  importStorage(json: string): boolean;
  saveDownload(nom: string, contenu: string): boolean;
  setBrightness(value: number): void;
  setOrientation(mode: string): void;
  scheduleRoutines(json: string): void;
  getMedia(): string;
  mediaCommand(cmd: string, arg: number): boolean;
  openNotificationAccess(): boolean;
  httpRequest(id: string, method: string, url: string, headers: string, body: string): void;
  openHomeSettings(): boolean;
  openSystemSettings(): boolean;
  listOtherHomes(): string;
  openOtherHome(composant: string): boolean;
  bubbleAllowed(): boolean;
  openOverlaySettings(): boolean;
  getControls(): string;
  setVolume(niveau: number): void;
  setSystemBrightness(valeur: number): void;
  setBluetooth(actif: boolean): boolean;
  openWifiPanel(): boolean;
  openBluetoothSettings(): boolean;
  cameraEtat?(): string;
  cameraAutoriser?(oui: boolean): void;
  cameraGemini?(actif: boolean): void;
  surveillanceActiver?(oui: boolean): void;
  surveillanceCode?(code: string): boolean;
  surveillanceMinutes?(minutes: number): void;
  surveillanceDebloquer?(): void;
  surveillanceArreter?(): void;
  presenceActiver?(oui: boolean): void;
  lumiereActiver?(oui: boolean): void;
  telecommandeCle?(): string;
  telecommandeInfos?(): string;
  telecommandeAssocier?(ouvert: boolean): string;
  telecommandeActiver?(active: boolean): void;
  telecommandeOublier?(id: string): void;
  telecommandeEtat?(json: string): void;
  telecommandeReponse?(id: string, json: string): void;
}

/** Télécommande : serveur du Portal et téléphones associés. */
export interface InfosTelecommande {
  active: boolean;
  adresse: string | null;
  erreur: string | null;
  /** Le service d'accessibilité est actif : pointeur, défilement et texte possibles. */
  pointeur: boolean;
  codeValide: boolean;
  appareils: { id: string; nom: string; date: number; connecte: boolean; camera?: boolean }[];
}

export interface Controles {
  volume: number;
  volumeMax: number;
  /** Luminosité du système, de 0 à 1. */
  luminosite: number;
  peutEcrireReglages: boolean;
  wifiActif: boolean;
  wifiConnecte: boolean;
  internet: boolean;
  bluetoothDisponible: boolean;
  bluetoothActif: boolean;
  cause?: "volume" | "etat";
}

declare global {
  interface Window {
    PortalNative?: NativeRaw;
    __portal?: {
      emit(name: string, payload: string): void;
      resolve(id: string, payload: string): void;
    };
  }
}

const listeners = new Map<string, Set<Listener>>();
const pending = new Map<string, (r: HttpResponse) => void>();

function emit(name: string, payload: unknown) {
  listeners.get(name)?.forEach((l) => l(payload));
}

// Point d'entrée des évènements natifs : evaluateJavascript("__portal.emit(...)").
window.__portal = {
  emit(name, payload) {
    let data: unknown = payload;
    try {
      data = JSON.parse(payload);
    } catch {
      /* chaîne brute */
    }
    emit(name, data);
  },
  resolve(id, payload) {
    const cb = pending.get(id);
    pending.delete(id);
    if (cb) cb(JSON.parse(payload) as HttpResponse);
  },
};

export function on(name: string, listener: Listener): () => void {
  if (!listeners.has(name)) listeners.set(name, new Set());
  listeners.get(name)!.add(listener);
  return () => listeners.get(name)?.delete(listener);
}

const raw = window.PortalNative;
export const estSurAppareil = !!raw;

function parse<T>(s: string | null | undefined, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

/* ------------------------------------------------------------------ */
/* Simulation navigateur                                               */
/* ------------------------------------------------------------------ */

const appsSimulees: AppInfo[] = [
  { label: "AirPlay", package: "io.github.jqssun.airplay" },
  { label: "Apple Music", package: "com.apple.android.music" },
  { label: "Apple TV", package: "com.apple.atve.androidtv.appletv" },
  { label: "Arte", package: "tv.arte.plus7" },
  { label: "Claude", package: "com.anthropic.claude" },
  { label: "France 24", package: "com.france24.androidapp" },
  { label: "Netflix", package: "com.netflix.mediaclient" },
  { label: "Paramètres", package: "com.android.settings" },
  { label: "RTVE Play", package: "com.rtve.rtveplay" },
  { label: "YouTube", package: "com.google.android.youtube" },
];

const mediaSimule: MediaState = {
  titre: "Get Lucky",
  artiste: "Daft Punk",
  album: "Random Access Memories",
  dureeMs: 369000,
  positionMs: 30000,
  horodatage: Date.now(),
  enLecture: true,
  pochette: null,
  source: "AirPlay",
  paquet: "io.github.jqssun.airplay",
  file: [
    { titre: "Instant Crush", artiste: "Daft Punk", dureeMs: 337000 },
    { titre: "Get Lucky", artiste: "Daft Punk", dureeMs: 369000, enCours: true },
    { titre: "Lose Yourself to Dance", artiste: "Daft Punk", dureeMs: 353000 },
    { titre: "Touch", artiste: "Daft Punk", dureeMs: 498000 },
    { titre: "Fragments of Time", artiste: "Daft Punk", dureeMs: 279000 },
  ],
};
let media: MediaState | null = new URLSearchParams(location.search).has("silence") ? null : mediaSimule;

function positionActuelle(m: MediaState): number {
  return m.enLecture ? Math.min(m.dureeMs, m.positionMs + (Date.now() - m.horodatage)) : m.positionMs;
}

let controlesSimules: Controles = {
  volume: 8,
  volumeMax: 18,
  luminosite: 0.6,
  peutEcrireReglages: true,
  wifiActif: true,
  wifiConnecte: true,
  internet: true,
  bluetoothDisponible: true,
  bluetoothActif: false,
};
function emettreSimule(nom: string, donnees: unknown) {
  setTimeout(() => window.__portal?.emit(nom, JSON.stringify(donnees)), 0);
}

let cameraSimulee: EtatCamera = {
  autorisee: true, usage: null, enDirect: false,
  surveillance: { activee: false, codeChoisi: false, bloquee: false, minutes: 15, enCours: false },
};
function majCamera(p: Partial<EtatCamera>) {
  cameraSimulee = { ...cameraSimulee, ...p };
  emettreSimule("camera", cameraSimulee);
}
/** JPEG gris de 8 × 8 pixels. */
const IMAGE_SIMULEE = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/wAALCAAIAAgBAREA/8QAFQABAQAAAAAAAAAAAAAAAAAAAAn/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAA/AKpgH//Z";

const simulation: NativeRaw = {
  getDeviceInfo: () =>
    JSON.stringify({
      fabricant: "Navigateur",
      modele: "aperçu",
      android: "-",
      sdk: 0,
      abis: [],
      ecran: { largeurPx: innerWidth, hauteurPx: innerHeight, densiteDpi: 160, echelle: devicePixelRatio, orientation: innerHeight > innerWidth ? "portrait" : "paysage" },
      webview: { paquet: null, version: null },
      servicesGoogle: { gms: null, gsf: null, playStore: null },
      widevine: { supporte: false },
      launcherParDefaut: null,
      estLauncherParDefaut: false,
      accesNotifications: true,
    } satisfies DeviceInfo),
  listApps: () => JSON.stringify(appsSimulees),
  getAppIcon: () => "",
  launchApp: (pkg) => {
    console.info("[simulation] lancement", pkg);
    return appsSimulees.some((a) => a.package === pkg);
  },
  openUrl: (url, pkg) => {
    console.info("[simulation] ouverture", url, pkg);
    return true;
  },
  shareText: (pkg, text) => {
    console.info("[simulation] partage", pkg, text);
    return appsSimulees.some((a) => a.package === pkg);
  },
  storageGet: (k) => localStorage.getItem("portal:" + k),
  storageSet: (k, v) => localStorage.setItem("portal:" + k, v),
  storageRemove: (k) => localStorage.removeItem("portal:" + k),
  takeImportConfig: () => null,
  syncAlbum: (l) => console.info("[simulation] album", l),
  getAlbumPhotos: () => "[]",
  exportStorage: () =>
    JSON.stringify(
      Object.fromEntries(
        Object.keys(localStorage)
          .filter((k) => k.startsWith("portal:") && !k.startsWith("portal:photo/"))
          .map((k) => [k.slice(7), localStorage.getItem(k)]),
      ),
    ),
  importStorage: (json) => {
    const o = JSON.parse(json) as Record<string, string>;
    Object.keys(localStorage)
      .filter((k) => k.startsWith("portal:") && !k.startsWith("portal:photo/"))
      .forEach((k) => localStorage.removeItem(k));
    Object.entries(o).forEach(([k, v]) => localStorage.setItem("portal:" + k, v));
    return true;
  },
  saveDownload: (nom, contenu) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([contenu], { type: "application/json" }));
    a.download = nom;
    a.click();
    return true;
  },
  listOtherHomes: () => JSON.stringify([{ package: "com.facebook.portal", activite: "com.facebook.portal.Home", nom: "Portal" }]),
  openOtherHome: (c) => {
    console.info("[simulation] interface Portal", c);
    return true;
  },
  bubbleAllowed: () => true,
  openOverlaySettings: () => true,
  getControls: () => JSON.stringify(controlesSimules),
  setVolume: (v) => {
    controlesSimules = { ...controlesSimules, volume: v };
    emettreSimule("controles", { ...controlesSimules, cause: "volume" });
  },
  setSystemBrightness: (v) => {
    controlesSimules = { ...controlesSimules, luminosite: v };
  },
  setBluetooth: (a) => {
    controlesSimules = { ...controlesSimules, bluetoothActif: a };
    emettreSimule("controles", { ...controlesSimules, cause: "etat" });
    return true;
  },
  openWifiPanel: () => true,
  openBluetoothSettings: () => true,
  cameraEtat: () =>
    JSON.stringify({
      ...cameraSimulee,
      historique: [{ usage: "gemini", qui: "Gemini", debut: Date.now() - 7200_000, fin: Date.now() - 7100_000 }],
      presence: { active: true, permise: true, dernier: Date.now() - 12_000 },
    }),
  cameraAutoriser: (oui) => majCamera({ autorisee: oui, usage: oui ? cameraSimulee.usage : null }),
  cameraGemini: (actif) => {
    majCamera({ usage: actif ? "gemini" : null, enDirect: actif });
    if (actif) setTimeout(() => window.__portal?.emit("camera-image", IMAGE_SIMULEE), 60);
  },
  surveillanceActiver: (oui) => majCamera({ surveillance: { ...cameraSimulee.surveillance, activee: oui } }),
  surveillanceCode: () => {
    majCamera({ surveillance: { ...cameraSimulee.surveillance, codeChoisi: true } });
    return true;
  },
  surveillanceMinutes: (minutes) => majCamera({ surveillance: { ...cameraSimulee.surveillance, minutes } }),
  telecommandeCle: () => "A".repeat(43),
  telecommandeInfos: () => JSON.stringify({ active: true, adresse: "http://192.168.1.42:8723", erreur: null, pointeur: true, codeValide: true, appareils: [{ id: "a1", nom: "iPhone", date: Date.now() - 86400000, connecte: true }] } satisfies InfosTelecommande),
  telecommandeAssocier: (o) => (o ? "482913" : ""),
  telecommandeActiver: () => {},
  telecommandeOublier: () => {},
  setBrightness: (v) => console.info("[simulation] luminosité", v),
  setOrientation: (m) => console.info("[simulation] orientation", m),
  scheduleRoutines: (json) => console.info("[simulation] routines", JSON.parse(json)),
  getMedia: () => JSON.stringify(media),
  mediaCommand: (cmd, arg) => {
    if (!media) return false;
    const pos = positionActuelle(media);
    if (cmd === "play") media = { ...media, enLecture: true, positionMs: pos, horodatage: Date.now() };
    else if (cmd === "pause") media = { ...media, enLecture: false, positionMs: pos, horodatage: Date.now() };
    else if (cmd === "toggle") media = { ...media, enLecture: !media.enLecture, positionMs: pos, horodatage: Date.now() };
    else if (cmd === "seek") media = { ...media, positionMs: arg, horodatage: Date.now() };
    else if (cmd === "previous") media = { ...media, positionMs: 0, horodatage: Date.now() };
    setTimeout(() => emit("media", media), 0);
    return true;
  },
  openNotificationAccess: () => true,
  httpRequest: (id, method, url, headers, body) => {
    fetch(url, { method, headers: parse(headers, {}), body: method === "GET" ? undefined : body })
      .then(async (r) => window.__portal!.resolve(id, JSON.stringify({ status: r.status, body: await r.text() })))
      .catch((e) => window.__portal!.resolve(id, JSON.stringify({ status: 0, body: String(e) })));
  },
  openHomeSettings: () => true,
  openSystemSettings: () => true,
};

const n: NativeRaw = raw ?? simulation;

/* ------------------------------------------------------------------ */
/* API typée                                                           */
/* ------------------------------------------------------------------ */

let compteur = 0;

export const bridge = {
  deviceInfo: (): DeviceInfo => parse(n.getDeviceInfo(), {} as DeviceInfo),
  listApps: (): AppInfo[] => parse(n.listApps(), []),
  appIcon: (pkg: string): string => n.getAppIcon(pkg) || "",
  launchApp: (pkg: string): boolean => n.launchApp(pkg),
  /** Ouvre une adresse (intent VIEW), éventuellement dans une app précise. */
  openUrl: (url: string, pkg = ""): boolean => n.openUrl(url, pkg),
  /** Envoie un texte à une app (intent SEND), par exemple une question à Claude. */
  shareText: (pkg: string, text: string): boolean => n.shareText(pkg, text),
  storageGet: (key: string): string | null => n.storageGet(key),
  storageSet: (key: string, value: string) => n.storageSet(key, value),
  storageRemove: (key: string) => n.storageRemove(key),
  /** Album iCloud de la veille : synchronisation (arrière-plan) et photos déjà sur le Portal. */
  synchroniserAlbum: (lien: string) => n.syncAlbum?.(lien),
  photosAlbum: <T>(): T[] => parse<T[]>(n.getAlbumPhotos?.() ?? "[]", []),
  assistantDemarrer: (config: object) => n.assistantDemarrer?.(JSON.stringify(config)),
  assistantArreter: () => n.assistantArreter?.(),
  assistantOutils: (reponses: object[]) => n.assistantOutils?.(JSON.stringify(reponses)),
  assistantTexte: (t: string) => n.assistantTexte?.(t),
  jouerRecherche: (paquet: string, recherche: string): boolean => n.playFromSearch?.(paquet, recherche) ?? false,
  /** Faux si le pont n'existe pas (navigateur) : la réponse arrive sinon dans « musique-liste ». */
  musiqueParcourir: (paquet: string, parent: string, demande: string): boolean => {
    if (!n.musiqueParcourir) return false;
    n.musiqueParcourir(paquet, parent, demande);
    return true;
  },
  musiqueJouer: (paquet: string, mediaId: string, aleatoire: boolean) => n.musiqueJouer?.(paquet, mediaId, aleatoire),
  musiqueJouerLien: (paquet: string, lien: string, aleatoire: boolean): boolean => {
    if (!n.musiqueJouerLien) return false;
    n.musiqueJouerLien(paquet, lien, aleatoire);
    return true;
  },
  reveilActiver: (mots: string[]) => n.reveilActiver?.(JSON.stringify(mots)),
  reveilDesactiver: () => n.reveilDesactiver?.(),
  /** Appel vocal avec Muse (Meta), dans son app. */
  museAppel: (): boolean => n.museAppel?.() ?? false,
  /** Mode vocal de l'app Claude. */
  claudeVocal: (): boolean => n.claudeVocal?.() ?? false,
  /** Demande au lecteur de l'app de chercher et jouer (playlist, artiste, album). */
  musiqueRechercher: (paquet: string, recherche: string, type: "playlist" | "artiste" | "album" | "", aleatoire: boolean): boolean => {
    if (!n.musiqueRechercher) return false;
    n.musiqueRechercher(paquet, recherche, type, aleatoire);
    return true;
  },
  /** Configuration déposée par le Mac via ADB (lue une seule fois). */
  configImportee: (): string | null => n.takeImportConfig?.() ?? null,
  /** Tous les réglages (JSON), pour la sauvegarde. */
  exporterReglages: (): string => n.exportStorage?.() ?? "{}",
  importerReglages: (json: string): boolean => n.importStorage?.(json) ?? false,
  enregistrerTelechargement: (nom: string, contenu: string): boolean => n.saveDownload?.(nom, contenu) ?? false,
  /** 0 à 1 ; -1 rend la main au réglage système. */
  setBrightness: (value: number) => n.setBrightness(value),
  setOrientation: (mode: "auto" | "paysage" | "portrait" | "verrouille") => n.setOrientation(mode),
  scheduleRoutines: (routines: unknown) => n.scheduleRoutines(JSON.stringify(routines)),
  media: (): MediaState | null => parse<MediaState | null>(n.getMedia(), null),
  mediaCommand: (cmd: MediaCommand, arg = 0): boolean => n.mediaCommand(cmd, arg),
  openNotificationAccess: () => n.openNotificationAccess(),
  openHomeSettings: () => n.openHomeSettings(),
  openSystemSettings: () => n.openSystemSettings(),
  /** Autres apps d'accueil (l'interface Portal de Meta). */
  autresAccueils: (): { package: string; activite: string; nom: string }[] => parse(n.listOtherHomes?.() ?? "[]", []),
  /** Ouvre l'interface Portal d'origine ; une bulle flottante permet de revenir. */
  ouvrirInterfacePortal: (composant = ""): boolean => n.openOtherHome?.(composant) ?? false,
  bulleAutorisee: (): boolean => n.bubbleAllowed?.() ?? false,
  ouvrirReglageBulle: () => n.openOverlaySettings?.(),
  controles: (): Controles | null => (n.getControls ? parse<Controles | null>(n.getControls(), null) : null),
  setVolume: (niveau: number) => n.setVolume?.(Math.round(niveau)),
  /** Luminosité de tout le Portal (0 à 1), ou de Portal OS seulement sans l'autorisation. */
  setLuminositeSysteme: (v: number) => n.setSystemBrightness?.(v),
  setBluetooth: (actif: boolean) => n.setBluetooth?.(actif) ?? false,
  ouvrirWifi: () => n.openWifiPanel?.(),
  cameraEtat: (): EtatCameraComplet | null => (n.cameraEtat ? parse<EtatCameraComplet | null>(n.cameraEtat(), null) : null),
  cameraAutoriser: (oui: boolean) => n.cameraAutoriser?.(oui),
  cameraGemini: (actif: boolean) => n.cameraGemini?.(actif),
  surveillanceActiver: (oui: boolean) => n.surveillanceActiver?.(oui),
  surveillanceCode: (code: string) => n.surveillanceCode?.(code) ?? false,
  surveillanceMinutes: (minutes: number) => n.surveillanceMinutes?.(minutes),
  surveillanceDebloquer: () => n.surveillanceDebloquer?.(),
  surveillanceArreter: () => n.surveillanceArreter?.(),
  presenceActiver: (oui: boolean) => n.presenceActiver?.(oui),
  lumiereActiver: (oui: boolean) => n.lumiereActiver?.(oui),
  telecommandeCle: (): string => n.telecommandeCle?.() ?? "",
  telecommandeInfos: (): InfosTelecommande | null => (n.telecommandeInfos ? parse<InfosTelecommande | null>(n.telecommandeInfos(), null) : null),
  telecommandeAssocier: (ouvert: boolean): string => n.telecommandeAssocier?.(ouvert) ?? "",
  telecommandeActiver: (active: boolean) => n.telecommandeActiver?.(active),
  telecommandeOublier: (id = "") => n.telecommandeOublier?.(id),
  telecommandeEtat: (etat: unknown) => n.telecommandeEtat?.(JSON.stringify(etat)),
  telecommandeReponse: (id: string, r: { ok: boolean; message?: string }) => n.telecommandeReponse?.(id, JSON.stringify(r)),
  ouvrirBluetooth: () => n.openBluetoothSettings?.(),
  /** Requête HTTP faite par le natif sur l'appareil : pas de contrainte CORS. */
  http(url: string, init: { method?: string; headers?: Record<string, string>; body?: string; timeoutMs?: number } = {}): Promise<HttpResponse> {
    const id = "r" + ++compteur;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error("Délai dépassé"));
      }, init.timeoutMs ?? 15000);
      pending.set(id, (r) => {
        clearTimeout(timer);
        resolve(r);
      });
      n.httpRequest(id, init.method ?? "GET", url, JSON.stringify(init.headers ?? {}), init.body ?? "");
    });
  },
};

export { positionActuelle };
