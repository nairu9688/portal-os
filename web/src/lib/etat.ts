import { bridge } from "./bridge";
import type { InfoHorloge, StyleHorloge } from "./horloges";
import { layoutValide, pagesValides } from "./layout";
import { memoire, persisted } from "./store";
import type { Ecran, Epreuve, IA, Placement, Routine, Souvenir, Tache, Theme } from "./types";
import { EPREUVES_EXEMPLE, ROUTINES_PAR_DEFAUT, TACHES_EXEMPLE } from "../data/exemple";

export interface Reglages {
  theme: Theme;
  /** Voir lib/fonds.ts : image fournie, couleur, dégradé, photo ou diaporama. */
  fond: string;
  /** Flou appliqué au fond d'écran. */
  flouFond: "aucun" | "leger" | "moyen" | "fort";
  /** Voile sombre sur le fond, pour la lisibilité. */
  voileFond: "auto" | "aucun" | "leger" | "fort";
  /** Durée d'affichage de chaque photo en mode alterné, en minutes. */
  diaporamaMinutes: number;
  /** Dernière couleur personnalisée choisie. */
  couleurPerso: string;
  prenom: string;
  /** Vue de l'agenda. */
  agendaVue: "jour" | "3jours" | "semaine";
  /** Capsules en verre autour des barres du haut et du bas. */
  barresVerre: boolean;
  /** Onglets de la barre du bas (Accueil est toujours là). */
  onglets: Ecran[];
  /** Widget horloge : style des chiffres et ligne d'infos à côté de la salutation. */
  horloge: { style: StyleHorloge; infos: InfoHorloge };
  ville: { nom: string; lat: number; lon: number };
  /** Décalage des paroles, en ms (positif = paroles en avance). */
  decalageParoles: number;
  favoris: string[];
  /** Apps lancées récemment depuis Watch, pour la rangée « Reprendre ». */
  recentsWatch: string[];
  iaParDefaut: IA;
  /** Paquets ou adresses utilisés pour chaque IA. */
  ia: Record<IA, { nom: string; paquet: string; url: string }>;
  joindreMemoire: boolean;
  /** Assistant vocal temps réel (Gemini Live). */
  assistant: {
    /** Nom auquel il répond (et mot de réveil). */
    nom: string;
    /** Voix de Gemini Live (Aoede, Kore, Puck, Charon…). */
    voix: string;
    modele: string;
    /** Couper le micro pendant qu'il parle (si l'écho le fait s'interrompre lui-même). */
    semiDuplex: boolean;
    /** App de musique par défaut. */
    appMusique: string;
    /** Mot de réveil « Gemini », écouté sur l'appareil (hors ligne). */
    motReveil: boolean;
  };
  /** Sources de données (vides = données d'exemple). */
  sources: {
    icalUrl: string;
    briefUrl: string;
    ankiConnect: string;
    /** Adresse de Planning Plus (https://…vercel.app). */
    planningPlus: string;
    /** Jeton d'API « pp_… » : secret, seulement sur l'appareil. */
    planningPlusJeton: string;
    priseUrlOn: string;
    priseUrlOff: string;
    /** Clés Gemini (secrets, seulement sur l'appareil) : la gratuite d'abord, la payante en secours. */
    geminiCleGratuite: string;
    geminiCle: string;
  };
  luminosite: number;
  nuit: { luminosite: number; horlogeSeule: boolean };
  orientation: "auto" | "paysage" | "portrait" | "verrouille";
  /** Coupe les flous si l'appareil rame. */
  effetsAlleges: boolean;
  /** En portrait : toute l'interface, la lecture du Brief ou le cadre photo. */
  portrait: "interface" | "lecture" | "cadre";
}

export const REGLAGES_PAR_DEFAUT: Reglages = {
  theme: "verre",
  fond: "auto",
  voileFond: "auto",
  flouFond: "aucun",
  diaporamaMinutes: 10,
  couleurPerso: "#4A5D8C",
  prenom: "Naïm",
  horloge: { style: "theme", infos: "date" },
  onglets: ["agenda", "brief", "prepa", "watch", "apps"],
  barresVerre: true,
  agendaVue: "3jours",
  ville: { nom: "Versailles", lat: 48.8049, lon: 2.1204 },
  decalageParoles: 0,
  favoris: ["com.apple.android.music", "com.netflix.mediaclient", "io.github.jqssun.airplay"],
  recentsWatch: [],
  iaParDefaut: "claude",
  ia: {
    claude: { nom: "Claude", paquet: "com.anthropic.claude", url: "https://claude.ai/new?q=" },
    gemini: { nom: "Gemini", paquet: "com.google.android.apps.bard", url: "https://gemini.google.com/app?q=" },
    muse: { nom: "Muse", paquet: "com.facebook.aura", url: "" },
  },
  joindreMemoire: true,
  sources: { icalUrl: "", briefUrl: "", ankiConnect: "", planningPlus: "", planningPlusJeton: "", priseUrlOn: "", priseUrlOff: "", geminiCleGratuite: "", geminiCle: "" },
  assistant: { nom: "Gemini", voix: "Aoede", modele: "gemini-4-live", semiDuplex: false, appMusique: "com.apple.android.music", motReveil: true },
  luminosite: -1,
  nuit: { luminosite: 0.02, horlogeSeule: true },
  orientation: "auto",
  effetsAlleges: false,
  portrait: "interface",
};

