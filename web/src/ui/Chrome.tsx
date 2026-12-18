import { Pause, Play, Settings } from "lucide-react";
import { bridge } from "../lib/bridge";
import { aller, navigation, reglages } from "../lib/etat";
import { useMaintenant } from "../lib/horloge";
import { useMedia } from "../lib/media";
import { dateLongue } from "../lib/temps";
import type { Ecran, Theme } from "../lib/types";
import { Pochette } from "../widgets/medias";
import { BoutonRond, cx, Segments } from "./base";

export function BarreHaut() {
  const maintenant = useMaintenant();
  const { theme } = reglages.use();
  const { ecran } = navigation.use();
  return (
    <div className="flex h-[56px] flex-none items-center justify-between px-2" data-testid="barre-haut">
      <span className="text-[20px] font-semibold leading-[26px]">{dateLongue(maintenant)}</span>
      <div className="flex items-center gap-4">
        <Segments<Theme>
          options={[
            { valeur: "verre", libelle: "Verre" },
            { valeur: "aube", libelle: "Aube" },
          ]}
          valeur={theme}
          onChange={(t) => reglages.set((r) => ({ ...r, theme: t }))}
        />
        {ecran === "accueil" && (
          <button
            data-testid="modifier"
            onClick={() => navigation.set((n) => ({ ...n, modifier: true }))}
            className="capsule appui flex h-[52px] items-center px-5 text-[17px] font-semibold"
          >
            Modifier
          </button>
        )}
        <BoutonRond label="Réglages" taille={52} onClick={() => aller("reglages")}>
          <Settings size={24} strokeWidth={1.75} />
        </BoutonRond>
      </div>
    </div>
  );
}

const ONGLETS: { ecran: Ecran; libelle: string }[] = [
  { ecran: "accueil", libelle: "Accueil" },
  { ecran: "apps", libelle: "Apps" },
  { ecran: "musique", libelle: "Now Playing" },
  { ecran: "watch", libelle: "Watch" },
];

export function BarreBas() {
  const { ecran } = navigation.use();
  const media = useMedia();
  return (
    <div className="flex flex-none items-center justify-center gap-4" data-testid="barre-bas">
      <nav className="capsule flex items-center gap-1 p-1.5">
        {ONGLETS.map((o) => (
          <button
            key={o.ecran}
            onClick={() => aller(o.ecran)}
            aria-current={ecran === o.ecran ? "page" : undefined}
            className={cx("appui rounded-full px-7 py-[14px] text-[19px] leading-[24px]", ecran === o.ecran ? "bg-white font-semibold text-encre" : "font-medium")}
          >
            {o.libelle}
          </button>
        ))}
      </nav>
      {media && ecran !== "musique" && (
        <div className="capsule apparition flex items-center gap-4 py-1.5 pl-1.5 pr-2" data-testid="mini-lecteur">
          <button className="flex items-center gap-4 text-left" onClick={() => aller("musique")}>
            <span className="overflow-hidden rounded-full">
              <Pochette media={media} taille={52} rayon={26} />
            </span>
            <span className="flex max-w-[200px] flex-col">
              <span className="truncate text-[18px] font-semibold leading-[22px]">{media.titre}</span>
              <span className="texte-2 truncate text-[17px] leading-[20px]">{media.source}</span>
            </span>
          </button>
          <BoutonRond label={media.enLecture ? "Pause" : "Lecture"} taille={56} className="!bg-transparent !border-0 !shadow-none" onClick={() => bridge.mediaCommand("toggle")}>
            {media.enLecture ? <Pause size={26} fill="currentColor" /> : <Play size={26} fill="currentColor" />}
          </BoutonRond>
        </div>
      )}
    </div>
  );
}
