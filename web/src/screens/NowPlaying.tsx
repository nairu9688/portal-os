import { useEffect, useRef, useState } from "react";
import { Library, Minus, Plus, Radio } from "lucide-react";
import { bridge, estSurAppareil, positionActuelle, type MediaState } from "../lib/bridge";
import { scene } from "../lib/etat";
import { oublierDecalage, reglerDecalage, useDecalage, useMedia, useParoles, usePosition } from "../lib/media";
import { ligneCourante } from "../lib/lrc";
import { ouvrir } from "../lib/apps";
import { AIRPLAY, APPLE_MUSIC } from "../data/apps";
import { Commandes, Pochette } from "../widgets/medias";
import { Bouton, BoutonRond, cx, Panneau, Vide } from "../ui/base";
import { minSec } from "../lib/temps";

function Boutons() {
  return (
    <div className="flex gap-3">
      <Bouton icone={<Library size={22} strokeWidth={1.75} />} onClick={() => ouvrir(APPLE_MUSIC)} testId="ma-bibliotheque">
        Ma bibliothèque
      </Bouton>
      <Bouton icone={<Radio size={22} strokeWidth={1.75} />} onClick={() => ouvrir(AIRPLAY)}>
        Récepteur AirPlay
      </Bouton>
    </div>
  );
}

