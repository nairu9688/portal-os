import { bridge, on } from "./bridge";
import { assistant } from "./assistantLive";
import { camera } from "./camera";
import { activerNuit, aller, luxAuto, navigation, reglages } from "./etat";
import { lecteurTve } from "./rtve";
import { suite } from "./enchainement";
import { reveilSoleil } from "./reveil";
import { memoire, persisted } from "./store";
import { quitterVeille, veilleActive } from "./veille";

/**
 * Le Portal sait si quelqu'un est là (signal du service de Meta, sans image) :
 * écran noir quand la pièce est vide, retour à l'arrivée, Daily Brief à la première arrivée du matin.
 * Et la luminosité suit la lumière de la pièce.
 */
export interface ReglagesPresence {
  /** Écran noir quand il n'y a personne. */
  ecranNoir: boolean;
  /** Minutes sans personne avant l'écran noir. */
  delai: number;
  /** Daily Brief à la première arrivée du matin. */
  brief: boolean;
  briefDebut: string;
  briefFin: string;
  /** La luminosité suit la lumière de la pièce. */
  lumiere: boolean;
}

export const presenceReglages = persisted<ReglagesPresence>("presence", {
  ecranNoir: true,
  delai: 5,
  brief: true,
  briefDebut: "06:00",
  briefFin: "10:30",
  lumiere: true,
});

/** Dernier jour où le Brief du matin s'est ouvert tout seul. */
const dernierBrief = persisted<string>("presence-brief", "");

export const ecranNoir = memoire(false);

export interface Memoire {
  /** Dernier signe de vie : signal de présence, toucher, ordre du téléphone. */
  dernier: number;
  /** Dernier signal de présence reçu depuis le démarrage (0 = jamais). */
  signal: number;
  /** Quelqu'un a touché l'écran noir sans que le signal suive : la caméra ne le voit pas, on n'éteint plus. */
  douteux: boolean;
}

/** Faut-il passer à l'écran noir ? Dans le doute, non. */
export function doitEteindre(m: Memoire, maintenant: number, r: ReglagesPresence, occupe: boolean): boolean {
  if (!r.ecranNoir || occupe || m.douteux) return false;
  // Jamais reçu de signal (cache fermé, autorisation absente) : on ne sait rien, on n'éteint pas.
  if (!m.signal) return false;
  return maintenant - m.dernier > r.delai * 60_000;
}

const minutes = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
};

/** Première arrivée du matin : dans la plage, pas encore ouvert aujourd'hui, après au moins 30 minutes sans personne. */
export function doitOuvrirBrief(d: Date, r: ReglagesPresence, dernier: string, absenceMs: number): boolean {
  const n = d.getHours() * 60 + d.getMinutes();
  return r.brief && dernier !== d.toDateString() && n >= minutes(r.briefDebut) && n < minutes(r.briefFin) && absenceMs > 30 * 60_000;
}

/** Luminosité (0 à 1) pour une lumière en lux : l'œil perçoit la lumière par rapports, d'où l'échelle logarithmique. */
export function luminositePourLux(lux: number): number {
  const v = 0.06 + 0.94 * (Math.log10(1 + Math.max(0, lux)) / Math.log10(1 + 800));
  return Math.round(Math.min(1, v) * 100) / 100;
}

const m: Memoire = { dernier: Date.now(), signal: 0, douteux: false };
let attenteSignal = 0;

export const etatPresence = memoire<{ signal: number }>({ signal: 0 });

function occupe(): boolean {
  // On n'éteint pas : pendant une vidéo (dans le noir, la caméra ne voit rien), une conversation, un usage de la caméra,
  // le mode nuit (l'horloge doit rester lisible depuis le lit), ou si une autre app est affichée.
  return !!lecteurTve.get() || !!reveilSoleil.get() || assistant.get().ouvert || !!camera.get().usage || navigation.get().nuit || document.visibilityState !== "visible";
}

/** Luminosité à appliquer en temps normal : celle de la pièce, ou celle choisie. */
export function appliquerLuminosite() {
  if (reveilSoleil.get()) return; // le lever de soleil règle l'écran
  if (ecranNoir.get()) return bridge.setBrightness(0.01);
  if (navigation.get().nuit || veilleActive.get()) return; // réglées par leur propre code
  bridge.setBrightness(luxAuto.get() ?? reglages.get().luminosite);
}

function rallumer(parToucher: boolean) {
  if (!ecranNoir.get()) return;
  ecranNoir.set(false);
  appliquerLuminosite();
  if (!parToucher) return;
  // Quelqu'un a touché l'écran : si la caméra ne le confirme pas dans les 90 s, elle ne voit pas bien la pièce.
  clearTimeout(attenteSignal);
  const depuis = Date.now();
  attenteSignal = window.setTimeout(() => {
    if (m.signal < depuis) m.douteux = true;
  }, 90_000);
}

function signeDeVie(parToucher: boolean) {
  const maintenant = Date.now();
  const absence = maintenant - m.dernier;
  m.dernier = maintenant;
  rallumer(parToucher);
  // Un réveil ou une lecture en cours : on ne change pas l'écran.
  if (parToucher || reveilSoleil.get() || suite.get() || !doitOuvrirBrief(new Date(), presenceReglages.get(), dernierBrief.get(), absence)) return;
  dernierBrief.set(new Date().toDateString());
  if (veilleActive.get()) quitterVeille();
  if (navigation.get().nuit) activerNuit(false);
  aller("brief");
}

export function brancherPresence(): () => void {
  const regler = () => {
    const r = presenceReglages.get();
    bridge.presenceActiver(r.ecranNoir || r.brief);
    bridge.lumiereActiver(r.lumiere);
    if (!r.lumiere && luxAuto.get() !== null) {
      luxAuto.set(null);
      appliquerLuminosite();
    }
    if (!r.ecranNoir) rallumer(false);
  };
  regler();
  const toucher = () => signeDeVie(true);
  const offs = [
    presenceReglages.subscribe(regler),
    on("presence", (e) => {
      const p = e as { dernier: number; camera?: boolean };
      // Caméra tout juste rendue au service de Meta : on repart de zéro, sans conclure que quelqu'un est là.
      if (p.camera) {
        m.dernier = Date.now();
        return;
      }
      m.signal = Date.now();
      m.douteux = false;
      etatPresence.set({ signal: m.signal });
      signeDeVie(false);
    }),
    on("telecommande", () => signeDeVie(true)),
    on("lumiere", (v) => {
      if (!presenceReglages.get().lumiere) return;
      const cible = luminositePourLux(Number(v));
      const actuel = luxAuto.get();
      // On ne bouge que si ça se voit, pour éviter que l'écran ondule.
      if (actuel !== null && Math.abs(cible - actuel) < 0.04) return;
      luxAuto.set(cible);
      appliquerLuminosite();
    }),
    reveilSoleil.subscribe(() => reveilSoleil.get() && rallumer(false)),
    camera.subscribe(() => {
      m.dernier = Date.now();
      if (camera.get().usage) rallumer(false);
    }),
  ];
  addEventListener("pointerdown", toucher, true);
  const t = setInterval(() => {
    if (ecranNoir.get() || !doitEteindre(m, Date.now(), presenceReglages.get(), occupe())) return;
    ecranNoir.set(true);
    appliquerLuminosite();
  }, 10_000);
  return () => {
    clearInterval(t);
    clearTimeout(attenteSignal);
    removeEventListener("pointerdown", toucher, true);
    offs.forEach((f) => f());
  };
}
