import { useEffect, useState } from "react";
import { pomodoro } from "./etat";
import { memoire } from "./store";

export type PhasePomodoro = "travail" | "pause";

interface Minuteur {
  phase: PhasePomodoro;
  /** Fin prévue (ms) si en marche, sinon null */
  fin: number | null;
  /** Temps restant quand il est en pause */
  resteMs: number;
}

const etat = memoire<Minuteur>({ phase: "travail", fin: null, resteMs: pomodoro.get().travailMin * 60000 });

function dureePhase(p: PhasePomodoro) {
  const c = pomodoro.get();
  return (p === "travail" ? c.travailMin : c.pauseMin) * 60000;
}

export const minuteur = {
  demarrer() {
    const e = etat.get();
    if (e.fin) return;
    etat.set({ ...e, fin: Date.now() + e.resteMs });
  },
  pause() {
    const e = etat.get();
    if (!e.fin) return;
    etat.set({ ...e, fin: null, resteMs: Math.max(0, e.fin - Date.now()) });
  },
  basculer() {
    etat.get().fin ? minuteur.pause() : minuteur.demarrer();
  },
  reinitialiser(phase: PhasePomodoro = "travail") {
    etat.set({ phase, fin: null, resteMs: dureePhase(phase) });
  },
};

/** Fin de phase : compte la session, enchaîne sur l'autre phase. */
setInterval(() => {
  const e = etat.get();
  if (!e.fin || Date.now() < e.fin) return;
  if (e.phase === "travail") {
    const auj = new Date().toDateString();
    pomodoro.set((c) => ({ ...c, serie: c.derniereSession === auj ? c.serie + 1 : 1, derniereSession: auj }));
  }
  const suivante: PhasePomodoro = e.phase === "travail" ? "pause" : "travail";
  etat.set({ phase: suivante, fin: Date.now() + dureePhase(suivante), resteMs: dureePhase(suivante) });
}, 500);

export function useMinuteur() {
  const e = etat.use();
  const [, tick] = useState(0);
  useEffect(() => {
    if (!e.fin) return;
    const t = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(t);
  }, [e.fin]);
  const reste = e.fin ? Math.max(0, e.fin - Date.now()) : e.resteMs;
  return { ...e, reste, total: dureePhase(e.phase), enMarche: !!e.fin };
}
