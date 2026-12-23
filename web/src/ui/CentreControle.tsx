import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeftRight, Bluetooth, Camera, CameraOff, Eye, EyeOff, BluetoothOff, Lock, Moon, RotateCw, Settings2, SlidersHorizontal, Sun, Volume1, Volume2, VolumeX, Wifi, WifiOff, X } from "lucide-react";
import { bridge, on, type Controles } from "../lib/bridge";
import { activerNuit, aller, reglages, scene } from "../lib/etat";
import { useMedia } from "../lib/media";
import { camera } from "../lib/camera";
import { memoire } from "../lib/store";
import { veilleReglages } from "../lib/veille";
import { Commandes, Pochette } from "../widgets/medias";
import { BoutonRond, cx } from "./base";

/** Centre de contrôle de Portal OS : remplace celui de Meta (désactivé, il plantait avec Apple Music). */
export const centreOuvert = memoire(false);

function useControles() {
  const [c, setC] = useState<Controles | null>(() => bridge.controles());
  useEffect(() => on("controles", (e) => setC(typeof e === "string" ? JSON.parse(e) : (e as Controles))), []);
  return [c, setC] as const;
}

/** Le rond à côté de la barre du bas. */
export function BoutonCentre() {
  const ouvert = centreOuvert.use();
  const { portrait } = scene.use();
  return (
    <BoutonRond label="Centre de contrôle" taille={portrait ? 56 : 64} className={cx("capsule", ouvert && "!bg-white !text-encre")} onClick={() => centreOuvert.set(!ouvert)}>
      <SlidersHorizontal size={26} strokeWidth={1.75} />
    </BoutonRond>
  );
}

function Tuile({ actif, icone, titre, detail, onClick, testId }: { actif?: boolean; icone: ReactNode; titre: string; detail?: string; onClick: () => void; testId?: string }) {
  return (
    <button
      onClick={onClick}
      data-testid={testId}
      aria-pressed={actif}
      className={cx("appui flex min-h-[76px] min-w-0 items-center gap-3 rounded-[26px] px-4 py-3 text-left", actif ? "bg-white text-encre" : "creux")}
    >
      <span className={cx("flex h-[44px] w-[44px] flex-none items-center justify-center rounded-full", actif ? "bg-marine text-white" : "bg-white/15")}>{icone}</span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[19px] font-semibold leading-[24px]">{titre}</span>
        {detail && <span className={cx("truncate text-[17px] leading-[22px]", actif ? "text-encre/70" : "texte-2")}>{detail}</span>}
      </span>
    </button>
  );
}

/** Curseur épais façon iOS : tout le rail est une cible tactile. */
function Curseur({ valeur, onChange, icone, label, testId }: { valeur: number; onChange: (v: number) => void; icone: ReactNode; label: string; testId?: string }) {
  const rail = useRef<HTMLDivElement>(null);
  const lire = (x: number) => {
    const r = rail.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (x - r.left) / r.width));
  };
  return (
    <div
      ref={rail}
      role="slider"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(valeur * 100)}
      data-testid={testId}
      className="creux relative h-[64px] cursor-pointer touch-none select-none overflow-hidden rounded-[22px]"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        onChange(lire(e.clientX));
      }}
      onPointerMove={(e) => e.buttons && onChange(lire(e.clientX))}
    >
      <div className="absolute inset-y-0 left-0 bg-white/85" style={{ width: `${Math.max(valeur * 100, 0)}%` }} />
      <span className="absolute left-5 top-1/2 -translate-y-1/2 text-encre mix-blend-normal" style={{ color: valeur > 0.08 ? "#1B2230" : "white" }}>
        {icone}
      </span>
      <span className="absolute right-5 top-1/2 -translate-y-1/2 text-[18px] font-semibold tabular-nums" style={{ color: valeur > 0.92 ? "#1B2230" : "white" }}>
        {Math.round(valeur * 100)} %
      </span>
    </div>
  );
}

function IconeVolume({ v }: { v: number }) {
  if (v <= 0) return <VolumeX size={26} />;
  return v < 0.5 ? <Volume1 size={26} /> : <Volume2 size={26} />;
}

