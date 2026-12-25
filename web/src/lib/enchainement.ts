import { executer } from "./actions";
import { assistant } from "./assistantLive";
import { bridge } from "./bridge";
import { baseBrief, type LangueBrief } from "./dailyBrief";
import { jouerRaccourci, raccourcisMusique } from "./musique";
import { dernierEpisode, dernierJournal, lecteurTve, nomJournal, ouvrirDirect, ouvrirEpisode } from "./rtve";
import { memoire } from "./store";
import type { ActionRoutine } from "./types";

/**
 * Joue une suite d'éléments, l'un après l'autre : Daily Brief audio (FR, EN, ES), journal espagnol, playlist…
 * Utilisé par les routines, le réveil, l'écran Brief, le widget, Gemini et la télécommande.
 */

export interface Suite {
  titre: string;
  etapes: ActionRoutine[];
  index: number;
  /** Ce qui se passe (« pas d'audio aujourd'hui »…). */
  message: string | null;
}
export const suite = memoire<Suite | null>(null);

export interface AudioBrief {
  langue: LangueBrief;
  /** Date de l'édition, AAAA-MM-JJ. */
  date: string;
  enLecture: boolean;
  position: number;
  duree: number;
}
export const audioBrief = memoire<AudioBrief | null>(null);

export const NOM_LANGUE: Record<LangueBrief, string> = { fr: "Français", en: "English", es: "Español" };

/** Change à chaque élément lancé ou arrêté : une réponse tardive d'un ancien élément est ignorée. */
let tour = 0;
let lecteur: HTMLAudioElement | null = null;
let minuterie = 0;
/** C'est nous qui fermons la vidéo pour passer à la suite (et non Naïm). */
let transition = false;

export function lancerSuite(etapes: ActionRoutine[], titre: string) {
  arreterSuite();
  if (!etapes.length) return;
  suite.set({ titre, etapes, index: 0, message: null });
  void jouer();
}

export const lancerBriefs = (langues: LangueBrief[]) =>
  lancerSuite(langues.map((langue) => ({ type: "brief-audio", langue })), "Daily Brief");

function liberer() {
  clearTimeout(minuterie);
  if (lecteur) {
    lecteur.pause();
    lecteur.removeAttribute("src");
    lecteur = null;
  }
  audioBrief.set(null);
}

export function arreterSuite() {
  tour++;
  liberer();
  const s = suite.get();
  suite.set(null);
  const type = s?.etapes[s.index]?.type;
  if ((type === "journal" || type === "direct-24h") && lecteurTve.get()) lecteurTve.set(null);
}

/** Passe à l'élément suivant, ou termine. */
export function suivant() {
  const s = suite.get();
  if (!s) return;
  tour++;
  liberer();
  if (lecteurTve.get()) {
    transition = true;
    lecteurTve.set(null);
    transition = false;
  }
  if (s.index + 1 >= s.etapes.length) return suite.set(null);
  suite.set({ ...s, index: s.index + 1, message: null });
  void jouer();
}

/** Prévient, puis passe à la suite : un élément manquant ne doit jamais bloquer le reste. */
function sauter(message: string) {
  const s = suite.get();
  if (!s) return;
  suite.set({ ...s, message });
  const t = tour;
  minuterie = window.setTimeout(() => t === tour && suivant(), 2500);
}

async function jouer() {
  const s = suite.get();
  if (!s) return;
  const t = ++tour;
  const perime = () => t !== tour;
  const e = s.etapes[s.index];
  try {
    switch (e.type) {
      case "brief-audio":
        if (bridge.media()?.enLecture) bridge.mediaCommand("pause");
        await jouerBrief(e.langue, perime);
        return;
      case "journal": {
        const j = e.programme === "dernier" ? await dernierJournal() : await dernierEpisode(e.programme).then((ep) => ep && { programme: e.programme, episode: ep });
        if (perime()) return;
        if (!j) return sauter(`${e.programme === "dernier" ? "Journal espagnol" : nomJournal(e.programme)} indisponible`);
        if (bridge.media()?.enLecture) bridge.mediaCommand("pause");
        // La fin de la vidéo appelle `suivant` (voir LecteurTve).
        return ouvrirEpisode(j.programme, j.episode);
      }
      case "direct-24h":
        return ouvrirDirect("24h");
      case "playlist": {
        const p = raccourcisMusique.get().find((x) => x.id === e.id);
        if (!p) return sauter("Playlist introuvable");
        const r = await jouerRaccourci(p);
        if (perime()) return;
        if (!r.ok) return sauter(r.message);
        if (e.minutes > 0)
          minuterie = window.setTimeout(() => {
            if (perime()) return;
            bridge.mediaCommand("pause");
            suivant();
          }, e.minutes * 60_000);
        // Sans durée, la musique continue : c'est la fin de la suite.
        else suite.set(null);
        return;
      }
      default: {
        const ok = await executer(e);
        if (perime()) return;
        return ok ? suivant() : sauter("Une action n'a pas abouti");
      }
    }
  } catch {
    if (!perime()) sauter("Élément indisponible");
  }
}

