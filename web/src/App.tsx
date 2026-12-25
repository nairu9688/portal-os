import { useEffect, useState, type ReactNode } from "react";
import { bridge, on } from "./lib/bridge";
import { activerNuit, aller, luxAuto, navigation, reglages, scene as sceneEtat } from "./lib/etat";
import { brancherRoutines } from "./lib/actions";
import type { Ecran } from "./lib/types";
import { BarreBas, BarreHaut } from "./ui/Chrome";
import { Fond, useFondEffectif } from "./ui/Fond";
import { appliquerConfigImportee } from "./lib/importConfig";
import { lecteurTve } from "./lib/rtve";
import { LecteurTve } from "./ui/LecteurTve";
import { AssistantPleinEcran, SonnerieMinuteurs } from "./ui/AssistantPleinEcran";
import { appliquerMotReveil, assistant } from "./lib/assistantLive";
import { Tve } from "./screens/Tve";
import { brancherAlbum, lancerVeille, luminositeSelonHeure, quitterVeille, veilleActive, veilleReglages } from "./lib/veille";
import { CentreControle, IndicateurVolume } from "./ui/CentreControle";
import { Veille, useVeilleDepuisAdresse } from "./screens/Veille";
import { pageAccueil } from "./screens/Accueil";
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
import { Portrait } from "./screens/Portrait";
import { brancherTelecommande } from "./lib/telecommande";
import { brancherPresence, ecranNoir } from "./lib/presence";
import { brancherSuite } from "./lib/enchainement";
import { brancherReveil, reveilSoleil } from "./lib/reveil";
import { ReveilSoleil } from "./ui/ReveilSoleil";

