import { bridge } from "./bridge";
import { epreuves, reglages, souvenirs } from "./etat";
import { prochainesEpreuves, dateEpreuve } from "./sources";
import { heure2, jourRelatif } from "./temps";
import { deMatiere } from "../widgets/prepa";
import type { IA } from "./types";

/** Texte envoyé à l'IA : la mémoire locale peut être jointe en contexte. */
export function composerDemande(question: string, avecMemoire: boolean, memoire: string[]): string {
  const q = question.trim();
  if (!avecMemoire || memoire.length === 0) return q;
  return `Contexte sur moi :\n${memoire.map((m) => "- " + m).join("\n")}\n\n${q}`;
}

/**
 * Envoie la demande à l'IA choisie, sans API payante :
 * 1. l'app Android de l'IA si elle est installée (intent SEND, texte prérempli) ;
 * 2. sinon son site, avec la demande dans l'adresse.
 */
export function envoyer(ia: IA, question: string): { ok: boolean; message: string } {
  const r = reglages.get();
  const conf = r.ia[ia];
  const texte = composerDemande(question, r.joindreMemoire, souvenirs.get().map((s) => s.texte));
  if (!question.trim()) return { ok: false, message: "La demande est vide." };
  if (conf.paquet && bridge.shareText(conf.paquet, texte)) return { ok: true, message: `Envoyé à ${conf.nom}.` };
  if (conf.url && bridge.openUrl(conf.url + encodeURIComponent(texte))) return { ok: true, message: `${conf.nom} ouvert dans le navigateur.` };
  return { ok: false, message: `${conf.nom} n'est pas configuré : voir Réglages, Assistant.` };
}

/** Petit résumé local affiché par le widget Assistant (aucune IA appelée). */
export function resumeDuJour(maintenant = new Date()): { titre: string; texte: string } {
  const semaine = new Date(maintenant.getTime() + 7 * 86400000);
  const avenir = prochainesEpreuves(epreuves.get(), maintenant);
  const ds = avenir.filter((e) => e.type === "DS" && dateEpreuve(e) < semaine);
  const nombres = ["Aucun", "Un", "Deux", "Trois", "Quatre", "Cinq"];
  if (avenir.length === 0) return { titre: "Rien de prévu", texte: "Aucune épreuve à venir. Ajoute tes DS et khôlles dans Prépa." };
  const titre = ds.length ? `${nombres[Math.min(ds.length, 5)]} DS cette semaine` : "Pas de DS cette semaine";
  let jourPrecedent = "";
  const morceaux = avenir.slice(0, 2).map((e) => {
    const d = dateEpreuve(e);
    const jour = jourRelatif(d, maintenant);
    const quand = jour === jourPrecedent ? `à ${heure2(d)}` : `${jour} à ${heure2(d)}`;
    jourPrecedent = jour;
    const quoi = e.type === "DS" ? e.matiere : `${e.type.toLowerCase()} ${deMatiere(e.matiere)}`;
    return `${quoi} ${quand}`;
  });
  return { titre, texte: morceaux.join(", ").replace(/^./, (c) => c.toUpperCase()) + "." };
}