function BarreLecture({ media, position }: { media: MediaState; position: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const part = media.dureeMs ? Math.min(1, position / media.dureeMs) : 0;
  return (
    <div className="flex w-full flex-col gap-2">
      <div
        ref={ref}
        className="flex h-[40px] cursor-pointer items-center"
        onClick={(e) => {
          const r = ref.current!.getBoundingClientRect();
          bridge.mediaCommand("seek", Math.round(((e.clientX - r.left) / r.width) * media.dureeMs));
        }}
      >
        <div className="h-[8px] w-full overflow-hidden rounded-full bg-white/25">
          <div className="h-full rounded-full bg-white" style={{ width: `${part * 100}%` }} />
        </div>
      </div>
      <div className="texte-2 flex justify-between text-[18px] tabular-nums">
        <span>{minSec(position)}</span>
        <span>-{minSec(Math.max(0, media.dureeMs - position))}</span>
      </div>
    </div>
  );
}

function Paroles({ media, position }: { media: MediaState; position: number }) {
  const paroles = useParoles(media);
  const { valeur: decalageParoles, propre } = useDecalage(media);
  const conteneur = useRef<HTMLDivElement>(null);
  const index = paroles.etat === "synchro" ? ligneCourante(paroles.lignes, position, decalageParoles) : -1;
  const [cale, setCale] = useState(false);
  const appui = useRef<{ minuteur: number; long: boolean } | null>(null);

  /** Appui long sur une ligne au moment où elle est chantée : cale tout le morceau sur elle. */
  const debutAppui = (tempsMs: number) => {
    const etat = { long: false, minuteur: 0 };
    etat.minuteur = window.setTimeout(() => {
      etat.long = true;
      reglerDecalage(media, tempsMs - positionActuelle(media));
      setCale(true);
      window.setTimeout(() => setCale(false), 1800);
    }, 450);
    appui.current = etat;
  };
  const finAppui = () => appui.current && window.clearTimeout(appui.current.minuteur);

  useEffect(() => {
    const c = conteneur.current;
    const el = c?.querySelector<HTMLElement>(`[data-ligne="${Math.max(0, index)}"]`);
    if (c && el) c.scrollTo({ top: el.offsetTop - c.clientHeight * 0.32, behavior: "smooth" });
  }, [index]);

  const decalage = (
    <div className="flex items-center gap-2">
      <span className="texte-2 text-[17px]">Décalage</span>
      {propre && (
        <button className="texte-2 cible-etendue mr-1 text-[17px] underline-offset-4 hover:underline" onClick={() => oublierDecalage(media)} data-testid="decalage-general">
          Réglage général
        </button>
      )}
      <BoutonRond label="Retarder les paroles" taille={48} onClick={() => reglerDecalage(media, decalageParoles - 250)}>
        <Minus size={20} />
      </BoutonRond>
      <span className="w-[76px] text-center text-[18px] font-semibold tabular-nums" data-testid="decalage">
        {(decalageParoles / 1000).toLocaleString("fr-FR", { minimumFractionDigits: 2, signDisplay: "exceptZero" } as Intl.NumberFormatOptions)} s
      </span>
      <BoutonRond label="Avancer les paroles" taille={48} onClick={() => reglerDecalage(media, decalageParoles + 250)}>
        <Plus size={20} />
      </BoutonRond>
    </div>
  );

  let contenu;
  if (paroles.etat === "chargement") contenu = <Vide titre="Recherche des paroles…" />;
  else if (paroles.etat === "aucune") contenu = <Vide titre="Pas de paroles pour ce titre" texte="LRCLIB ne connaît pas ce morceau, ou c'est un instrumental." />;
  else if (paroles.etat === "erreur") contenu = <Vide titre="Paroles indisponibles" texte="LRCLIB ne répond pas. Nouvel essai au prochain titre." />;
  else if (paroles.etat === "texte")
    contenu = (
      <div className="defile h-full whitespace-pre-line px-2 text-[28px] font-semibold leading-[40px] opacity-80">
        <p className="texte-2 mb-4 text-[18px] font-medium">Paroles non synchronisées</p>
        {paroles.texte}
      </div>
    );
  else
    contenu = (
      <div ref={conteneur} className="defile relative h-full px-2 pb-[45%] pt-[20%]" data-testid="paroles">
        {paroles.lignes.map((l, i) => (
          <p
            key={i}
            data-ligne={i}
            onPointerDown={() => debutAppui(l.tempsMs)}
            onPointerUp={finAppui}
            onPointerLeave={finAppui}
            onClick={() => {
              if (appui.current?.long) return;
              bridge.mediaCommand("seek", Math.max(0, l.tempsMs - decalageParoles));
            }}
            className={cx(
              "cursor-pointer py-3 text-[36px] font-bold leading-[44px] tracking-[-0.01em] transition-all duration-300",
              i === index ? "opacity-100" : "opacity-35",
              i < index && "blur-[0.5px]",
            )}
          >
            {l.texte || "…"}
          </p>
        ))}
      </div>
    );

  return (
    <Panneau className="relative flex min-h-0 grow flex-col overflow-hidden px-8 pb-4 pt-6">
      <div className="flex flex-none items-center justify-between">
        <span className="texte-2 titre-widget">{cale ? "Paroles calées sur ce morceau" : "Paroles"}</span>
        {paroles.etat === "synchro" && decalage}
      </div>
      <div className="min-h-0 grow" style={{ maskImage: "linear-gradient(transparent, black 12%, black 80%, transparent)", WebkitMaskImage: "linear-gradient(transparent, black 12%, black 80%, transparent)" }}>
        {contenu}
      </div>
    </Panneau>
  );
}

export function NowPlaying() {
  const media = useMedia();
  const position = usePosition(media, 200);
  const info = estSurAppareil ? bridge.deviceInfo() : null;
  const { portrait } = scene.use();

  if (!media)
    return (
      <Panneau className="flex h-full flex-col items-center justify-center gap-6 p-10 text-center">
        <Pochette media={null} taille={200} rayon={32} />
        <h1 className="text-[34px] font-semibold">Rien en lecture</h1>
        <p className="texte-2 max-w-[640px] text-[22px] leading-[30px]">
          Sur l'iPhone, ouvre le Centre de contrôle, touche AirPlay et choisis le Portal. Le titre, la pochette et les paroles apparaîtront ici.
        </p>
        {info && info.accesNotifications === false && (
          <Bouton variante="accent" onClick={() => bridge.openNotificationAccess()}>
            Autoriser la lecture des métadonnées
          </Bouton>
        )}
        <Boutons />
      </Panneau>
    );

  if (portrait)
    return (
      <div className="flex h-full flex-col gap-5" data-testid="now-playing">
        <Panneau className="flex flex-none items-center gap-7 px-7 py-6">
          <Pochette media={media} taille={220} rayon={28} />
          <div className="flex min-w-0 grow flex-col gap-3">
            <div className="flex w-full flex-col items-start">
              <span className="w-full truncate text-[30px] font-bold leading-[36px]">{media.titre}</span>
              <span className="texte-2 w-full truncate text-[22px] leading-[28px]">
                {media.artiste}
                {media.album ? ` · ${media.album}` : ""}
              </span>
            </div>
            <BarreLecture media={media} position={position} />
            <Commandes media={media} grand />
          </div>
        </Panneau>
        <Paroles media={media} position={position} />
        <div className="flex flex-none items-center justify-between">
          <span className="texte-2 text-[18px]">Depuis {media.source}</span>
          <Boutons />
        </div>
      </div>
    );

  return (
    <div className="flex h-full gap-5" data-testid="now-playing">
      <Panneau className="flex w-[500px] flex-none flex-col items-center gap-4 px-8 py-6">
        <Pochette media={media} taille={250} rayon={28} />
        <div className="flex w-full flex-col items-start">
          <span className="w-full truncate text-[30px] font-bold leading-[36px]">{media.titre}</span>
          <span className="texte-2 w-full truncate text-[22px] leading-[28px]">
            {media.artiste}
            {media.album ? ` · ${media.album}` : ""}
          </span>
        </div>
        <BarreLecture media={media} position={position} />
        <Commandes media={media} grand />
      </Panneau>
      <div className="flex min-w-0 grow flex-col gap-5">
        <Paroles media={media} position={position} />
        <div className="flex flex-none items-center justify-between">
          <span className="texte-2 text-[18px]">Depuis {media.source}</span>
          <Boutons />
        </div>
      </div>
    </div>
  );
}