const ECRANS: Record<Ecran, () => ReactNode> = {
  accueil: () => <Accueil />,
  apps: () => <Apps />,
  musique: () => <NowPlaying />,
  watch: () => <Watch />,
  agenda: () => <Agenda />,
  brief: () => <Brief />,
  espanol: () => <Espanol />,
  tve: () => <Tve />,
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
  const veilleEnCours = veilleActive.use();
  const tve = lecteurTve.use();
  const assistantOuvert = assistant.use().ouvert;
  const noir = ecranNoir.use();
  const reveil = !!reveilSoleil.use();
  useVeilleAutomatique();
  // Cadre photo en portrait : les photos importées défilent, quel que soit le fond choisi.
  const fondDemande = scene.portrait && r.portrait === "cadre" && photos.length > 0 ? "photos" : r.fond;
  const fondEffectif = useFondEffectif(fondDemande, r.diaporamaMinutes);

  useEffect(() => {
    lireAdresse();
    brancherRoutines();
    // Configuration envoyée depuis le Mac (adresses iCal, jeton…) : au démarrage et à chaque retour.
    appliquerConfigImportee();
    brancherAlbum();
    // Mot de réveil « Gemini » (écoute sur l'appareil, hors ligne).
    appliquerMotReveil();
    const surRetour = () => document.visibilityState === "visible" && appliquerConfigImportee();
    document.addEventListener("visibilitychange", surRetour);
    // Le natif peut demander un écran (routine, raccourci, test de recette).
    const off1 = on("ecran", (e) => typeof e === "string" && e in ECRANS && aller(e as Ecran));
    // Bouton Accueil d'Android pressé alors qu'on est déjà dans le launcher.
    const off2 = on("accueil", () => {
      if (navigation.get().nuit) return;
      aller("accueil");
      pageAccueil.set(0);
    });
    // Mode nuit demandé par le natif (recette : --ez nuit true).
    const off3 = on("nuit", (v) => activerNuit(v === true || v === "true"));
    // Ordres de la télécommande (iPhone), et état publié pour elle.
    const off4 = brancherTelecommande();
    const off5 = brancherPresence();
    const off6 = brancherSuite();
    const off7 = brancherReveil();
    return () => {
      off1();
      off2();
      off3();
      off4();
      off5();
      off6();
      off7();
      document.removeEventListener("visibilitychange", surRetour);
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
        <div
          className="absolute inset-0"
          style={r.flouFond === "aucun" ? undefined : { filter: `blur(${{ leger: 6, moyen: 14, fort: 28 }[r.flouFond]}px)`, transform: "scale(1.08)" }}
        >
          <Fond fond={fondEffectif} theme={r.theme} voile={r.voileFond} minutes={r.diaporamaMinutes} />
        </div>
        {scene.portrait && r.portrait !== "interface" ? (
          <Portrait />
        ) : nav.modifier && nav.ecran === "accueil" && !scene.portrait ? (
          <Accueil />
        ) : (
          <div className="relative flex h-full flex-col gap-5 px-8 pb-3 pt-5">
            <BarreHaut />
            <main key={nav.ecran} className="apparition flex min-h-0 grow flex-col" data-ecran={nav.ecran}>
              {ECRANS[nav.ecran]()}
            </main>
            <BarreBas />
          </div>
        )}
        {!(scene.portrait && r.portrait !== "interface") && <CentreControle />}
        <SonnerieMinuteurs />
        <IndicateurVolume />
      </div>
      {nav.nuit && (
        // Mode nuit (lune, routine) : la Nuit de l'écran de veille, avec le planning du jour. Un toucher en sort.
        <div className="fixed inset-0 z-50 bg-black" onClick={() => activerNuit(false)} data-testid="nuit">
          <div className="absolute left-1/2 top-1/2 overflow-hidden" style={{ width: scene.l, height: scene.h, transform: `translate(-50%, -50%) scale(${scene.echelle})` }}>
            <Veille mode="nuit" />
          </div>
        </div>
      )}
      {tve && (
        <div className="fixed inset-0 z-50 bg-black">
          <div className="absolute left-1/2 top-1/2 overflow-hidden" style={{ width: scene.l, height: scene.h, transform: `translate(-50%, -50%) scale(${scene.echelle})` }}>
            <LecteurTve />
          </div>
        </div>
      )}
      {veilleEnCours && !veilleApercu && (
        <div className="absolute left-1/2 top-1/2 overflow-hidden" style={{ width: scene.l, height: scene.h, transform: `translate(-50%, -50%) scale(${scene.echelle})` }}>
          <Veille onQuitter={quitterVeille} />
        </div>
      )}
      {veilleApercu && (
        <div className="absolute left-1/2 top-1/2 overflow-hidden" style={{ width: scene.l, height: scene.h, transform: `translate(-50%, -50%) scale(${scene.echelle})` }}>
          <Veille mode={veilleApercu} />
        </div>
      )}
      {assistantOuvert && (
        // L'assistant passe au-dessus de tout : écran de veille, mode nuit, lecteur vidéo.
        <div className="fixed inset-0 z-[70]">
          <div className="absolute left-1/2 top-1/2 overflow-hidden" style={{ width: scene.l, height: scene.h, transform: `translate(-50%, -50%) scale(${scene.echelle})` }}>
            <AssistantPleinEcran />
          </div>
        </div>
      )}
      {reveil && (
        <div className="fixed inset-0 z-[75] bg-black">
          <div className="absolute left-1/2 top-1/2 overflow-hidden" style={{ width: scene.l, height: scene.h, transform: `translate(-50%, -50%) scale(${scene.echelle})` }}>
            <ReveilSoleil />
          </div>
        </div>
      )}
      {/* Personne dans la pièce : écran noir (la détection de présence, elle, continue). Un toucher rallume. */}
      {noir && <div className="fixed inset-0 z-[80] bg-black" data-testid="ecran-noir" />}
    </div>
  );
}

/**
 * Lance l'écran de veille après `delai` minutes sans toucher l'écran (pas en mode nuit ni en édition),
 * et règle la luminosité selon l'heure tant qu'il est affiché.
 */
function useVeilleAutomatique() {
  const active = veilleActive.use();
  useEffect(() => {
    let dernier = Date.now();
    const toucher = () => {
      dernier = Date.now();
    };
    addEventListener("pointerdown", toucher, true);
    addEventListener("keydown", toucher, true);
    // La télécommande compte comme une présence : la veille ne se lance pas pendant qu'on s'en sert.
    const off = on("telecommande", toucher);
    const t = setInterval(() => {
      const v = veilleReglages.get();
      const n = navigation.get();
      if (veilleActive.get() || reveilSoleil.get() || lecteurTve.get() || assistant.get().ouvert || v.delai <= 0 || n.nuit || n.modifier) return;
      if (document.visibilityState !== "visible") return;
      if (Date.now() - dernier > v.delai * 60_000) lancerVeille();
    }, 10_000);
    return () => {
      removeEventListener("pointerdown", toucher, true);
      removeEventListener("keydown", toucher, true);
      off();
      clearInterval(t);
    };
  }, []);
  useEffect(() => {
    if (!active) return;
    const appliquer = () => !reveilSoleil.get() && veilleReglages.get().luminositeAuto && bridge.setBrightness(luminositeSelonHeure(new Date()));
    appliquer();
    const t = setInterval(appliquer, 60_000);
    return () => {
      clearInterval(t);
      // Pas d'éclair de lumière dans une chambre sombre : le lever de soleil garde la main.
      if (reveilSoleil.get()) return;
      // Retour à la luminosité choisie (−1 : celle d'Android).
      bridge.setBrightness(luxAuto.get() ?? reglages.get().luminosite);
    };
  }, [active]);
}
