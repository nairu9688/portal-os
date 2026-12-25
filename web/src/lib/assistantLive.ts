import { bridge, on } from "./bridge";
import { activerNuit, aller, epreuves, reglages, routines, souvenirs } from "./etat";
import { lireIcs } from "./ics";
import { chargerMeteo, libelleMeteo } from "./meteo";
import { ajouterDevoir, ajouterPostIt, arreterChrono, demarrerChrono, lirePlanningPlus, MATIERES_PP } from "./planningPlus";
import { jouerPlaylist, jouerRaccourci, jouerRecherche, raccourcisMusique, raccourciPour } from "./musique";
import { adressesIcal, prochainesEpreuves } from "./sources";
import { camera, videoGemini } from "./camera";
import { memoire } from "./store";
import { sujets } from "./dailyBrief";
import { CATALOGUE, journauxChoisis, lancerDernierJournal, ouvrirDirect } from "./rtve";
import { lancerSuite } from "./enchainement";
import { jourIso } from "./temps";
import type { ActionRoutine, Ecran } from "./types";
import { EDITION_EXEMPLE } from "../data/brief";

/**
 * Assistant vocal temps réel (Gemini Live). Le natif gère le micro, la voix et la connexion ;
 * ici : les consignes, les outils (actions sur le Portal, données de Naïm, cartes visuelles)
 * et l'état affiché par l'interface plein écran.
 */

/** Carte visuelle que l'assistant choisit d'afficher pour illustrer sa réponse. */
export interface Carte {
  id: number;
  type: "texte" | "liste" | "etapes" | "chiffres" | "tableau" | "citation";
  titre: string;
  sousTitre?: string;
  texte?: string;
  elements?: { titre: string; detail?: string; valeur?: string }[];
  colonnes?: string[];
  lignes?: string[][];
}

export interface Minuteur {
  id: number;
  nom: string;
  fin: number;
}

export type Phase = "repos" | "connexion" | "ecoute" | "parle" | "fin-proche";

export interface EtatAssistant {
  ouvert: boolean;
  phase: Phase;
  /** Ce que Naïm vient de dire (tour en cours). */
  entendu: string;
  /** Ce que l'assistant répond (tour en cours). */
  reponse: string;
  cartes: Carte[];
  /** Dernière action faite (« Apple Music ouvert »…). */
  action: string | null;
  cle: "principale" | "secours";
  erreur: string | null;
  niveau: number;
}

const REPOS: EtatAssistant = { ouvert: false, phase: "repos", entendu: "", reponse: "", cartes: [], action: null, cle: "principale", erreur: null, niveau: 0 };
export const assistant = memoire<EtatAssistant>(REPOS);
export const minuteurs = memoire<Minuteur[]>([]);

let idCarte = 0;
let nouveauTour = true;
let silence: number | undefined;

/* ------------------------------------------------------------------ */
/* Consignes                                                           */
/* ------------------------------------------------------------------ */

