import { bridge, on } from "./bridge";
import { persisted } from "./store";

/**
 * Playlists de Naïm dans Apple Music, lancées directement (en aléatoire) par le service de
 * bibliothèque d'Apple Music, sans ouvrir l'app à l'écran.
 */
export interface RaccourciMusique {
  id: string;
  /** Nom affiché. */
  nom: string;
  /** Nom de la playlist dans Apple Music. */
  playlist: string;
  /** Ce que Naïm peut dire pour la lancer (l'assistant s'en sert). */
  phrases: string[];
  /** Lien de partage Apple Music de la playlist (music.apple.com/…/pl.u-…) : c'est lui qui désigne TA playlist. */
  lien?: string;
  /** Pochette et nom exacts, lus sur la page publique de la playlist (à partir du lien). */
  image?: string;
  titreExact?: string;
  aleatoire: boolean;
  couleur: string;
}

export const APPLE_MUSIC = "com.apple.android.music";

export const RACCOURCIS_PAR_DEFAUT: RaccourciMusique[] = [
  { id: "mainly-pop", nom: "Mainly Pop", playlist: "Mainly Pop", phrases: ["mets ma musique", "ma musique"], aleatoire: true, couleur: "#FA2D55" },
  { id: "luismi", nom: "Luismi", playlist: "Luismi", phrases: ["mets du Luis Miguel", "Luis Miguel"], aleatoire: true, couleur: "#C8102E" },
  { id: "old-money", nom: "Old Money", playlist: "Old Money", phrases: ["mets ma musique de vieux", "musique de vieux"], aleatoire: true, couleur: "#8B6B3E" },
  { id: "wesh-wesh", nom: "Wesh Wesh", playlist: "Wesh Wesh", phrases: ["mets wesh wesh"], aleatoire: true, couleur: "#7C3AED" },
];

export const raccourcisMusique = persisted<RaccourciMusique[]>("raccourcis-musique", RACCOURCIS_PAR_DEFAUT);
/** Identifiants des playlists déjà trouvées dans la bibliothèque (nom normalisé → mediaId). */
const trouvees = persisted<Record<string, string>>("playlists-trouvees", {});

export interface ElementBibliotheque {
  id: string;
  titre: string;
  sousTitre: string;
  parcourable: boolean;
  jouable: boolean;
}

const attentes = new Map<string, (r: { elements?: ElementBibliotheque[]; erreur?: string }) => void>();
on("musique-liste", (charge) => {
  const r = charge as { demande: string; elements?: ElementBibliotheque[]; erreur?: string };
  attentes.get(r.demande)?.(r);
  attentes.delete(r.demande);
});

let compteur = 0;
/** Enfants d'un nœud de la bibliothèque (la racine si `parent` est vide). */
export function parcourir(parent = "", paquet = APPLE_MUSIC): Promise<ElementBibliotheque[]> {
  const demande = "m" + ++compteur;
  return new Promise((ok, ko) => {
    const delai = setTimeout(() => {
      attentes.delete(demande);
      ko(new Error("La bibliothèque ne répond pas"));
    }, 8000);
    attentes.set(demande, (r) => {
      clearTimeout(delai);
      if (r.erreur) ko(new Error(r.erreur === "refus" ? "Apple Music refuse l'accès à sa bibliothèque" : "Bibliothèque illisible"));
      else ok(r.elements ?? []);
    });
    if (!bridge.musiqueParcourir(paquet, parent, demande)) {
      clearTimeout(delai);
      attentes.delete(demande);
      ko(new Error("Indisponible ici"));
    }
  });
}

export const normaliser = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Cherche une playlist par son nom, en parcourant la bibliothèque (3 niveaux au plus). */
export async function trouverPlaylist(nom: string, paquet = APPLE_MUSIC): Promise<ElementBibliotheque | null> {
  const cible = normaliser(nom);
  const connue = trouvees.get()[cible];
  if (connue) return { id: connue, titre: nom, sousTitre: "", parcourable: false, jouable: true };
  let niveau: { id: string; profondeur: number }[] = [{ id: "", profondeur: 0 }];
  const vus = new Set<string>();
  while (niveau.length) {
    const suivant: { id: string; profondeur: number }[] = [];
    for (const n of niveau) {
      // À la racine, un refus d'Apple Music remonte tel quel (sinon on croirait la playlist absente).
      const enfants = n.profondeur === 0 ? await parcourir(n.id, paquet) : await parcourir(n.id, paquet).catch(() => []);
      for (const e of enfants) {
        if (vus.has(e.id)) continue;
        vus.add(e.id);
        if (normaliser(e.titre) === cible) {
          trouvees.set((t) => ({ ...t, [cible]: e.id }));
          return e;
        }
        if (e.parcourable && n.profondeur < 2) suivant.push({ id: e.id, profondeur: n.profondeur + 1 });
      }
    }
    niveau = suivant;
  }
  return null;
}

/**
 * Lance une playlist, en aléatoire par défaut. Apple Music cache sa bibliothèque aux autres apps
 * (racine vide) : on demande alors à son lecteur de chercher la playlist, comme le ferait un assistant vocal.
 */
