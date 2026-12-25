import { ECRANS_TELECOMMANDE, type ActionTelecommande, type EtatWeb } from "../telecommande/protocole";
import { assistant, executer as executerOutil, fermerAssistant, minuteurs, ouvrirAssistant } from "./assistantLive";
import { bridge, on } from "./bridge";
import { arreterSuite, audioBrief, basculerAudio, lancerBriefs, nomEtape, suite, suivant } from "./enchainement";
import { activerNuit, aller, navigation, reglages } from "./etat";
import { jouerRaccourci, raccourcisMusique } from "./musique";
import { lancerDernierJournal, lecteurTve, ouvrirDirect } from "./rtve";
import type { Ecran } from "./types";
import { centreOuvert } from "../ui/CentreControle";
import { lancerVeille, quitterVeille, veilleActive } from "./veille";

type Reponse = { ok: boolean; message?: string };

/** Revient à l'interface normale : ni veille, ni nuit, ni vidéo, ni assistant, ni centre de contrôle par-dessus. */
function degager() {
  centreOuvert.set(false);
  if (veilleActive.get()) quitterVeille();
  if (navigation.get().nuit) activerNuit(false);
  if (lecteurTve.get()) lecteurTve.set(null);
  if (assistant.get().ouvert) fermerAssistant();
}

function reponseOutil(r: unknown, message: string): Reponse {
  const o = r as { ok?: boolean; erreur?: string; message?: string };
  return o?.erreur ? { ok: false, message: o.erreur } : { ok: o?.ok !== false, message: o?.message ?? message };
}

/** Exécute un ordre venu du téléphone. */
export async function executerTelecommande(action: string, v: string): Promise<Reponse> {
  switch (action as ActionTelecommande) {
    case "ecran":
      if (!ECRANS_TELECOMMANDE.some((e) => e.id === v)) return { ok: false, message: "Écran inconnu" };
      degager();
      aller(v as Ecran);
      return { ok: true };
    case "theme":
      if (v !== "verre" && v !== "aube") return { ok: false, message: "Thème inconnu" };
      reglages.set((r) => ({ ...r, theme: v }));
      return { ok: true };
    case "nuit":
      if (v === "1") {
        degager();
        activerNuit(true);
      } else activerNuit(false);
      return { ok: true };
    case "veille":
      if (v === "1") {
        degager();
        lancerVeille();
      } else quitterVeille();
      return { ok: true };
    case "assistant":
      if (v === "fermer") fermerAssistant();
      else if (v === "gemini") ouvrirAssistant();
      else if (v === "muse") return bridge.museAppel() ? { ok: true } : { ok: false, message: "Muse n'est pas installée" };
      else if (v === "claude") return bridge.claudeVocal() ? { ok: true } : { ok: false, message: "Claude n'est pas installé" };
      else return { ok: false, message: "Assistant inconnu" };
      return { ok: true };
    case "journal":
      degager();
      if (v === "24h") ouvrirDirect(v);
      else if (v === "dernier") await lancerDernierJournal();
      return { ok: true };
    case "briefs": {
      const langues = v.split(",").filter((l): l is "fr" | "en" | "es" => ["fr", "en", "es"].includes(l));
      if (!langues.length) return { ok: false, message: "Langue inconnue" };
      lancerBriefs(langues);
      return { ok: true };
    }
    case "lecture":
      if (v === "basculer") basculerAudio();
      else if (v === "suivant") suivant();
      else if (v === "arreter") arreterSuite();
      else return { ok: false, message: "Commande inconnue" };
      return { ok: true };
    case "playlist": {
      const p = raccourcisMusique.get().find((x) => x.id === v);
      if (!p) return { ok: false, message: "Playlist introuvable" };
      return jouerRaccourci(p);
    }
    case "post-it":
      return reponseOutil(await executerOutil("post_it", { texte: v }), "Post-it ajouté");
    case "devoir":
      return reponseOutil(await executerOutil("devoir", { titre: v }), "Devoir ajouté");
    case "minuteur":
      return v === "0"
        ? reponseOutil(await executerOutil("minuteur", { annuler: true }), "Minuteur annulé")
        : reponseOutil(await executerOutil("minuteur", { minutes: Number(v) }), `Minuteur lancé : ${v} min`);
  }
  return { ok: false, message: "Commande inconnue" };
}

function etat(): EtatWeb {
  const s = suite.get();
  const a = audioBrief.get();
  const r = reglages.get();
  const n = navigation.get();
  return {
    ecran: n.ecran,
    nuit: n.nuit,
    veille: veilleActive.get(),
    tve: !!lecteurTve.get(),
    assistant: assistant.get().ouvert,
    nomAssistant: r.assistant.nom,
    theme: r.theme,
    minuteurs: minuteurs.get().map((m) => ({ nom: m.nom, fin: m.fin })),
    lecture: s && { nom: nomEtape(s.etapes[s.index]), rang: s.etapes.length > 1 ? `${s.index + 1} sur ${s.etapes.length}` : "", enLecture: !!a?.enLecture, audio: !!a, suite: s.index + 1 < s.etapes.length },
    playlists: raccourcisMusique.get().map((p) => ({ id: p.id, nom: p.titreExact ?? p.nom, image: p.image, couleur: p.couleur })),
  };
}

/** Branche les ordres du téléphone, et publie l'état de l'interface à chaque changement. */
export function brancherTelecommande(): () => void {
  let dernier = "";
  let prevu = 0;
  const publier = () => {
    prevu = 0;
    const e = etat();
    const json = JSON.stringify(e);
    if (json === dernier) return;
    dernier = json;
    bridge.telecommandeEtat(e);
  };
  // L'assistant change plusieurs fois par seconde (niveau du micro) : on regroupe.
  const bientot = () => {
    if (!prevu) prevu = window.setTimeout(publier, 150);
  };
  const offs = [
    ...[reglages, navigation, veilleActive, lecteurTve, assistant, minuteurs, raccourcisMusique, suite, audioBrief].map((s) => s.subscribe(bientot)),
    on("telecommande", (charge) => {
      const { id, action, v } = charge as { id: string; action: string; v: string };
      executerTelecommande(action, v)
        .catch((e): Reponse => ({ ok: false, message: e instanceof Error ? e.message : "Échec" }))
        .then((r) => id && bridge.telecommandeReponse(id, r));
    }),
  ];
  publier();
  return () => {
    clearTimeout(prevu);
    offs.forEach((f) => f());
  };
}