function consignes(): string {
  const r = reglages.get();
  const nom = r.assistant.nom || "Gemini";
  const maintenant = new Date();
  const date = maintenant.toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const memoire = souvenirs.get().map((s) => "- " + s.texte).join("\n");
  return [
    `Tu es ${nom}, l'assistant vocal du Portal de Naïm (un écran tactile posé sur son bureau, avec Portal OS, son interface maison).`,
    `Naïm est étudiant en prépa ECT (économie, droit, management, maths, langues) et développeur web freelance. Il habite près de ${r.ville.nom}.`,
    `Nous sommes le ${date}.`,
    "Parle français, sauf si Naïm te parle dans une autre langue (il pratique l'espagnol et l'anglais : réponds alors dans cette langue).",
    "Réponds à l'oral : phrases courtes, naturelles, sans lire de listes ni de symboles. Va droit au but.",
    "Quand une réponse gagne à être vue (étapes, chiffres, comparaison, liste, tableau, définition à retenir), appelle l'outil afficher en même temps que tu parles, et ne lis pas tout à voix haute : résume et renvoie à l'écran.",
    "Pour agir sur le Portal (ouvrir un écran ou une app, musique, volume, luminosité, minuteur, mode nuit, journaux espagnols), utilise les outils plutôt que d'expliquer comment faire.",
    "Pour l'agenda, les DS et khôlles, les devoirs, la météo ou le Daily Brief de Naïm, appelle l'outil correspondant avant de répondre. Pour l'actualité, appuie-toi sur le Daily Brief ; utilise la recherche Google seulement si elle est disponible.",
    "Quand Naïm dit merci, au revoir, c'est bon, ou qu'il n'a plus rien à demander, appelle terminer.",
    "Ne répète jamais une réponse déjà dite. Quand tu affiches une carte, dis l'essentiel une seule fois.",
    "Musique : Naïm écoute Apple Music. Pour une playlist à lui, appelle jouer_playlist. " +
      raccourcisMusique
        .get()
        .map((m) => `« ${m.phrases.concat(m.nom).join(" », « ")} » → playlist ${m.playlist}${m.aleatoire ? " en aléatoire" : ""}`)
        .join(" ; ") +
      ". Pour un artiste, un titre ou un album, appelle jouer_musique.",
    "Caméra : tu ne vois rien tant qu'elle est coupée. Allume-la avec l'outil camera quand Naïm veut te montrer quelque chose, sinon laisse-la coupée. Quand tu la reçois, aide-le sur ce qu'il montre (objet, exercice, document) ; si l'image est floue ou coupée, dis-lui comment la placer. Ne commente ni son apparence ni sa chambre.",
    "Prépa : tu peux lancer ou arrêter une session de travail Planning Plus (chrono), ajouter un post-it ou un devoir.",
    memoire ? `Ce dont tu te souviens sur Naïm :\n${memoire}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/* ------------------------------------------------------------------ */
/* Outils                                                              */
/* ------------------------------------------------------------------ */

const ECRANS: Ecran[] = ["accueil", "agenda", "brief", "prepa", "tve", "espanol", "musique", "watch", "apps", "routines", "reglages"];

const OUTILS = [
  {
    name: "ouvrir_ecran",
    description: "Ouvre un écran de Portal OS : accueil, agenda, brief (Daily Brief), prepa, tve (journaux espagnols), espanol, musique, watch (vidéo), apps, routines, reglages.",
    parameters: { type: "object", properties: { ecran: { type: "string", enum: ECRANS } }, required: ["ecran"] },
  },
  {
    name: "ouvrir_app",
    description: "Ouvre une application installée sur le Portal, d'après son nom (Netflix, YouTube, Apple Music, WhatsApp, Claude…).",
    parameters: { type: "object", properties: { nom: { type: "string" } }, required: ["nom"] },
  },
  {
    name: "jouer_playlist",
    description: "Lance une playlist de la bibliothèque Apple Music de Naïm, en aléatoire par défaut (ses raccourcis sont dans les consignes).",
    parameters: { type: "object", properties: { nom: { type: "string" }, aleatoire: { type: "boolean" } }, required: ["nom"] },
  },
  {
    name: "jouer_musique",
    description: "Cherche et lance de la musique dans Apple Music : un titre, un artiste, un album ou un genre.",
    parameters: {
      type: "object",
      properties: { recherche: { type: "string" }, type: { type: "string", enum: ["titre", "artiste", "album"] }, aleatoire: { type: "boolean" } },
      required: ["recherche"],
    },
  },
  {
    name: "controle_musique",
    description: "Contrôle la lecture en cours : lecture, pause, suivant, précédent.",
    parameters: { type: "object", properties: { action: { type: "string", enum: ["lecture", "pause", "suivant", "precedent"] } }, required: ["action"] },
  },
  {
    name: "volume",
    description: "Règle le volume, en pourcentage (0 à 100), ou le monte ou le baisse.",
    parameters: {
      type: "object",
      properties: { pourcentage: { type: "number" }, sens: { type: "string", enum: ["monter", "baisser", "couper"] } },
    },
  },
  {
    name: "luminosite",
    description: "Règle la luminosité de l'écran, en pourcentage (0 à 100).",
    parameters: { type: "object", properties: { pourcentage: { type: "number" } }, required: ["pourcentage"] },
  },
  {
    name: "minuteur",
    description: "Lance un minuteur affiché à l'écran, avec une sonnerie à la fin. Ou annule les minuteurs.",
    parameters: {
      type: "object",
      properties: { minutes: { type: "number" }, nom: { type: "string" }, annuler: { type: "boolean" } },
    },
  },
  {
    name: "session_travail",
    description: "Lance ou arrête une session de travail Planning Plus (chrono). Matière facultative : " + MATIERES_PP.map((m) => m.cle).join(", ") + ".",
    parameters: { type: "object", properties: { action: { type: "string", enum: ["lancer", "arreter"] }, matiere: { type: "string" } }, required: ["action"] },
  },
  {
    name: "post_it",
    description: "Ajoute un post-it dans Planning Plus.",
    parameters: { type: "object", properties: { texte: { type: "string" } }, required: ["texte"] },
  },
  {
    name: "devoir",
    description: "Ajoute un devoir à faire dans Planning Plus.",
    parameters: { type: "object", properties: { titre: { type: "string" } }, required: ["titre"] },
  },
  {
    name: "camera",
    description:
      "Allume ou coupe la caméra du Portal, pour voir ce que Naïm te montre. Appelle-la avec « allumer » dès qu'il dit « regarde », « regarde ça », « tu vois ? », « qu'est-ce que c'est ? » en montrant quelque chose, et « couper » quand il a fini ou le demande.",
    parameters: { type: "object", properties: { action: { type: "string", enum: ["allumer", "couper"] } }, required: ["action"] },
  },
  { name: "mode_nuit", description: "Passe le Portal en mode nuit (écran sombre, heure et planning).", parameters: { type: "object", properties: {} } },
  {
    name: "journal_espagnol",
    description: "Lance un journal télévisé espagnol de RTVE en rediffusion (le plus récent des journaux choisis par Naïm), ou le direct de 24 Horas.",
    parameters: { type: "object", properties: { quoi: { type: "string", enum: ["dernier_journal", "direct_24h"] } }, required: ["quoi"] },
  },
  {
    name: "ecouter_brief",
    description: "Lit à voix haute le Daily Brief audio de Naïm, dans une ou plusieurs langues à la suite, puis éventuellement le dernier journal espagnol. Pour un simple résumé parlé, utilise plutôt daily_brief.",
    parameters: { type: "object", properties: { langues: { type: "array", items: { type: "string", enum: ["fr", "en", "es"] } }, puis_journal: { type: "boolean" } }, required: ["langues"] },
  },
  {
    name: "reveil",
    description: "Règle ou annule le réveil soleil de Naïm pour la prochaine fois qu'il est cette heure-là (« réveille-moi à 7 h »).",
    parameters: { type: "object", properties: { heure: { type: "string", description: "HH:MM" }, annuler: { type: "boolean" } } },
  },
  {
    name: "agenda",
    description: "Événements de l'agenda de Naïm (Google Agenda) pour aujourd'hui et les jours suivants.",
    parameters: { type: "object", properties: { jours: { type: "number", description: "Nombre de jours à partir d'aujourd'hui (1 = aujourd'hui)." } } },
  },
  {
    name: "prepa",
    description: "Prépa de Naïm (Planning Plus) : prochains DS et khôlles, devoirs, série de travail, temps de travail de la semaine, post-it, programme du soir.",
    parameters: { type: "object", properties: {} },
  },
  { name: "meteo", description: "Météo actuelle et prévisions des prochains jours là où habite Naïm.", parameters: { type: "object", properties: {} } },
  {
    name: "daily_brief",
    description: "Le Daily Brief du jour de Naïm (son résumé d'actualité) : les infos du matin et les sujets.",
    parameters: { type: "object", properties: { langue: { type: "string", enum: ["fr", "en", "es"] } } },
  },
  {
    name: "afficher",
    // Non bloquant : Gemini continue de parler pendant que la carte s'affiche (et ne répète pas sa réponse ensuite).
    behavior: "NON_BLOCKING",
    description:
      "Affiche une carte visuelle à l'écran pour illustrer la réponse. type : texte (définition, explication courte), liste (points), etapes (méthode numérotée), chiffres (valeurs clés avec libellé), tableau (comparaison), citation.",
    parameters: {
      type: "object",
      properties: {
        type: { type: "string", enum: ["texte", "liste", "etapes", "chiffres", "tableau", "citation"] },
        titre: { type: "string" },
        sousTitre: { type: "string" },
        texte: { type: "string" },
        elements: {
          type: "array",
          items: { type: "object", properties: { titre: { type: "string" }, detail: { type: "string" }, valeur: { type: "string" } }, required: ["titre"] },
        },
        colonnes: { type: "array", items: { type: "string" } },
        lignes: { type: "array", items: { type: "array", items: { type: "string" } } },
      },
      required: ["type", "titre"],
    },
  },
  {
    name: "retenir",
    description: "Retient une information durable sur Naïm, quand il le demande (« souviens-toi que… »).",
    parameters: { type: "object", properties: { texte: { type: "string" } }, required: ["texte"] },
  },
  { name: "terminer", description: "Termine la conversation et ferme l'assistant.", parameters: { type: "object", properties: {} } },
];

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Trouve l'app installée dont le nom ressemble le plus à `nom`. */
export function trouverApp(nom: string, apps = bridge.listApps()) {
  const n = norm(nom);
  return apps.find((a) => norm(a.label) === n) ?? apps.find((a) => norm(a.label).includes(n)) ?? apps.find((a) => n.includes(norm(a.label)));
}

function signaler(action: string) {
  assistant.set((a) => ({ ...a, action }));
}

async function agenda(jours: number) {
  const adresses = adressesIcal(reglages.get().sources.icalUrl);
  if (!adresses.length) return { erreur: "L'agenda n'est pas branché." };
  const debut = new Date();
  debut.setHours(0, 0, 0, 0);
  const fin = new Date(debut.getTime() + Math.max(1, Math.min(14, jours)) * 86400000);
  const reps = await Promise.all(adresses.map((u) => bridge.http(u).catch(() => null)));
  const evts = reps
    .filter((r) => r && r.status === 200)
    .flatMap((r) => lireIcs(r!.body, debut, fin))
    .sort((a, b) => a.debut.getTime() - b.debut.getTime());
  return {
    evenements: evts.map((e) => ({
      titre: e.titre,
      debut: e.debut.toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }),
      fin: e.fin.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
      lieu: e.lieu,
      journee: e.journee,
    })),
  };
}

export async function executer(nom: string, args: Record<string, unknown>): Promise<unknown> {
  const r = reglages.get();
  switch (nom) {
    case "ouvrir_ecran": {
      const e = String(args.ecran) as Ecran;
      if (!ECRANS.includes(e)) return { erreur: "Écran inconnu" };
      aller(e);
      signaler(`Écran ${e} ouvert`);
      return { ok: true };
    }
    case "ouvrir_app": {
      const app = trouverApp(String(args.nom ?? ""));
      if (!app) return { erreur: `Aucune app « ${args.nom} » sur le Portal` };
      const ok = bridge.launchApp(app.package);
      signaler(`${app.label} ouvert`);
      return { ok, app: app.label };
    }
    case "jouer_playlist": {
      const nom = String(args.nom ?? "");
      const raccourci = raccourciPour(nom);
      const res = raccourci
        ? await jouerRaccourci(typeof args.aleatoire === "boolean" ? { ...raccourci, aleatoire: args.aleatoire } : raccourci)
        : await jouerPlaylist(nom, typeof args.aleatoire === "boolean" ? args.aleatoire : true);
      signaler(res.ok ? `▶ ${res.message}` : res.message);
      return res;
    }
    case "jouer_musique": {
      const recherche = String(args.recherche ?? "");
      const raccourci = raccourciPour(recherche);
      if (raccourci) {
        const res = await jouerRaccourci(raccourci);
        signaler(`▶ ${res.message}`);
        return res;
      }
      const type = (["artiste", "album"].includes(String(args.type)) ? args.type : "") as "artiste" | "album" | "";
      const ok = jouerRecherche(recherche, type, Boolean(args.aleatoire));
      signaler(`▶ ${recherche}`);
      return { ok };
    }
    case "session_travail": {
      if (args.action === "arreter") {
        await arreterChrono();
        signaler("Session arrêtée");
        return { ok: true };
      }
      const m = String(args.matiere ?? "").toLowerCase();
      const matiere = MATIERES_PP.find((x) => x.cle === m || x.nom.toLowerCase() === m)?.cle ?? "";
      await demarrerChrono(matiere);
      signaler(`Session lancée${matiere ? " : " + matiere : ""}`);
      return { ok: true };
    }
    case "post_it":
      await ajouterPostIt(String(args.texte ?? ""));
      signaler("Post-it ajouté");
      return { ok: true };
    case "devoir":
      await ajouterDevoir(String(args.titre ?? ""));
      signaler("Devoir ajouté");
      return { ok: true };
    case "controle_musique": {
      const cmd = { lecture: "play", pause: "pause", suivant: "next", precedent: "previous" }[String(args.action)] as "play" | "pause" | "next" | "previous";
      return { ok: bridge.mediaCommand(cmd) };
    }
    case "volume": {
      const c = bridge.controles();
      if (!c) return { erreur: "Volume indisponible" };
      let v = c.volume;
      if (typeof args.pourcentage === "number") v = Math.round((args.pourcentage / 100) * c.volumeMax);
      else if (args.sens === "monter") v = c.volume + Math.ceil(c.volumeMax / 6);
      else if (args.sens === "baisser") v = c.volume - Math.ceil(c.volumeMax / 6);
      else if (args.sens === "couper") v = 0;
      v = Math.max(0, Math.min(c.volumeMax, v));
      bridge.setVolume(v);
      signaler(`Volume ${Math.round((v / c.volumeMax) * 100)} %`);
      return { ok: true, pourcentage: Math.round((v / c.volumeMax) * 100) };
    }
    case "luminosite": {
      const p = Math.max(0, Math.min(100, Number(args.pourcentage)));
      bridge.setLuminositeSysteme(p / 100);
      signaler(`Luminosité ${p} %`);
      return { ok: true };
    }
    case "minuteur": {
      if (args.annuler) {
        minuteurs.set([]);
        return { ok: true };
      }
      const min = Number(args.minutes);
      if (!(min > 0)) return { erreur: "Durée manquante" };
      const m = { id: Date.now(), nom: String(args.nom ?? "Minuteur"), fin: Date.now() + min * 60000 };
      minuteurs.set((l) => [...l, m]);
      signaler(`Minuteur ${m.nom} : ${min} min`);
      return { ok: true };
    }
    case "camera": {
      if (args.action !== "allumer") {
        void videoGemini(false);
        signaler("Caméra coupée");
        return { ok: true };
      }
      const r2 = await videoGemini(true);
      if (!r2.ok) return { erreur: r2.message };
      return { ok: true, note: "La caméra est allumée : tu reçois maintenant les images. Réponds d'après ce que tu vois." };
    }
    case "mode_nuit":
      setTimeout(() => {
        fermerAssistant();
        activerNuit(true);
      }, 2500);
      return { ok: true };
    case "journal_espagnol":
      setTimeout(() => {
        fermerAssistant();
        if (args.quoi === "direct_24h") ouvrirDirect("24h");
        else void lancerDernierJournal();
      }, 2500);
      return { ok: true, journaux: CATALOGUE.filter((c) => journauxChoisis.get().includes(c.id)).map((c) => c.nom) };
    case "ecouter_brief": {
      const langues = ((args.langues as string[]) ?? ["fr"]).filter((l): l is "fr" | "en" | "es" => ["fr", "en", "es"].includes(l));
      if (!langues.length) return { erreur: "Langue inconnue" };
      const etapes: ActionRoutine[] = langues.map((langue) => ({ type: "brief-audio", langue }));
      if (args.puis_journal) etapes.push({ type: "journal", programme: "dernier" });
      // On laisse Gemini finir sa phrase, puis il laisse la place.
      setTimeout(() => {
        fermerAssistant();
        lancerSuite(etapes, "Daily Brief");
      }, 2500);
      return { ok: true };
    }
    case "reveil": {
      const ID = "reveil-gemini";
      if (args.annuler) {
        routines.set((l) => l.map((x) => (x.id === ID ? { ...x, active: false } : x)));
        signaler("Réveil annulé");
        return { ok: true };
      }
      const h = String(args.heure ?? "").match(/^(\d{1,2})[:h](\d{2})?$/);
      if (!h || Number(h[1]) > 23 || Number(h[2] ?? 0) > 59) return { erreur: "Heure manquante, au format HH:MM" };
      const heure = `${h[1].padStart(2, "0")}:${h[2] ?? "00"}`;
      const quand = new Date();
      quand.setHours(Number(h[1]), Number(h[2] ?? 0), 0, 0);
      if (quand.getTime() <= Date.now()) quand.setDate(quand.getDate() + 1);
      routines.set((l) => {
        const avant = l.find((x) => x.id === ID);
        const modele = avant ?? l.find((x) => x.reveil);
        const r = { id: ID, nom: "Réveil ponctuel", heure, jours: [jourIso(quand)], active: true, uneFois: true, actions: modele?.actions ?? [{ type: "brief-audio" as const, langue: "fr" as const }], reveil: modele?.reveil ?? { aube: 20, volume: 0.6, carillon: true } };
        return [...l.filter((x) => x.id !== ID), { ...r, avance: r.reveil.aube }];
      });
      signaler(`Réveil à ${heure}`);
      return { ok: true, prevu: quand.toLocaleString("fr-FR", { weekday: "long", hour: "2-digit", minute: "2-digit" }) };
    }
    case "agenda":
      return agenda(Number(args.jours) || 1);
    case "prepa": {
      const pp = await lirePlanningPlus().catch(() => null);
      if (pp) return pp;
      return { epreuves: prochainesEpreuves(epreuves.get()).slice(0, 8) };
    }
    case "meteo": {
      const m = await chargerMeteo(r.ville.lat, r.ville.lon);
      return {
        ville: r.ville.nom,
        maintenant: { temperature: m.temperature, ressenti: m.ressenti, ciel: libelleMeteo(m.code), vent: m.vent, humidite: m.humidite },
        aujourdhui: { max: m.max, min: m.min, pluie: m.pluie },
        jours: m.jours.slice(0, 5).map((j) => ({ date: j.date, ciel: libelleMeteo(j.code), max: j.max, min: j.min })),
      };
    }
    case "daily_brief": {
      const langue = (["fr", "en", "es"].includes(String(args.langue)) ? args.langue : "fr") as "fr" | "en" | "es";
      const base = (r.sources.briefUrl || "https://daily-brief-naim1.vercel.app").replace(/\/+$/, "");
      const rep = await bridge.http(`${base}/api/portal/edition?lang=${langue}`).catch(() => null);
      const e = rep && rep.status === 200 ? JSON.parse(rep.body) : EDITION_EXEMPLE[langue];
      return {
        date: e.date,
        titre: e.headline,
        infosDuMatin: e.morningBrief,
        sujets: sujets(e).map((s) => ({ rubrique: s.rubrique, titre: s.title, resume: s.summary, prepa: s.prepa?.text })),
      };
    }
    case "afficher": {
      const carte = { ...(args as unknown as Omit<Carte, "id">), id: ++idCarte } as Carte;
      assistant.set((a) => ({ ...a, cartes: [...a.cartes, carte].slice(-3) }));
      return { ok: true };
    }
    case "retenir": {
      const texte = String(args.texte ?? "").trim();
      if (texte) souvenirs.set((l) => [...l, { id: "s" + Date.now(), texte }]);
      signaler("Retenu");
      return { ok: true };
    }
    case "terminer":
      setTimeout(fermerAssistant, 1800);
      return { ok: true };
  }
  return { erreur: "Outil inconnu" };
}

/* ------------------------------------------------------------------ */
/* Conversation                                                        */
/* ------------------------------------------------------------------ */

/** Ferme la conversation après 7 secondes sans nouvelle demande, pour ne pas consommer pour rien. */
let premierTour = true;
function armerSilence() {
  clearTimeout(silence);
  silence = window.setTimeout(
    () => {
      if (assistant.get().phase === "ecoute") fermerAssistant();
    },
    // Caméra allumée : on laisse le temps de montrer, de chercher l'exercice, de réfléchir.
    camera.get().usage === "gemini" ? 45000 : premierTour ? 10000 : 7000,
  );
}

on("assistant", (charge) => {
  const m = charge as { type: string; [k: string]: unknown };
  switch (m.type) {
    case "etat":
      assistant.set((a) => ({ ...a, phase: m.phase as Phase, cle: (m.cle as EtatAssistant["cle"]) ?? a.cle, erreur: null }));
      if (m.phase === "ecoute") armerSilence();
      else clearTimeout(silence);
      break;
    case "entendu":
      clearTimeout(silence);
      assistant.set((a) => (nouveauTour ? { ...a, entendu: String(m.texte), reponse: "", action: null } : { ...a, entendu: a.entendu + String(m.texte) }));
      nouveauTour = false;
      break;
    case "reponse":
      assistant.set((a) => ({ ...a, reponse: a.reponse + String(m.texte) }));
      break;
    case "tour":
    case "interrompu":
      nouveauTour = true;
      premierTour = false;
      break;
    case "niveau":
      assistant.set((a) => ({ ...a, niveau: Number(m.micro) || 0 }));
      // Naïm parle : le compte à rebours de fermeture repart.
      if (Number(m.micro) > 0.03 && assistant.get().phase === "ecoute") armerSilence();
      break;
    case "cle":
      assistant.set((a) => ({ ...a, cle: "secours" }));
      break;
    case "outils": {
      const appels = (m.appels as { id: string; name: string; args?: Record<string, unknown> }[]) ?? [];
      void Promise.all(
        appels.map(async (c) => {
          let response: unknown;
          try {
            response = await executer(c.name, c.args ?? {});
          } catch (e) {
            response = { erreur: e instanceof Error ? e.message : String(e) };
          }
          // Réponse silencieuse pour la carte : sinon Gemini relit sa réponse une seconde fois.
          return { id: c.id, name: c.name, response: { resultat: response }, ...(c.name === "afficher" ? { scheduling: "SILENT" } : {}) };
        }),
      ).then((reponses) => bridge.assistantOutils(reponses));
      break;
    }
    case "erreur":
      assistant.set((a) => ({ ...a, phase: "repos", erreur: String(m.message ?? "Erreur") }));
      break;
    case "fin":
      assistant.set((a) => ({ ...a, phase: "repos" }));
      break;
  }
});

export function ouvrirAssistant() {
  const r = reglages.get();
  const { geminiCleGratuite, geminiCle } = r.sources;
  nouveauTour = true;
  premierTour = true;
  assistant.set({ ...REPOS, ouvert: true, phase: "connexion" });
  if (!geminiCleGratuite && !geminiCle) {
    assistant.set((a) => ({ ...a, phase: "repos", erreur: "Aucune clé Gemini : à régler dans Réglages, Assistant." }));
    return;
  }
  bridge.assistantDemarrer({
    cle: geminiCleGratuite || geminiCle,
    cleSecours: geminiCleGratuite ? geminiCle : "",
    // Sans clé gratuite, la clé principale est la payante : la recherche Google peut alors servir.
    principaleEstPayante: !geminiCleGratuite,
    modele: r.assistant.modele,
    voix: r.assistant.voix,
    semiDuplex: r.assistant.semiDuplex,
    instructions: consignes(),
    outils: OUTILS,
  });
}

// La caméra vient de s'allumer ou de se couper : le compte à rebours repart avec la bonne durée.
let usageAvant = camera.get().usage;
camera.subscribe(() => {
  if (camera.get().usage === usageAvant) return;
  usageAvant = camera.get().usage;
  if (assistant.get().ouvert && assistant.get().phase === "ecoute") armerSilence();
});

export function fermerAssistant() {
  clearTimeout(silence);
  bridge.assistantArreter();
  assistant.set(REPOS);
}

export function ecrireAssistant(texte: string) {
  nouveauTour = true;
  assistant.set((a) => ({ ...a, entendu: texte, reponse: "", action: null }));
  bridge.assistantTexte(texte);
}

export const NOMS_OUTILS = OUTILS.map((o) => o.name);

/* ------------------------------------------------------------------ */
/* Mot de réveil (Vosk, sur l'appareil)                                */
/* ------------------------------------------------------------------ */

export interface EtatReveil {
  etat: "arrete" | "telechargement" | "ecoute" | "detecte" | "erreur" | "muet";
  progression?: number;
  message?: string;
}
export const reveil = memoire<EtatReveil>({ etat: "arrete" });

on("reveil", (charge) => {
  const r = charge as EtatReveil & { qui?: string };
  reveil.set(r);
  if (r.etat !== "detecte") return;
  // « Hey Muse » : appel vocal dans l'app Muse. « Hey Gemini » : notre assistant, qui reçoit aussi la suite de la phrase.
  if (r.qui === "muse") bridge.museAppel();
  else if (!assistant.get().ouvert) ouvrirAssistant();
});

/** Le modèle français connaît « gemini » ; un autre nom n'est écouté que s'il est dans son vocabulaire. */
export function appliquerMotReveil() {
  const { motReveil, nom } = reglages.get().assistant;
  if (!motReveil) {
    bridge.reveilDesactiver();
    return;
  }
  const mots = Array.from(new Set(["gemini", "muse", nom.trim().toLowerCase()].filter(Boolean)));
  bridge.reveilActiver(mots);
}
