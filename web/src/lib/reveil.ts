import { bridge, on } from "./bridge";
import { arreterSuite, audioBrief, estSonore, lancerSuite } from "./enchainement";
import { activerNuit, aller, luxAuto, navigation, reglages, routines } from "./etat";
import { memoire, persisted } from "./store";
import type { Routine } from "./types";
import { quitterVeille, veilleActive } from "./veille";

/**
 * Réveil soleil : l'écran passe lentement du noir à la lumière avant l'heure, puis le son monte doucement
 * (carillon, briefs audio, playlist…). « Encore 9 min » ou « Je suis levé ».
 */
export type PhaseReveil = "aube" | "sonne" | "lecture" | "repousse";

export interface EtatReveilSoleil {
  routine: Routine;
  phase: PhaseReveil;
  /** Début du lever de soleil, et heure du réveil (ou de la reprise). */
  depuis: number;
  heure: number;
}
export const reveilSoleil = memoire<EtatReveilSoleil | null>(null);

const REPORT_MIN = 9;
/** Dernier réveil déjà lancé (« id@heure ») : la seconde alarme du natif, à l'heure dite, ne le relance pas. */
const dejaLance = persisted<string>("reveil-lance", "");

/** Heure visée par une routine qui vient de se déclencher (l'alarme peut tomber `aube` minutes plus tôt). */
export function heureVisee(r: Routine, maintenant: Date): number {
  const [h, m] = r.heure.split(":").map(Number);
  const essais = [-1, 0, 1].map((j) => new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + j, h, m).getTime());
  // La plus proche de maintenant : couvre minuit, et une alarme livrée avec un peu de retard.
  return essais.sort((a, b) => Math.abs(a - maintenant.getTime()) - Math.abs(b - maintenant.getTime()))[0];
}

/** Avancement du lever de soleil, de 0 à 1. */
export function avancement(e: EtatReveilSoleil, maintenant: number): number {
  if (e.phase !== "aube") return e.phase === "repousse" ? 0.25 : 1;
  return Math.max(0, Math.min(1, (maintenant - e.depuis) / Math.max(1, e.heure - e.depuis)));
}

/** Luminosité pendant l'aube : très lente au début, l'œil y est plus sensible. */
export const luminositeAube = (p: number) => Math.round((0.01 + 0.99 * p ** 2.2) * 100) / 100;

let battement = 0;
let montee = 0;
let volumeAvant: number | null = null;
let dernierSignal = 0;

export function declencherReveil(r: Routine, maintenant = Date.now()) {
  const heure = heureVisee(r, new Date(maintenant));
  const cle = `${r.id}@${heure}`;
  const enCours = reveilSoleil.get();
  if (enCours?.routine.id === r.id) return; // seconde alarme : le lever de soleil est en route
  if (dejaLance.get() === cle) return; // déjà sonné, puis arrêté
  // À l'heure dite, sans lever de soleil en cours (Portal redémarré…) : on sonne directement.
  const aube = heure - maintenant > 30_000;
  demarrer({ routine: r, phase: "aube", depuis: maintenant, heure: aube ? heure : maintenant }, cle);
}

/** Essai depuis les Réglages : un lever de soleil en 20 secondes, puis le réveil. */
export const essayerReveil = (r: Routine) => demarrer({ routine: r, phase: "aube", depuis: Date.now(), heure: Date.now() + 20_000 }, null);

function demarrer(e: EtatReveilSoleil, cle: string | null) {
  arreterSuite();
  if (cle) dejaLance.set(cle);
  if (cle && e.routine.uneFois) routines.set((l) => l.map((x) => (x.id === e.routine.id ? { ...x, active: false } : x)));
  volumeAvant = null;
  reveilSoleil.set(e);
  clearInterval(battement);
  battement = window.setInterval(battre, 1000);
  battre();
}

function battre() {
  const e = reveilSoleil.get();
  if (!e) return clearInterval(battement);
  const t = Date.now();
  if (e.phase === "aube" || e.phase === "repousse") {
    bridge.setBrightness(luminositeAube(avancement(e, t)));
    if (t >= e.heure) sonner();
  } else if (t > e.heure + 45 * 60_000) {
    // Personne : on ne sonne pas toute la matinée. La musique lancée exprès, elle, continue.
    if (e.phase === "sonne") arreterReveil();
    else seLever();
  }
}

function sonner() {
  const e = reveilSoleil.get();
  if (!e) return;
  bridge.setBrightness(1);
  const r = e.routine.reveil!;
  monterVolume(r.volume);
  const sonores = e.routine.actions.some(estSonore);
  if (r.carillon || !sonores) {
    reveilSoleil.set({ ...e, phase: "sonne" });
    carillon.demarrer();
    // Personne ne réagit au bout de 3 minutes : la suite démarre quand même.
    clearTimeout(secours);
    if (sonores) secours = window.setTimeout(commencer, 3 * 60_000);
  } else commencer();
}

