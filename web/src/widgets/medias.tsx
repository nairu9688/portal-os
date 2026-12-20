import { Music2, Pause, Play, SkipBack, SkipForward, Tv } from "lucide-react";
import type { WidgetProps } from "./types";
import { bridge, type MediaState } from "../lib/bridge";
import { useDecalage, useMedia, useParoles, usePosition } from "../lib/media";
import { ligneCourante } from "../lib/lrc";
import { minSec } from "../lib/temps";
import { ouvrir } from "../lib/apps";
import { sujets, useEdition, useMotDuJour } from "../lib/dailyBrief";
import { WATCH } from "../data/apps";
import { BoutonRond, cx } from "../ui/base";

export function Pochette({ media, taille, rayon = 18 }: { media: MediaState | null; taille: number; rayon?: number }) {
  return media?.pochette ? (
    <img src={media.pochette} alt="" className="flex-none object-cover" style={{ width: taille, height: taille, borderRadius: rayon }} />
  ) : (
    <div
      className="flex flex-none items-center justify-center"
      style={{ width: taille, height: taille, borderRadius: rayon, background: "linear-gradient(135deg, #5B2A86, #1B2A5C 60%, #C2185B)" }}
    >
      <Music2 size={taille * 0.4} strokeWidth={1.25} className="opacity-80" />
    </div>
  );
}

export function Commandes({ media, grand }: { media: MediaState; grand?: boolean }) {
  const t = grand ? 72 : 56;
  return (
    <div className="flex items-center gap-3">
      <BoutonRond label="Précédent" taille={t} onClick={() => bridge.mediaCommand("previous")}>
        <SkipBack size={grand ? 30 : 22} fill="currentColor" />
      </BoutonRond>
      <BoutonRond label={media.enLecture ? "Pause" : "Lecture"} taille={t + 8} plein onClick={() => bridge.mediaCommand(media.enLecture ? "pause" : "play")}>
        {media.enLecture ? <Pause size={grand ? 34 : 26} fill="currentColor" /> : <Play size={grand ? 34 : 26} fill="currentColor" />}
      </BoutonRond>
      <BoutonRond label="Suivant" taille={t} onClick={() => bridge.mediaCommand("next")}>
        <SkipForward size={grand ? 30 : 22} fill="currentColor" />
      </BoutonRond>
    </div>
  );
}

export function Progression({ media, position }: { media: MediaState; position: number }) {
  const part = media.dureeMs ? Math.min(1, position / media.dureeMs) : 0;
  return (
    <div className="flex w-full flex-col gap-1">
      <div className="h-[6px] w-full overflow-hidden rounded-full bg-white/25">
        <div className="h-full rounded-full bg-white" style={{ width: `${part * 100}%` }} />
      </div>
      <div className="texte-2 flex justify-between text-[17px] tabular-nums">
        <span>{minSec(position)}</span>
        <span>-{minSec(media.dureeMs - position)}</span>
      </div>
    </div>
  );
}

function LigneEnCours({ media, position }: { media: MediaState; position: number }) {
  const paroles = useParoles(media);
  const { valeur: decalageParoles } = useDecalage(media);
  if (paroles.etat !== "synchro") return null;
  const i = ligneCourante(paroles.lignes, position, decalageParoles);
  const texte = i >= 0 ? paroles.lignes[i].texte : "";
  return <span className="line-clamp-2 text-[24px] font-bold leading-[30px]">{texte || "…"}</span>;
}