/**
 * Nom et pochette exacts d'une playlist, lus sur sa page publique Apple Music
 * (« old money by nanim on Apple Music », et l'image de couverture en 600 × 600).
 */
export async function infosPlaylist(lien: string): Promise<{ titre?: string; image?: string }> {
  const rep = await bridge.http(lien, { headers: { "User-Agent": "Mozilla/5.0" } });
  if (rep.status !== 200) return {};
  const h = rep.body;
  const og = h.match(/<meta property="og:title" content="([^"]*)"/)?.[1] ?? "";
  const titre = og.replace(/&amp;/g, "&").replace(/ (by|de|par) .+ (on|sur) Apple Music$/i, "").trim() || undefined;
  const art = h.slice(h.indexOf('"artwork":{"dictionary":'), h.indexOf('"artwork":{"dictionary":') + 900).match(/"url":"([^"]+)"/)?.[1];
  const image = art?.replace("{w}", "600").replace("{h}", "600").replace("{c}", "bb").replace("{f}", "jpg").replace(/\\u0026/g, "&");
  return { titre, image };
}

/** Complète les raccourcis qui ont un lien mais pas encore de pochette. */
export async function completerPochettes() {
  for (const r of raccourcisMusique.get()) {
    if (!r.lien || r.image) continue;
    const i = await infosPlaylist(r.lien).catch(() => ({}) as { titre?: string; image?: string });
    if (i.image || i.titre) raccourcisMusique.set((l) => l.map((x) => (x.id === r.id ? { ...x, image: i.image, titreExact: i.titre } : x)));
  }
}

/** Lance la playlist d'un raccourci : par son lien si on l'a (la tienne), sinon par son nom. */
export async function jouerRaccourci(r: RaccourciMusique, paquet = APPLE_MUSIC): Promise<{ ok: boolean; message: string }> {
  if (r.lien) {
    const ok = bridge.musiqueJouerLien(paquet, r.lien, r.aleatoire);
    // Si le lecteur ne sait pas jouer le lien, Apple Music s'ouvre sur la playlist (un toucher sur Aléatoire suffit).
    const verdict = await new Promise<boolean>((fin) => {
      const stop = on("musique-lien", (c) => {
        stop();
        fin(Boolean((c as { joue?: boolean }).joue));
      });
      setTimeout(() => {
        stop();
        fin(false);
      }, 12000);
    });
    if (ok && verdict) return { ok: true, message: `${r.nom}${r.aleatoire ? " en aléatoire" : ""}` };
    bridge.openUrl(r.lien, paquet);
    return { ok: true, message: `${r.nom} ouverte dans Apple Music` };
  }
  return jouerPlaylist(r.playlist, r.aleatoire, paquet);
}

export async function jouerPlaylist(nom: string, aleatoire = true, paquet = APPLE_MUSIC): Promise<{ ok: boolean; message: string }> {
  const connue = trouvees.get()[normaliser(nom)];
  if (connue) {
    bridge.musiqueJouer(paquet, connue, aleatoire);
    return { ok: true, message: `${nom}${aleatoire ? " en aléatoire" : ""}` };
  }
  const p = await trouverPlaylist(nom, paquet).catch(() => null);
  if (p) {
    bridge.musiqueJouer(paquet, p.id, aleatoire);
    return { ok: true, message: `${p.titre}${aleatoire ? " en aléatoire" : ""}` };
  }
  if (!bridge.musiqueRechercher(paquet, nom, "playlist", aleatoire)) return { ok: false, message: "Lecture impossible ici" };
  return { ok: true, message: `${nom}${aleatoire ? " en aléatoire" : ""}` };
}

/** Un artiste, un album ou un titre, cherché et joué par le lecteur de l'app. */
export function jouerRecherche(recherche: string, type: "artiste" | "album" | "" = "", aleatoire = false, paquet = APPLE_MUSIC): boolean {
  return bridge.musiqueRechercher(paquet, recherche, type, aleatoire);
}

/** Retient l'élément de bibliothèque choisi à la main pour une playlist. */
export function retenirPlaylist(nom: string, mediaId: string) {
  trouvees.set((t) => ({ ...t, [normaliser(nom)]: mediaId }));
}

// Pour les tests sur l'appareil (lancés depuis le Mac par ADB).
(window as unknown as Record<string, unknown>).__musique = { parcourir, trouverPlaylist, jouerPlaylist, jouerRecherche, raccourcisMusique, completerPochettes };

/** Le raccourci qui correspond à une demande (« mets ma musique de vieux »…), s'il y en a un. */
export function raccourciPour(demande: string): RaccourciMusique | undefined {
  const d = normaliser(demande);
  const liste = raccourcisMusique.get();
  // La phrase la plus longue d'abord : « ma musique de vieux » avant « ma musique ».
  const candidats = liste.flatMap((r) => [r.nom, r.playlist, ...r.phrases].map((p) => ({ r, p: normaliser(p) }))).sort((a, b) => b.p.length - a.p.length);
  return candidats.find((c) => c.p && d.includes(c.p))?.r;
}