let secours = 0;

/** Lance les éléments choisis. */
function commencer() {
  const e = reveilSoleil.get();
  if (!e) return;
  clearTimeout(secours);
  carillon.arreter();
  const { actions, nom } = e.routine;
  // Une vidéo prend tout l'écran : le réveil lui laisse la place.
  const video = ["journal", "direct-24h"].includes(actions.find(estSonore)?.type ?? "");
  if (video || !actions.length) fermer();
  else reveilSoleil.set({ ...e, phase: "lecture" });
  if (!actions.length) return;
  lancerSuite(actions, nom);
  // Pas de réseau, audio absent : un réveil muet ne réveille personne. Le carillon prend le relais.
  if (!video && actions.some(estSonore))
    secours = window.setTimeout(() => {
      if (reveilSoleil.get()?.phase === "lecture" && !audioBrief.get()?.position && !bridge.media()?.enLecture) carillon.demarrer();
    }, 25_000);
}

/** « Je suis levé » : l'écran s'ouvre, ce qui joue continue. */
export function seLever() {
  const e = reveilSoleil.get();
  if (!e) return;
  if (e.phase === "sonne") commencer();
  else if (e.phase === "aube" || e.phase === "repousse") bridge.setBrightness(1);
  clearTimeout(secours);
  carillon.arreter();
  fermer();
}

export function repousser() {
  const e = reveilSoleil.get();
  if (!e) return;
  taire();
  reveilSoleil.set({ ...e, phase: "repousse", depuis: Date.now(), heure: Date.now() + REPORT_MIN * 60_000 });
}

/** Tout arrêter : plus de son, le volume d'avant revient. */
export function arreterReveil() {
  taire();
  if (volumeAvant !== null) bridge.setVolume(volumeAvant);
  volumeAvant = null;
  fermer();
}

function taire() {
  clearTimeout(secours);
  clearInterval(montee);
  carillon.arreter();
  arreterSuite();
  if (bridge.media()?.enLecture) bridge.mediaCommand("pause");
}

function fermer() {
  clearInterval(battement);
  reveilSoleil.set(null);
  if (navigation.get().nuit) activerNuit(false);
  if (veilleActive.get()) quitterVeille();
  aller("accueil");
  bridge.setBrightness(luxAuto.get() ?? reglages.get().luminosite);
}

/** Le volume part du minimum et atteint le niveau choisi en une minute. */
function monterVolume(cible: number) {
  clearInterval(montee);
  const c = bridge.controles();
  if (!c) return;
  if (volumeAvant === null) volumeAvant = c.volume;
  const fin = Math.max(1, Math.round(cible * c.volumeMax));
  let v = 1;
  bridge.setVolume(v);
  montee = window.setInterval(() => {
    // Réglé à la main entre-temps : on n'insiste pas.
    if (v >= fin || (bridge.controles()?.volume ?? v) !== v) return clearInterval(montee);
    bridge.setVolume(++v);
  }, 60_000 / fin);
}

/** Carillon doux, synthétisé (aucun fichier, marche sans réseau). */
const carillon = (() => {
  let ctx: AudioContext | null = null;
  let boucle = 0;
  const note = (f: number, quand: number) => {
    if (!ctx) return;
    // Une cloche : la note, plus deux harmoniques qui s'éteignent vite.
    for (const [k, g, d] of [[1, 0.32, 2.6], [2.01, 0.12, 1.4], [3.02, 0.05, 0.7]]) {
      const o = ctx.createOscillator();
      const v = ctx.createGain();
      o.frequency.value = f * k;
      v.gain.setValueAtTime(0.0001, quand);
      v.gain.exponentialRampToValueAtTime(g, quand + 0.015);
      v.gain.exponentialRampToValueAtTime(0.0001, quand + d);
      o.connect(v).connect(ctx.destination);
      o.start(quand);
      o.stop(quand + d);
    }
  };
  return {
    demarrer() {
      if (ctx || typeof AudioContext === "undefined") return;
      ctx = new AudioContext();
      const phrase = () => ctx && [392, 493.88, 587.33, 783.99].forEach((f, i) => note(f, ctx!.currentTime + 0.05 + i * 0.42));
      phrase();
      boucle = window.setInterval(phrase, 4200);
    },
    arreter() {
      clearInterval(boucle);
      void ctx?.close();
      ctx = null;
    },
  };
})();

export function brancherReveil(): () => void {
  return on("presence", (p) => {
    if ((p as { camera?: boolean }).camera) return;
    const avant = dernierSignal;
    dernierSignal = Date.now();
    // Naïm s'est levé : la caméra voit quelqu'un arriver alors qu'elle ne voyait personne avant que ça sonne.
    const e = reveilSoleil.get();
    if (e?.phase === "sonne" && avant < e.heure - 5 * 60_000 && Date.now() > e.heure + 5_000) seLever();
  });
}
