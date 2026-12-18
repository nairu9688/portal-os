import { bridge, estSurAppareil, on } from "./bridge";
import { activerNuit, aller, reglages, routines } from "./etat";
import { ouvrir } from "./apps";
import { jourIso } from "./temps";
import type { ActionRoutine, Routine } from "./types";
import { WATCH } from "../data/apps";

export const LIBELLES_ACTIONS: Record<ActionRoutine["type"], string> = {
  "jt-espagnol": "Ouvrir le JT espagnol",
  podcast: "Lancer un podcast",
  "daily-brief": "Ouvrir le Daily Brief",
  "mode-nuit": "Mode nuit",
  reveil: "Sortir du mode nuit",
  prise: "Prise connectée",
  "ouvrir-app": "Ouvrir une app",
};

export async function executer(action: ActionRoutine): Promise<boolean> {
  switch (action.type) {
    case "jt-espagnol":
      return ouvrir(WATCH.find((w) => w.id === "rtve")!);
    case "podcast":
    case "ouvrir-app":
      return /^https?:/.test(action.cible) ? bridge.openUrl(action.cible) : bridge.launchApp(action.cible);
    case "daily-brief":
      activerNuit(false);
      aller("brief");
      return true;
    case "mode-nuit":
      activerNuit(true);
      return true;
    case "reveil":
      activerNuit(false);
      aller("accueil");
      return true;
    case "prise": {
      const s = reglages.get().sources;
      const url = action.etat === "on" ? s.priseUrlOn : s.priseUrlOff;
      if (!url) return false;
      const r = await bridge.http(url, { method: "POST" }).catch(() => null);
      return !!r && r.status >= 200 && r.status < 300;
    }
  }
}

/** Prochaine occurrence d'une routine après `depuis`. */
export function prochaineOccurrence(r: Routine, depuis = new Date()): Date | null {
  if (!r.active || r.jours.length === 0) return null;
  const [h, m] = r.heure.split(":").map(Number);
  for (let i = 0; i < 8; i++) {
    const d = new Date(depuis.getFullYear(), depuis.getMonth(), depuis.getDate() + i, h, m);
    if (d > depuis && r.jours.includes(jourIso(d))) return d;
  }
  return null;
}

export function prochainesRoutines(liste: Routine[], depuis = new Date()) {
  return liste
    .map((r) => ({ r, quand: prochaineOccurrence(r, depuis) }))
    .filter((x): x is { r: Routine; quand: Date } => !!x.quand)
    .sort((a, b) => a.quand.getTime() - b.quand.getTime());
}

/** Branche les déclencheurs : alarmes natives sur l'appareil, minuterie dans le navigateur. */
export function brancherRoutines() {
  on("routine", (p) => {
    const id = (p as { id?: string })?.id;
    const r = routines.get().find((x) => x.id === id);
    if (r) void executer(r.action);
  });
  bridge.scheduleRoutines(routines.get());
  if (estSurAppareil) return;
  let derniere = "";
  setInterval(() => {
    const d = new Date();
    const cle = `${d.getHours()}:${d.getMinutes()}`;
    if (cle === derniere) return;
    derniere = cle;
    const hhmm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    routines
      .get()
      .filter((r) => r.active && r.heure === hhmm && r.jours.includes(jourIso(d)))
      .forEach((r) => void executer(r.action));
  }, 5000);
}
