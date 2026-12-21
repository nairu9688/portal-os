import logoAppleTv from "../assets/logos/appletv.svg";
import logoArte from "../assets/logos/arte.svg";
import logoFrance24 from "../assets/logos/france24.svg";
import logoFree from "../assets/logos/free.svg";
import logoNetflix from "../assets/logos/netflix.svg";
import logoPodcasts from "../assets/logos/podcasts.svg";
import logoRtve from "../assets/logos/rtve.svg";
import logoTiktok from "../assets/logos/tiktok.svg";
import logoYoutube from "../assets/logos/youtube.svg";

/**
 * Tuiles de l'écran Watch, façon écran d'accueil de l'Apple TV : fond plein aux couleurs de l'app,
 * logo officiel au centre (fichiers de Wikimedia Commons, recolorés en blanc quand le fond est sombre).
 * Usage personnel, sur le Portal de Naïm.
 */

interface Tuile {
  fond: string;
  logo: string;
  /** Largeur du logo, en pourcentage de la tuile. */
  largeur: number;
  /** Hauteur maximale du logo, en pourcentage de la tuile. */
  hauteur?: number;
}

const TUILES: Record<string, Tuile> = {
  netflix: { fond: "#000", logo: logoNetflix, largeur: 62 },
  youtube: { fond: "linear-gradient(160deg, #262626 0%, #0b0b0b 100%)", logo: logoYoutube, largeur: 66 },
  appletv: { fond: "linear-gradient(160deg, #2b2b2e 0%, #000 100%)", logo: logoAppleTv, largeur: 50 },
  rtve: { fond: "linear-gradient(150deg, #F5A717 0%, #EE7A1C 50%, #E6511F 100%)", logo: logoRtve, largeur: 52 },
  freetv: { fond: "linear-gradient(150deg, #E0242C 0%, #B3141B 100%)", logo: logoFree, largeur: 62 },
  tiktok: { fond: "#000", logo: logoTiktok, largeur: 68 },
  podcasts: { fond: "linear-gradient(180deg, #F452FF 0%, #832BC1 100%)", logo: logoPodcasts, largeur: 62, hauteur: 78 },
  arte: { fond: "linear-gradient(160deg, #1c1c1c 0%, #000 100%)", logo: logoArte, largeur: 60 },
  france24: { fond: "#00A7E3", logo: logoFrance24, largeur: 50, hauteur: 70 },
};

/** Tuile Apple TV d'une app ; à défaut de logo, son nom. */
export function TuileWatch({ id, nom }: { id: string; nom: string }) {
  const t = TUILES[id];
  return (
    <span
      className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-[24px] shadow-[0_14px_34px_rgba(0,0,0,0.45)] ring-1 ring-white/10"
      style={{ background: t?.fond ?? "#222" }}
    >
      {t ? (
        <img
          src={t.logo}
          alt={nom}
          draggable={false}
          className="object-contain"
          style={{ width: `${t.largeur}%`, maxHeight: `${t.hauteur ?? 55}%` }}
        />
      ) : (
        <span className="text-[30px] font-bold text-white">{nom}</span>
      )}
      {/* Reflet en haut, comme les icônes de l'Apple TV. */}
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/15 via-transparent to-transparent" />
    </span>
  );
}
