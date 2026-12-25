import type { Epreuve, Evenement, Routine, Tache } from "../lib/types";

/** Données d'exemple : remplacées dès qu'une source réelle est configurée dans les Réglages. */

function aujourdhui(h: number, m = 0): Date {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}

function iso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function dans(jours: number, h: number, m = 0): Date {
  const d = aujourdhui(h, m);
  d.setDate(d.getDate() + jours);
  return d;
}

export function agendaExemple(): Evenement[] {
  return [
    { id: "e1", titre: "Histoire-géo", debut: aujourdhui(8), fin: aujourdhui(10), source: "exemple" },
    { id: "e2", titre: "Oral d'anglais", debut: aujourdhui(10, 30), fin: aujourdhui(11, 30), source: "exemple" },
    { id: "e3", titre: "DS de maths", debut: aujourdhui(14), fin: aujourdhui(18), lieu: "salle B12", source: "exemple" },
    { id: "e4", titre: "Khôlle d'anglais", debut: aujourdhui(18, 30), fin: aujourdhui(19, 30), source: "exemple" },
  ];
}

export const EPREUVES_EXEMPLE: Epreuve[] = [
  { id: "p1", type: "DS", matiere: "Maths", debut: iso(dans(0, 14)), dureeMin: 240, lieu: "salle B12" },
  { id: "p2", type: "DS", matiere: "Économie", debut: iso(dans(4, 8)), dureeMin: 240, lieu: "salle A3" },
  { id: "p3", type: "Khôlle", matiere: "Anglais", debut: iso(dans(0, 18, 30)), dureeMin: 60, lieu: "salle C2" },
  { id: "p4", type: "Khôlle", matiere: "Management", debut: iso(dans(6, 17)), dureeMin: 60, lieu: "salle C4" },
];

export const TACHES_EXEMPLE: Tache[] = [
  { id: "t1", titre: "Relire les intégrales", faite: false },
  { id: "t2", titre: "Fiche éco chap. 4", faite: false },
  { id: "t3", titre: "Envoyer la facture", faite: true },
];

export const ROUTINES_PAR_DEFAUT: Routine[] = [
  { id: "r1", nom: "Telediario", heure: "07:30", jours: [1, 2, 3, 4, 5], actions: [{ type: "journal", programme: "dernier" }], active: true },
  { id: "r2", nom: "Podcast du matin", heure: "08:10", jours: [6, 7], actions: [{ type: "podcast", cible: "com.apple.android.music" }], active: false },
  { id: "r3", nom: "Daily Brief", heure: "06:45", jours: [1, 2, 3, 4, 5], actions: [{ type: "daily-brief" }], active: true },
  { id: "r4", nom: "Mode nuit", heure: "22:30", jours: [1, 2, 3, 4, 5, 6, 7], actions: [{ type: "mode-nuit" }], active: true },
  { id: "r5", nom: "Réveil", heure: "06:30", jours: [1, 2, 3, 4, 5], actions: [{ type: "reveil" }], active: true },
];

export const ANKI_EXEMPLE = { dues: 42, serie: 19, nouvelles: 10 };
