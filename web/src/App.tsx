import { useEffect, useState, type ReactNode } from "react";
import { on } from "./lib/bridge";
import { activerNuit, aller, navigation, reglages, scene as sceneEtat } from "./lib/etat";
import { brancherRoutines } from "./lib/actions";
import type { Ecran } from "./lib/types";
import { BarreBas, BarreHaut } from "./ui/Chrome";
import { Fond, useFondEffectif } from "./ui/Fond";
import { CentreControle, IndicateurVolume } from "./ui/CentreControle";
import { Veille, useVeilleDepuisAdresse } from "./screens/Veille";
import { photosFond } from "./lib/fonds";
import { Accueil } from "./screens/Accueil";
import { Apps } from "./screens/Apps";
import { NowPlaying } from "./screens/NowPlaying";
import { Watch } from "./screens/Watch";
import { Agenda } from "./screens/Agenda";
import { Brief } from "./screens/Brief";
import { Espanol } from "./screens/Espanol";
import { Prepa } from "./screens/Prepa";
import { Routines } from "./screens/Routines";
import { Reglages } from "./screens/Reglages";
import { Nuit } from "./screens/Nuit";
import { Portrait } from "./screens/Portrait";

const ECRANS: Record<Ecran, () => ReactNode> = {
  accueil: () => <Accueil />,
  apps: () => <Apps />,
  musique: () => <NowPlaying />,
  watch: () => <Watch />,
  agenda: () => <Agenda />,
  brief: () => <Brief />,
  espanol: () => <Espanol />,
  prepa: () => <Prepa />,
  routines: () => <Routines />,
  reglages: () => <Reglages />,
};

/** Taille de référence : l'interface est dessinée en pixels physiques du Portal. */
function useScene() {
  const mesure = () => {
    const portrait = innerHeight > innerWidth;
    const [l, h] = portrait ? [800, 1280] : [1280, 800];
    return { portrait, l, h, echelle: Math.min(innerWidth / l, innerHeight / h) };
  };
  const [s, setS] = useState(mesure);
  useEffect(() => {
    const f = () => setS(mesure());
    addEventListener("resize", f);
    return () => removeEventListener("resize", f);
  }, []);
  return s;
}

/** Liens directs pour les tests : ?ecran=musique&modifier=1&nuit=1&theme=aube */
function lireAdresse() {
  const q = new URLSearchParams(location.search);
  const ecran = q.get("ecran") as Ecran | null;
  if (ecran && ecran in ECRANS) aller(ecran);
  if (q.get("modifier")) navigation.set((n) => ({ ...n, modifier: true }));
  if (q.get("nuit")) activerNuit(true);
  const theme = q.get("theme");
  if (theme === "verre" || theme === "aube") reglages.set((r) => ({ ...r, theme }));
}

export function App() {
  const r = reglages.use();
  const nav = navigation.use();
  const scene = useScene();
  useEffect(() => sceneEtat.set({ portrait: scene.portrait }), [scene.portrait]);
  const photos = photosFond.use();
  const veilleApercu = useVeilleDepuisAdresse();
  // Cadre photo en portrait : les photos importées défilent, quel que soit le fond choisi.
  const fondDemande = scene.portrait && r.portrait === "cadre" && photos.length > 0 ? "photos" : r.fond;
  const fondEffectif = useFondEffectif(fondDemande, r.diaporamaMinutes);

  useEffect(() => {
    lireAdresse();
    brancherRoutines();
    // Le natif peut demander un écran (routine, raccourci, test de recette).
    const off1 = on("ecran", (e) => typeof e === "string" && e in ECRANS && aller(e as Ecran));
    // Bouton Accueil d'Android pressé alors qu'on est déjà dans le launcher.
    const off2 = on("accueil", () => {
      if (navigation.get().nuit) return;
      aller("accueil");
    });
    // Mode nuit demandé par le natif (recette : --ez nuit true).
    const off3 = on("nuit", (v) => activerNuit(v === true || v === "true"));
    return () => {
      off1();
      off2();
      off3();
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = r.theme;
    document.documentElement.dataset.leger = String(r.effetsAlleges);
    document.documentElement.dataset.barres = r.barresVerre ? "verre" : "nues";
  }, [r.theme, r.effetsAlleges, r.barresVerre]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#1b2230]">
      <div
        className="absolute left-1/2 top-1/2 overflow-hidden"
        style={{ width: scene.l, height: scene.h, transform: `translate(-50%, -50%) scale(${scene.echelle})` }}
        data-testid="scene"
      >
        <Fond fond={fondEffectif} theme={r.theme} voile={r.voileFond} />
        {scene.portrait && r.portrait !== "interface" ? (
          <Portrait />
        ) : nav.modifier && nav.ecran === "accueil" && !scene.portrait ? (
          <Accueil />
        ) : (
          <div className="relative flex h-full flex-col gap-5 px-8 py-5">
            <BarreHaut />
            <main key={nav.ecran} className="apparition flex min-h-0 grow flex-col" data-ecran={nav.ecran}>
              {ECRANS[nav.ecran]()}
            </main>
            <BarreBas />
          </div>
        )}
        {!(scene.portrait && r.portrait !== "interface") && <CentreControle />}
        <IndicateurVolume />
      </div>
      {nav.nuit && <Nuit />}
      {veilleApercu && (
        <div className="absolute left-1/2 top-1/2 overflow-hidden" style={{ width: scene.l, height: scene.h, transform: `translate(-50%, -50%) scale(${scene.echelle})` }}>
          <Veille mode={veilleApercu} />
        </div>
      )}
    </div>
  );
}