export function CentreControle() {
  const ouvert = centreOuvert.use();
  const [c, setC] = useControles();
  const r = reglages.use();
  const media = useMedia();
  const veille = veilleReglages.use();
  const cam = camera.use();

  // Relit l'état à chaque ouverture (Wi-Fi, luminosité changés ailleurs).
  useEffect(() => {
    if (ouvert) setC(bridge.controles());
  }, [ouvert, setC]);

  if (!ouvert) return null;
  const volume = c ? c.volume / Math.max(1, c.volumeMax) : 0;
  const luminosite = c?.luminosite ?? 0.5;
  const fermer = () => centreOuvert.set(false);

  return (
    <div className="absolute inset-0 z-40 flex items-end justify-center pb-[104px]" data-testid="centre-controle">
      <button aria-label="Fermer le centre de contrôle" className="absolute inset-0 bg-black/35" onClick={fermer} />
      <div className="panneau apparition relative flex w-[760px] max-w-[calc(100%-64px)] flex-col gap-4 p-6">
        <div className="flex items-center justify-between">
          <span className="titre-widget">Centre de contrôle</span>
          <BoutonRond label="Fermer" taille={56} onClick={fermer}>
            <X size={24} />
          </BoutonRond>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <Tuile
            testId="tuile-wifi"
            actif={!!c?.wifiConnecte}
            icone={c?.wifiActif ? <Wifi size={22} /> : <WifiOff size={22} />}
            titre="Wi-Fi"
            detail={!c ? "—" : c.wifiConnecte ? (c.internet ? "Connecté" : "Sans internet") : c.wifiActif ? "Non connecté" : "Désactivé"}
            onClick={() => bridge.ouvrirWifi()}
          />
          <Tuile
            testId="tuile-bluetooth"
            actif={!!c?.bluetoothActif}
            icone={c?.bluetoothActif ? <Bluetooth size={22} /> : <BluetoothOff size={22} />}
            titre="Bluetooth"
            detail={c?.bluetoothActif ? "Activé" : "Désactivé"}
            onClick={() => {
              if (!c?.bluetoothDisponible) return void bridge.ouvrirBluetooth();
              bridge.setBluetooth(!c.bluetoothActif);
              setC({ ...c, bluetoothActif: !c.bluetoothActif });
            }}
          />
          <Tuile
            testId="tuile-rotation"
            actif={r.orientation === "verrouille"}
            icone={r.orientation === "verrouille" ? <Lock size={22} /> : <RotateCw size={22} />}
            titre="Rotation"
            detail={r.orientation === "verrouille" ? "Verrouillée" : "Automatique"}
            onClick={() => {
              const orientation = r.orientation === "verrouille" ? "auto" : "verrouille";
              reglages.set((x) => ({ ...x, orientation }));
              bridge.setOrientation(orientation);
            }}
          />
          <Tuile
            testId="tuile-invites"
            actif={veille.photosMasquees}
            icone={veille.photosMasquees ? <EyeOff size={22} /> : <Eye size={22} />}
            titre="Photos"
            detail={veille.photosMasquees ? "Masquées" : "Visibles"}
            onClick={() => veilleReglages.set((v) => ({ ...v, photosMasquees: !v.photosMasquees }))}
          />
          <Tuile
            testId="tuile-camera"
            actif={cam.autorisee}
            icone={cam.autorisee ? <Camera size={22} /> : <CameraOff size={22} />}
            titre="Caméra"
            detail={!cam.autorisee ? "Tout est coupé" : cam.usage === "surveillance" ? "Surveillance" : cam.usage === "gemini" ? "Gemini te voit" : "Au repos"}
            onClick={() => bridge.cameraAutoriser(!cam.autorisee)}
          />
          <Tuile
            testId="tuile-nuit"
            icone={<Moon size={22} />}
            titre="Mode nuit"
            detail="Horloge seule"
            onClick={() => {
              fermer();
              activerNuit(true);
            }}
          />
        </div>

        <Curseur
          label="Luminosité"
          testId="curseur-luminosite"
          valeur={luminosite}
          icone={<Sun size={26} />}
          onChange={(v) => {
            bridge.setLuminositeSysteme(Math.max(0.02, v));
            if (c) setC({ ...c, luminosite: v });
          }}
        />
        <Curseur
          label="Volume"
          testId="curseur-volume"
          valeur={volume}
          icone={<IconeVolume v={volume} />}
          onChange={(v) => {
            if (!c) return;
            const niveau = Math.round(v * c.volumeMax);
            bridge.setVolume(niveau);
            setC({ ...c, volume: niveau });
          }}
        />
        {c && !c.peutEcrireReglages && <span className="texte-3 text-[17px]">La luminosité ne s'applique qu'à Portal OS : autorisation à donner par ADB.</span>}

        {media && (
          <div className="creux flex items-center gap-4 rounded-[26px] p-3">
            <button
              className="flex min-w-0 grow items-center gap-4 text-left"
              onClick={() => {
                fermer();
                aller("musique");
              }}
            >
              <Pochette media={media} taille={64} rayon={16} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[20px] font-semibold">{media.titre}</span>
                <span className="texte-2 truncate text-[17px]">{media.artiste}</span>
              </span>
            </button>
            <Commandes media={media} />
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button className="capsule appui flex h-[56px] items-center gap-2 px-5 text-[18px] font-semibold" onClick={() => bridge.ouvrirInterfacePortal()}>
            <ArrowLeftRight size={20} /> Interface Portal
          </button>
          <button className="capsule appui flex h-[56px] items-center gap-2 px-5 text-[18px] font-semibold" onClick={() => bridge.openSystemSettings()}>
            <Settings2 size={20} /> Paramètres Android
          </button>
          <button
            className="capsule appui flex h-[56px] items-center gap-2 px-5 text-[18px] font-semibold"
            onClick={() => {
              fermer();
              aller("reglages");
            }}
          >
            Réglages Portal OS
          </button>
        </div>
      </div>
    </div>
  );
}

/** Petite capsule qui montre le volume quand on appuie sur les boutons physiques. */
export function IndicateurVolume() {
  const [v, setV] = useState<number | null>(null);
  const minuteur = useRef<number>();
  useEffect(
    () =>
      on("controles", (e) => {
        const c = (typeof e === "string" ? JSON.parse(e) : e) as Controles;
        if (c.cause !== "volume" || centreOuvert.get()) return;
        setV(c.volume / Math.max(1, c.volumeMax));
        window.clearTimeout(minuteur.current);
        minuteur.current = window.setTimeout(() => setV(null), 1800);
      }),
    [],
  );
  if (v === null) return null;
  return (
    <div className="capsule apparition absolute left-1/2 top-6 z-50 flex h-[64px] w-[360px] -translate-x-1/2 items-center gap-4 px-5" data-testid="indicateur-volume">
      <IconeVolume v={v} />
      <div className="h-[10px] grow overflow-hidden rounded-full bg-white/25">
        <div className="h-full bg-white" style={{ width: `${v * 100}%` }} />
      </div>
      <span className="w-[56px] text-right text-[18px] font-semibold tabular-nums">{Math.round(v * 100)} %</span>
    </div>
  );
}
