/** Styles d'horloge, partagés par le widget de l'accueil et (bientôt) l'écran de veille. */
export type StyleHorloge = "theme" | "fin" | "editorial" | "led" | "contour" | "degrade" | "neon" | "flip" | "anneau" | "epuree";

export const STYLES_HORLOGE: { id: StyleHorloge; nom: string }[] = [
  { id: "theme", nom: "Selon le thème" },
  { id: "fin", nom: "Très fin" },
  { id: "editorial", nom: "Éditorial" },
  { id: "led", nom: "LED" },
  { id: "contour", nom: "Contour" },
  { id: "degrade", nom: "Dégradé" },
  { id: "neon", nom: "Néon" },
  { id: "flip", nom: "Palettes" },
  { id: "anneau", nom: "Anneau" },
  { id: "epuree", nom: "Aiguilles épurées" },
];

/** Styles dessinés dans un cercle (le widget les place à côté du texte). */
export const STYLES_RONDS: StyleHorloge[] = ["anneau", "epuree"];

/** Ramène un ancien style supprimé au style du thème. */
export function styleValide(s: string): StyleHorloge {
  return STYLES_HORLOGE.some((x) => x.id === s) ? (s as StyleHorloge) : "theme";
}

/** Ce qu'affiche la ligne du bas du widget horloge, à côté de la salutation. */
export type InfoHorloge = "date" | "meteo" | "prochain" | "prepa" | "rien";

export const INFOS_HORLOGE: { id: InfoHorloge; nom: string }[] = [
  { id: "date", nom: "Date" },
  { id: "meteo", nom: "Météo" },
  { id: "prochain", nom: "Agenda" },
  { id: "prepa", nom: "Révisions" },
  { id: "rien", nom: "Rien" },
];

const UNITES = ["zéro", "une", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
const DIZAINES = ["", "", "vingt", "trente", "quarante", "cinquante"];

/** Nombre de 0 à 59 en lettres (orthographe traditionnelle, féminin : « une »). */
export function nombreEnLettres(n: number): string {
  if (n < 20) return UNITES[n];
  const d = Math.floor(n / 10);
  const u = n % 10;
  if (u === 0) return DIZAINES[d];
  if (u === 1) return `${DIZAINES[d]} et une`;
  return `${DIZAINES[d]}-${UNITES[u]}`;
}

/** « Vingt-trois heures trente-huit », « Midi pile », « Une heure cinq ». */
export function heureEnLettres(d: Date): string {
  const h = d.getHours();
  const m = d.getMinutes();
  const heures = h === 0 ? "minuit" : h === 12 ? "midi" : `${nombreEnLettres(h)} ${h === 1 ? "heure" : "heures"}`;
  const texte = m === 0 ? `${heures} pile` : `${heures} ${nombreEnLettres(m)}`;
  return texte.charAt(0).toUpperCase() + texte.slice(1);
}