export function Musique({ taille }: WidgetProps) {
  const media = useMedia();
  const position = usePosition(media, 500);
  if (!media)
    return (
      <div className="flex h-full flex-col justify-between">
        <span className="texte-2 titre-widget">Musique</span>
        <Music2 size={56} strokeWidth={1.25} className="opacity-60" />
        <span className="text-[20px] font-medium leading-[26px]">Rien en lecture. Envoie de la musique en AirPlay depuis l'iPhone.</span>
      </div>
    );
  const titre = (
    <div className="flex min-w-0 flex-col">
      <span className="truncate text-[22px] font-semibold leading-[28px]">{media.titre}</span>
      <span className="texte-2 truncate text-[18px] leading-[24px]">
        {media.artiste} · {media.source}
      </span>
    </div>
  );
  if (taille === "petit")
    return (
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="flex items-start justify-between">
          <Pochette media={media} taille={88} />
          <BoutonRond label={media.enLecture ? "Pause" : "Lecture"} taille={64} plein onClick={() => bridge.mediaCommand("toggle")}>
            {media.enLecture ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}
          </BoutonRond>
        </div>
        {titre}
        <div className="flex items-center gap-2">
          <BoutonRond label="Précédent" taille={56} className="!border-0 !bg-transparent !shadow-none" onClick={() => bridge.mediaCommand("previous")}>
            <SkipBack size={22} fill="currentColor" />
          </BoutonRond>
          <div className="h-[5px] grow overflow-hidden rounded-full bg-white/20">
            <div className="h-full bg-white" style={{ width: `${(position / Math.max(1, media.dureeMs)) * 100}%` }} />
          </div>
          <BoutonRond label="Suivant" taille={56} className="!border-0 !bg-transparent !shadow-none" onClick={() => bridge.mediaCommand("next")}>
            <SkipForward size={22} fill="currentColor" />
          </BoutonRond>
        </div>
      </div>
    );
  if (taille === "moyen")
    return (
      <div className="flex h-full gap-6">
        <Pochette media={media} taille={242} rayon={24} />
        <div className="flex min-w-0 grow flex-col justify-between">
          {titre}
          <Progression media={media} position={position} />
          <Commandes media={media} />
        </div>
      </div>
    );
  return (
    <div className="flex h-full flex-col gap-5">
      <div className="flex gap-5">
        <Pochette media={media} taille={200} rayon={24} />
        <div className="flex min-w-0 flex-col justify-end gap-3">
          {titre}
          <span className="texte-2 truncate text-[18px]">{media.album}</span>
        </div>
      </div>
      <div className="flex grow items-center">
        <LigneEnCours media={media} position={position} />
      </div>
      <Progression media={media} position={position} />
      <div className="flex justify-center">
        <Commandes media={media} />
      </div>
    </div>
  );
}

export function TuileTve({ apercu, compacte }: { apercu?: boolean; compacte?: boolean }) {
  return (
    <button
      disabled={apercu}
      onClick={(e) => {
        e.stopPropagation();
        ouvrir(WATCH.find((w) => w.id === "rtve")!);
      }}
      className={cx("appui flex flex-none flex-col justify-between rounded-[24px] bg-[#C8102E] p-5 text-left text-white", compacte ? "h-full w-[250px]" : "h-[170px] w-full")}
    >
      <span className="flex items-center gap-2 text-[18px] font-semibold">
        <Tv size={20} strokeWidth={1.75} /> TVE · en directo
      </span>
      <span className="text-[30px] font-semibold leading-[34px]">Telediario</span>
    </button>
  );
}

export function Espanol({ taille, apercu }: WidgetProps) {
  const p = useMotDuJour();
  const { data } = useEdition("es");
  const articles = data && data.lang === "es" ? sujets(data) : [];
  if (taille === "moyen")
    return (
      <div className="flex h-full gap-5">
        <TuileTve apercu={apercu} compacte />
        <div className="flex min-w-0 flex-col gap-3">
          <span className="texte-2 titre-widget">Español</span>
          {articles[0] && <span className="line-clamp-2 text-[20px] font-semibold leading-[26px]">{articles[0].title}</span>}
          <span className="text-[19px] leading-[25px]">
            Palabra del día : <b>« {p.mot} »</b>
          </span>
          <span className="texte-2 text-[18px]">{p.sens}</span>
        </div>
      </div>
    );
  return (
    <div className="flex h-full flex-col gap-4">
      <TuileTve apercu={apercu} />
      <span className="texte-2 titre-widget">Español</span>
      {articles.slice(0, 2).map((a, i) => (
        <span key={i} className="line-clamp-2 text-[21px] font-semibold leading-[27px]">
          {a.title}
        </span>
      ))}
      <div className="creux mt-auto flex flex-col gap-1 rounded-[20px] p-4">
        <span className="text-[20px]">
          Palabra del día : <b>« {p.mot} »</b> · {p.sens}
        </span>
        <span className="texte-2 text-[18px] italic">{p.exemple}</span>
      </div>
    </div>
  );
}