export const LAYOUT_PAR_DEFAUT: Placement[] = [
  { id: "horloge", kind: "horloge", taille: "moyen", col: 0, row: 0 },
  { id: "ds", kind: "compte-a-rebours", taille: "petit", col: 2, row: 0 },
  { id: "meteo", kind: "meteo", taille: "petit", col: 3, row: 0 },
  { id: "agenda", kind: "agenda", taille: "moyen", col: 0, row: 1 },
  { id: "assistant", kind: "assistant", taille: "moyen", col: 2, row: 1 },
];

export const reglages = persisted<Reglages>("reglages", REGLAGES_PAR_DEFAUT, (s) => ({
  ...REGLAGES_PAR_DEFAUT,
  ...s,
  ia: { ...REGLAGES_PAR_DEFAUT.ia, ...(s?.ia ?? {}) },
  sources: { ...REGLAGES_PAR_DEFAUT.sources, ...(s?.sources ?? {}) },
  assistant: { ...REGLAGES_PAR_DEFAUT.assistant, ...(s?.assistant ?? {}) },
  nuit: { ...REGLAGES_PAR_DEFAUT.nuit, ...(s?.nuit ?? {}) },
  horloge: { ...REGLAGES_PAR_DEFAUT.horloge, ...(s?.horloge ?? {}) },
}));
export const disposition = persisted<Placement[]>("disposition", LAYOUT_PAR_DEFAUT, (s) =>
  layoutValide(s) ? s : LAYOUT_PAR_DEFAUT,
);
/**
 * Toutes les pages de l'accueil, chacune avec sa disposition. null tant que l'accueil n'a jamais été
 * modifié page par page : la page 1 vient alors de `disposition` et les suivantes sont rangées automatiquement.
 */
export const pagesAccueil = persisted<Placement[][] | null>("pages-accueil", null, (s) => (pagesValides(s) ? s : null));
/** Anciennes routines (une seule action, « jt-espagnol ») converties à la lecture. */
export function migrerRoutines(l: unknown): Routine[] {
  if (!Array.isArray(l)) return ROUTINES_PAR_DEFAUT;
  return l.map((r) => {
    const { action, ...reste } = r;
    const actions = (reste.actions ?? (action ? [action] : [])).map((a: { type: string }) => (a.type === "jt-espagnol" ? { type: "journal", programme: "dernier" } : a));
    return { ...reste, actions, avance: reste.reveil?.aube ?? 0 };
  });
}
export const routines = persisted<Routine[]>("routines", ROUTINES_PAR_DEFAUT, migrerRoutines);
export const epreuves = persisted<Epreuve[]>("epreuves", EPREUVES_EXEMPLE);
export const taches = persisted<Tache[]>("taches", TACHES_EXEMPLE);
export const souvenirs = persisted<Souvenir[]>("souvenirs", [
  { id: "s1", texte: "Je suis en prépa ECT, première année." },
  { id: "s2", texte: "Je préfère des réponses courtes, avec la méthode avant le résultat." },
]);
export const pomodoro = persisted("pomodoro", { travailMin: 25, pauseMin: 5, serie: 0, derniereSession: "" });
export const cacheParoles = persisted<Record<string, string | null>>("cache-paroles", {});

/* État d'interface, non sauvegardé */
export const navigation = memoire<{ ecran: Ecran; modifier: boolean; nuit: boolean }>({
  ecran: "accueil",
  modifier: false,
  nuit: false,
});

export function aller(ecran: Ecran) {
  navigation.set((n) => ({ ...n, ecran, modifier: false }));
}

/** Luminosité calculée d'après la lumière de la pièce (null : réglage manuel). Voir lib/presence.ts. */
export const luxAuto = memoire<number | null>(null);

export function activerNuit(actif: boolean) {
  navigation.set((n) => ({ ...n, nuit: actif, modifier: false }));
  const r = reglages.get();
  bridge.setBrightness(actif ? r.nuit.luminosite : luxAuto.get() ?? r.luminosite);
}

// Les routines sont recopiées côté natif pour être déclenchées même app fermée.
routines.subscribe(() => bridge.scheduleRoutines(routines.get()));

/** Orientation de l'écran, tenue à jour par App (le Portal pivote tout seul). */
export const scene = memoire<{ portrait: boolean }>({ portrait: false });
