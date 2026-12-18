export const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
export const JOURS_COURTS = ["L", "M", "M", "J", "V", "S", "D"]; // lundi → dimanche
export const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

export const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** « Vendredi 18 décembre » */
export function dateLongue(d: Date): string {
  return majuscule(`${JOURS[d.getDay()]} ${d.getDate() === 1 ? "1er" : d.getDate()} ${MOIS[d.getMonth()]}`);
}

/** « 7:42 » (format de l'horloge des maquettes) */
export function heure(d: Date): string {
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** « 14:00 » */
export function heure2(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** 1 = lundi … 7 = dimanche */
export function jourIso(d: Date): number {
  return d.getDay() === 0 ? 7 : d.getDay();
}

export function salutation(d: Date, nom: string): string {
  const h = d.getHours();
  const mot = h < 5 ? "Bonne nuit" : h < 18 ? "Bonjour" : "Bonsoir";
  return nom ? `${mot} ${nom}` : mot;
}

/**
 * Durée restante lisible, comme sur la maquette :
 * « 6 h 18 », « 42 min », « 3 j », « demain 8:00 ».
 */
export function restant(cible: Date, maintenant: Date): { valeur: string; passe: boolean } {
  const ms = cible.getTime() - maintenant.getTime();
  if (ms <= 0) return { valeur: "En cours", passe: true };
  const min = Math.floor(ms / 60000);
  if (min < 60) return { valeur: `${min} min`, passe: false };
  const h = Math.floor(min / 60);
  if (h < 24) return { valeur: `${h} h ${String(min % 60).padStart(2, "0")}`, passe: false };
  const j = Math.round(h / 24);
  return { valeur: `${j} j`, passe: false };
}

export function memeJour(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** « aujourd'hui », « demain », « mardi », « mardi 3 mars » */
export function jourRelatif(d: Date, maintenant: Date): string {
  const debut = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const ecart = Math.round((debut(d) - debut(maintenant)) / 86400000);
  if (ecart === 0) return "aujourd'hui";
  if (ecart === 1) return "demain";
  if (ecart > 1 && ecart < 7) return JOURS[d.getDay()];
  return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`;
}

export function dureeTexte(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

/** « 3:07 » pour une position de lecture */
export function minSec(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