/* ---------------- Daily Brief audio ---------------- */

/** Adresse du MP3 : le site renvoie vers un lien valable 10 minutes, redemandé à chaque lecture. */
export const adresseAudio = (langue: LangueBrief, date: string) => `${baseBrief()}/audio/${date}/${langue}`;

async function jouerBrief(langue: LangueBrief, perime: () => boolean) {
  const rep = await bridge.http(`${baseBrief()}/api/portal/edition?lang=${langue}`);
  if (perime()) return;
  const date = rep.status === 200 ? (JSON.parse(rep.body) as { date?: string }).date : undefined;
  if (!date) return sauter(`Daily Brief ${NOM_LANGUE[langue]} indisponible`);
  const a = new Audio();
  lecteur = a;
  let reprises = 0;
  const maj = (p: Partial<AudioBrief>) => !perime() && audioBrief.set({ langue, date, enLecture: false, position: 0, duree: 0, ...audioBrief.get(), ...p });
  maj({});
  a.onplaying = () => maj({ enLecture: true });
  a.onpause = () => maj({ enLecture: false });
  a.ondurationchange = () => maj({ duree: isFinite(a.duration) ? a.duration : 0 });
  a.ontimeupdate = () => {
    if (Math.abs(a.currentTime - (audioBrief.get()?.position ?? 0)) >= 0.9) maj({ position: a.currentTime });
  };
  a.onended = () => !perime() && suivant();
  a.onerror = () => {
    if (perime()) return;
    // Lien expiré pendant une longue pause : on en redemande un, et on reprend au même endroit.
    const ou = audioBrief.get()?.position ?? 0;
    if (ou > 0 && reprises++ < 2) {
      a.src = `${adresseAudio(langue, date)}?r=${reprises}`;
      a.currentTime = ou;
      void a.play().catch(() => undefined);
      return;
    }
    sauter(`Pas d'audio en ${NOM_LANGUE[langue]} pour cette édition`);
  };
  a.src = adresseAudio(langue, date);
  await a.play().catch(() => undefined);
}

export function basculerAudio() {
  if (!lecteur) return;
  if (lecteur.paused) void lecteur.play().catch(() => undefined);
  else lecteur.pause();
}

export function allerA(secondes: number) {
  if (lecteur) lecteur.currentTime = Math.max(0, Math.min(lecteur.duration || 0, secondes));
}

/** « Daily Brief · English », « Telediario 1 »… */
export function nomEtape(e: ActionRoutine): string {
  switch (e.type) {
    case "brief-audio":
      return `Daily Brief · ${NOM_LANGUE[e.langue]}`;
    case "journal":
      return e.programme === "dernier" ? "Dernier journal espagnol" : nomJournal(e.programme);
    case "direct-24h":
      return "24 Horas en direct";
    case "playlist":
      return raccourcisMusique.get().find((p) => p.id === e.id)?.titreExact ?? raccourcisMusique.get().find((p) => p.id === e.id)?.nom ?? "Playlist";
    case "daily-brief":
      return "Écran Daily Brief";
    case "mode-nuit":
      return "Mode nuit";
    case "reveil":
      return "Sortir du mode nuit";
    case "prise":
      return e.etat === "on" ? "Allumer la prise" : "Éteindre la prise";
    case "podcast":
    case "ouvrir-app":
      return "Ouvrir une app";
  }
}

export const estSonore = (e: ActionRoutine) => ["brief-audio", "journal", "direct-24h", "playlist"].includes(e.type);

/** À appeler une fois : vidéo fermée à la main, et Gemini qui prend la parole. */
export function brancherSuite(): () => void {
  let interrompu = false;
  const offs = [
    lecteurTve.subscribe(() => {
      const s = suite.get();
      const type = s?.etapes[s.index]?.type;
      if (!lecteurTve.get() && !transition && (type === "journal" || type === "direct-24h")) arreterSuite();
    }),
    assistant.subscribe(() => {
      const ouvert = assistant.get().ouvert;
      if (ouvert && lecteur && !lecteur.paused) {
        interrompu = true;
        lecteur.pause();
      } else if (!ouvert && interrompu) {
        interrompu = false;
        if (lecteur?.paused) void lecteur.play().catch(() => undefined);
      }
    }),
  ];
  return () => offs.forEach((f) => f());
}
