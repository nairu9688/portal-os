import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CalendarDays, ChevronRight, Droplets, Images, Maximize2, Music2, Pause, Play, Shuffle, SkipBack, SkipForward, Thermometer, Wind } from "lucide-react";
import { bridge, type MediaState } from "../lib/bridge";
import { reglages, scene } from "../lib/etat";
import { useMaintenant } from "../lib/horloge";
import { styleValide } from "../lib/horloges";
import { useDecalage, useMedia, useParoles, usePosition } from "../lib/media";
import { ligneCourante } from "../lib/lrc";
import { familleMeteo, libelleMeteo, useMeteo } from "../lib/meteo";
import { useAgenda } from "../lib/sources";
import { dateLongue, heure2, minSec } from "../lib/temps";
import { dansPlage, decalages, estPortrait, forcageVeille, photoSuivante, STYLES_ALTERNES, styleSuivant, useDiaporama, usePhotosVeille, veilleReglages, type ModeVeille, type PhotoVeille } from "../lib/veille";
import { Cadran } from "../ui/Cadran";
import { cx } from "../ui/base";
import { IconeMeteo } from "../widgets/infos";
import { Pochette } from "../widgets/medias";
import { PostIt, usePostIts } from "../widgets/postits";

const ombre: CSSProperties = { textShadow: "0 2px 12px rgba(0,0,0,0.45)" };

/** Mode réellement affiché : la nuit, le mode invités et la musique peuvent prendre la main. */
export function useModeVeille(force?: ModeVeille): ModeVeille {
  const v = veilleReglages.use();
  const media = useMedia();
  const forcage = forcageVeille.use();
  const maintenant = useMaintenant();
  if (force) return force;
  if (v.nuitAuto && dansPlage(maintenant, v.nuitDebut, v.nuitFin)) return "nuit";
  if (v.photosMasquees) return "sans-photo";
  if (forcage && media?.enLecture) return forcage;
  if (v.musiqueAuto && media?.enLecture && v.mode !== "alterner" && v.mode !== "galerie") return "musique";
  return v.mode;
}

function rendu(mode: ModeVeille, opts: { sansMusique?: boolean } = {}): ReactNode {
  switch (mode) {
    case "alterner":
      return <Alterner />;
    case "sans-photo":
      return <SansPhoto />;
    case "galerie":
      return <Galerie sansMusique={opts.sansMusique} />;
    case "cadre":
      return <Cadre />;
    case "diptyque":
      return <Diptyque />;
    case "mosaique":
      return <Mosaique />;
    case "kenburns":
      return <Travelling />;
    case "horloge":
      return <GrandeHorloge />;
    case "polaroid":
      return <Polaroids />;
    case "magazine":
      return <Magazine />;
    case "magazine-sombre":
      return <Magazine sombre />;
    case "pellicule":
      return <Pellicule />;
    case "hublot":
      return <Hublot />;
    case "tableau":
      return <Tableau />;
    case "musique":
      return <Musique />;
    case "nuit":
      return <Nuit />;
  }
}

/** Styles où glisser change de photo et où la flèche « style suivant » a du sens. */
const AVEC_GESTES: ModeVeille[] = [...STYLES_ALTERNES, "alterner", "sans-photo"];

export function Veille({ mode: force, onQuitter }: { mode?: ModeVeille; onQuitter?: () => void }) {
  const choisi = useModeVeille(force);
  const forcage = forcageVeille.use();
  const media = useMedia();
  const d = decalages.use();
  const depart = useRef<{ x: number; y: number } | null>(null);
  const aGlisse = useRef(false);
  // Style fixe + flèche : on passe aux styles suivants de la liste.
  const k = STYLES_ALTERNES.indexOf(choisi);
  const mode = d.style && k >= 0 ? STYLES_ALTERNES[(k + d.style) % STYLES_ALTERNES.length] : choisi;
  const gestes = AVEC_GESTES.includes(mode);
  return (
    <div
      className="absolute inset-0 z-[60] touch-none overflow-hidden bg-black text-white"
      data-testid="veille"
      data-mode={mode}
      onPointerDown={(e) => {
        depart.current = { x: e.clientX, y: e.clientY };
        aGlisse.current = false;
      }}
      onPointerUp={(e) => {
        const p = depart.current;
        depart.current = null;
        if (!p || !gestes) return;
        const dx = e.clientX - p.x;
        const dy = e.clientY - p.y;
        // Glisser vers la gauche : photo suivante ; vers la droite : précédente.
        if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          aGlisse.current = true;
          photoSuivante(dx < 0 ? 1 : -1);
        }
      }}
      onClick={() => {
        if (aGlisse.current) {
          aGlisse.current = false;
          return;
        }
        onQuitter?.();
      }}
    >
      {rendu(mode)}
      {gestes && (
        <button
          aria-label="Style suivant"
          data-testid="style-suivant"
          className="absolute bottom-5 right-5 z-10 flex h-[56px] w-[56px] items-center justify-center rounded-full bg-black/40 text-white/90 backdrop-blur-xl"
          onClick={(e) => {
            e.stopPropagation();
            styleSuivant();
          }}
        >
          <ChevronRight size={28} strokeWidth={1.75} />
        </button>
      )}
      {forcage && media?.enLecture && !force && (
        <BoutonsVeille>
          <BoutonVeille label="Revenir à l'alternance des styles" onClick={() => forcageVeille.set(null)}>
            <Shuffle size={24} />
          </BoutonVeille>
        </BoutonsVeille>
      )}
    </div>
  );
}

/** Petits boutons ronds en haut au centre de la veille (ne la referment pas). */
function BoutonsVeille({ children }: { children: ReactNode }) {
  return (
    <div className="absolute left-1/2 top-6 z-10 flex -translate-x-1/2 gap-3" onClick={(e) => e.stopPropagation()}>
      {children}
    </div>
  );
}

function BoutonVeille({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button aria-label={label} onClick={onClick} className="flex h-[56px] w-[56px] items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-xl" data-testid={label}>
      {children}
    </button>
  );
}

/** « Tout alterner » : un style avec photos toutes les `dureeStyle` secondes. */
function Alterner() {
  const { dureeStyle, styles } = veilleReglages.use();
  const choisis = STYLES_ALTERNES.filter((s) => styles.includes(s));
  const liste = choisis.length ? choisis : STYLES_ALTERNES;
  const i = useDiaporama(liste.length, dureeStyle, undefined, "style");
  const media = useMedia();
  const mode = liste[i];
  return (
    <>
      <div key={mode} className="fondu-fond absolute inset-0">
        {rendu(mode, { sansMusique: true })}
      </div>
      {media?.enLecture && (
        <BoutonsVeille>
          <BoutonVeille label="Afficher la musique avec les photos" onClick={() => forcageVeille.set("galerie")}>
            <Music2 size={24} />
          </BoutonVeille>
          <BoutonVeille label="Musique en plein écran" onClick={() => forcageVeille.set("musique")}>
            <Maximize2 size={22} />
          </BoutonVeille>
        </BoutonsVeille>
      )}
    </>
  );
}

/** Mode invités : Magazine et Tableau de bord sans aucune photo, en alternance. */
function SansPhoto() {
  const { dureeStyle } = veilleReglages.use();
  const i = useDiaporama(3, dureeStyle, undefined, "style");
  return (
    <div key={i} className="fondu-fond absolute inset-0">
      {i === 0 ? <Magazine sansPhoto /> : i === 1 ? <Tableau sansPhoto /> : <Magazine sansPhoto sombre />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Briques communes                                                    */
/* ------------------------------------------------------------------ */

function useStyleHorloge() {
  return styleValide(reglages.use().horloge.style);
}

/** Photo qui remplit sa boîte. Si son orientation ne colle pas, elle est posée entière sur une copie floue d'elle-même. */
function Photo({ photo, forcerCouverture, className, style }: { photo?: PhotoVeille; forcerCouverture?: boolean; className?: string; style?: CSSProperties }) {
  const { portrait: ecranPortrait } = scene.use();
  if (!photo) return <div className={cx("absolute inset-0 bg-gradient-to-br from-[#1B2A5C] to-[#0B1024]", className)} />;
  const decalee = !forcerCouverture && estPortrait(photo) !== ecranPortrait;
  return (
    <div key={photo.id} className={cx("fondu-fond absolute inset-0 overflow-hidden", className)} style={style}>
      {decalee && <img src={photo.url} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-[40px]" />}
      <img src={photo.url} alt="" className={cx("absolute inset-0 h-full w-full", decalee ? "object-contain drop-shadow-2xl" : "object-cover")} />
    </div>
  );
}

function Degrade({ haut = true, bas = true }: { haut?: boolean; bas?: boolean }) {
  return (
    <>
      {haut && <div className="absolute inset-x-0 top-0 h-[260px] bg-gradient-to-b from-black/55 to-transparent" />}
      {bas && <div className="absolute inset-x-0 bottom-0 h-[220px] bg-gradient-to-t from-black/55 to-transparent" />}
    </>
  );
}

function MeteoDetaillee({ align = "droite" }: { align?: "droite" | "gauche" }) {
  const m = useMeteo().data;
  if (!m) return null;
  const ligne = (icone: ReactNode, texte: string) => (
    <span className="flex items-center gap-2 text-[18px] font-medium opacity-90">
      {align === "gauche" && icone}
      {texte}
      {align === "droite" && icone}
    </span>
  );
  return (
    <div className={cx("flex flex-col gap-1", align === "droite" ? "items-end text-right" : "items-start")} style={ombre}>
      <span className="flex items-center gap-3 text-[64px] font-light leading-[68px]">
        {align === "gauche" && <IconeMeteo famille={familleMeteo(m.code)} taille={44} />}
        {m.temperature}°
        {align === "droite" && <IconeMeteo famille={familleMeteo(m.code)} taille={44} />}
      </span>
      <span className="text-[20px] font-semibold">{libelleMeteo(m.code)}</span>
      {ligne(<Thermometer size={18} />, `Ressenti ${m.ressenti}°`)}
      {ligne(<Droplets size={18} />, `${m.humidite} %`)}
      {ligne(<Wind size={18} />, `${m.vent} km/h`)}
    </div>
  );
}

function Legende({ photo }: { photo?: PhotoVeille }) {
  if (!photo) return null;
  return (
    <div className="flex flex-col gap-1" style={ombre}>
      <span className="flex items-center gap-2 text-[20px] font-semibold">
        <Images size={20} /> {photo.album ?? "Mes photos"}
      </span>
      {photo.date && (
        <span className="flex items-center gap-2 text-[18px] font-medium opacity-90">
          <CalendarDays size={18} /> {dateLongue(new Date(photo.date))}
        </span>
      )}
    </div>
  );
}

function ProchainRdv({ className }: { className?: string }) {
  const { data } = useAgenda();
  const maintenant = useMaintenant();
  const p = data?.evenements.find((e) => e.fin > maintenant);
  if (!p) return null;
  return (
    <span className={cx("text-[20px] font-medium opacity-90", className)}>
      {heure2(p.debut)} · {p.titre}
    </span>
  );
}

/** Version portrait : une barre de lecture en bas de l'écran. */
function BarreMusique({ media }: { media: MediaState }) {
  const position = usePosition(media, 500);
  return (
    <div className="flex flex-none flex-col gap-3 bg-black/60 px-8 py-6 backdrop-blur-2xl" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-5">
        <div className="flex-none overflow-hidden rounded-[18px]">
          <Pochette media={media} taille={104} rayon={18} />
        </div>
        <div className="flex min-w-0 grow flex-col">
          <span className="texte-2 text-[17px] font-semibold uppercase tracking-[0.08em]">{media.source}</span>
          <span className="truncate text-[26px] font-bold leading-[32px]">{media.titre}</span>
          <span className="texte-2 truncate text-[19px]">{media.artiste}</span>
        </div>
        <button aria-label={media.enLecture ? "Pause" : "Lecture"} className="flex h-[64px] w-[64px] flex-none items-center justify-center rounded-full bg-white text-encre" onClick={() => bridge.mediaCommand("toggle")}>
          {media.enLecture ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}
        </button>
      </div>
      <div className="h-[6px] overflow-hidden rounded-full bg-white/20">
        <div className="h-full bg-white" style={{ width: `${(position / Math.max(1, media.dureeMs)) * 100}%` }} />
      </div>
    </div>
  );
}

/** Post-it de Planning Plus sur la veille (réglage « Post-it sur la veille »). */
function PostItsVeille({ max = 3, nuit, className }: { max?: number; nuit?: boolean; className?: string }) {
  const { postIts } = veilleReglages.use();
  const notes = usePostIts();
  if (!postIts || !notes.length) return null;
  return (
    <div className={cx("flex flex-col gap-3", className)} style={nuit ? { opacity: 0.4, filter: "saturate(0.5)" } : undefined} data-testid="postits-veille">
      {notes.slice(0, max).map((n, k) => (
        <PostIt key={n.id} note={n} k={k} compact />
      ))}
    </div>
  );
}

/** Lecture en cours avec la file d'attente, façon panneau latéral. */
function PanneauMusique({ media, className }: { media: MediaState; className?: string }) {
  const position = usePosition(media, 500);
  const file = media.file ?? [];
  const i = Math.max(0, file.findIndex((x) => x.enCours));
  const suivants = file.slice(i + 1, i + 4);
  return (
    <div className={cx("flex flex-col gap-4 bg-black/55 p-7 backdrop-blur-2xl", className)} onClick={(e) => e.stopPropagation()}>
      <span className="texte-2 text-[17px] font-semibold uppercase tracking-[0.08em]">{media.source}</span>
      <div className="self-center overflow-hidden rounded-[22px] shadow-2xl">
        <Pochette media={media} taille={200} rayon={22} />
      </div>
      <div className="flex flex-col items-center text-center">
        <span className="line-clamp-2 text-[28px] font-bold leading-[34px]">{media.titre}</span>
        <span className="texte-2 line-clamp-1 text-[19px]">{media.artiste}</span>
      </div>
      {suivants.length > 0 && (
        <div className="flex min-h-0 flex-col gap-2">
          <span className="texte-2 border-b border-white/15 pb-1 text-[17px] font-semibold uppercase tracking-[0.06em]">À suivre</span>
          {suivants.map((s, k) => (
            <div key={k} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[18px] font-semibold leading-[22px]">{s.titre}</span>
                <span className="texte-2 truncate text-[17px] leading-[20px]">{s.artiste}</span>
              </span>
              {s.dureeMs && <span className="texte-3 text-[17px] tabular-nums">{minSec(s.dureeMs)}</span>}
            </div>
          ))}
        </div>
      )}
      <div className="mt-auto flex flex-col gap-1">
        <div className="h-[6px] overflow-hidden rounded-full bg-white/20">
          <div className="h-full bg-white" style={{ width: `${(position / Math.max(1, media.dureeMs)) * 100}%` }} />
        </div>
        <div className="texte-2 flex justify-between text-[17px] tabular-nums">
          <span>{minSec(position)}</span>
          <span>{minSec(media.dureeMs)}</span>
        </div>
      </div>
      <div className="flex items-center justify-center gap-6">
        <button aria-label="Précédent" className="cible flex items-center justify-center" onClick={() => bridge.mediaCommand("previous")}>
          <SkipBack size={28} fill="currentColor" />
        </button>
        <button aria-label={media.enLecture ? "Pause" : "Lecture"} className="flex h-[64px] w-[64px] items-center justify-center rounded-full bg-white text-encre" onClick={() => bridge.mediaCommand("toggle")}>
          {media.enLecture ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}
        </button>
        <button aria-label="Suivant" className="cible flex items-center justify-center" onClick={() => bridge.mediaCommand("next")}>
          <SkipForward size={28} fill="currentColor" />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Les modes                                                           */
/* ------------------------------------------------------------------ */

/** Inspiré de Kiosk Satellite : photo plein cadre, heure en haut à gauche, météo à droite, légende en bas. */
function Galerie({ sansMusique }: { sansMusique?: boolean }) {
  const photos = usePhotosVeille();
  const { duree } = veilleReglages.use();
  const i = useDiaporama(photos.length, duree, undefined, "photo");
  const maintenant = useMaintenant();
  const style = useStyleHorloge();
  const media = useMedia();
  const { portrait } = scene.use();
  const avecMusique = !sansMusique && !!media?.enLecture;
  return (
    <div className={cx("absolute inset-0 flex", portrait && "flex-col")}>
      <div className="relative min-h-0 min-w-0 grow">
        <Photo photo={photos[i]} />
        <Degrade />
        <div className="absolute left-10 top-8" style={ombre}>
          <Cadran date={maintenant} style={style} taille={style === "flip" ? 72 : 104} />
          <div className="mt-2 text-[22px] font-semibold">{dateLongue(maintenant)}</div>
        </div>
        <div className="absolute right-10 top-8 flex flex-col items-end gap-6">
          <MeteoDetaillee />
          {!avecMusique && <PostItsVeille max={2} className="w-[240px]" />}
        </div>
        <div className="absolute bottom-8 left-10">
          <Legende photo={photos[i]} />
        </div>
      </div>
      {avecMusique && (portrait ? <BarreMusique media={media!} /> : <PanneauMusique media={media!} className="w-[400px] flex-none" />)}
    </div>
  );
}

/** Photo entière sur fond flou, colonne d'infos à côté. */
function Cadre() {
  const photos = usePhotosVeille();
  const { duree } = veilleReglages.use();
  const i = useDiaporama(photos.length, duree, undefined, "photo");
  const p = photos[i];
  const maintenant = useMaintenant();
  const style = useStyleHorloge();
  const { portrait } = scene.use();
  return (
    <div className="absolute inset-0">
      {p && <img key={p.id + "-flou"} src={p.url} alt="" className="fondu-fond absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-[60px]" />}
      <div className="absolute inset-0 bg-black/30" />
      <div className={cx("absolute inset-0 flex gap-12 p-12", portrait ? "flex-col" : "items-center")}>
        <div className="relative flex min-h-0 min-w-0 grow items-center justify-center self-stretch">
          {p && <img key={p.id} src={p.url} alt="" className="fondu-fond max-h-full max-w-full rounded-[28px] object-contain shadow-[0_30px_80px_rgba(0,0,0,0.55)]" />}
        </div>
        <div className={cx("flex flex-none flex-col gap-3", portrait ? "items-start" : "w-[330px]")} style={ombre}>
          <Cadran date={maintenant} style={style} taille={style === "flip" ? 64 : 96} />
          <span className="text-[24px] font-semibold">{dateLongue(maintenant)}</span>
          <ProchainRdv />
          <div className="mt-4">
            <MeteoDetaillee align="gauche" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Deux photos en portrait côte à côte (en paysage), capsule d'infos en bas. */
function Diptyque() {
  const photos = usePhotosVeille();
  const { duree } = veilleReglages.use();
  const verticales = photos.filter(estPortrait);
  const liste = verticales.length >= 2 ? verticales : photos;
  const i = useDiaporama(Math.ceil(liste.length / 2), duree, undefined, "photo") * 2;
  const maintenant = useMaintenant();
  const style = useStyleHorloge();
  const m = useMeteo().data;
  const { portrait } = scene.use();
  const a = liste[i % Math.max(1, liste.length)];
  const b = liste[(i + 1) % Math.max(1, liste.length)];
  return (
    <div className="absolute inset-0 bg-[#0d0f14]">
      <div className={cx("absolute inset-0 flex gap-3 p-3", portrait && "flex-col")}>
        {[a, b].map((p, k) => (
          <div key={k} className="relative min-h-0 min-w-0 flex-1 overflow-hidden rounded-[26px]">
            <Photo photo={p} forcerCouverture />
          </div>
        ))}
      </div>
      <div className="capsule absolute bottom-8 left-1/2 flex -translate-x-1/2 items-center gap-6 px-8 py-4" style={{ background: "rgba(10,12,18,0.55)" }}>
        <Cadran date={maintenant} style={style} taille={style === "flip" ? 40 : 56} />
        <span className="flex flex-col">
          <span className="text-[20px] font-semibold">{dateLongue(maintenant)}</span>
          {m && (
            <span className="texte-2 text-[18px]">
              {m.temperature}° · {libelleMeteo(m.code)}
            </span>
          )}
        </span>
      </div>
    </div>
  );
}

/** Grille de photos qui changent une à une, avec une tuile horloge. */
function Mosaique() {
  const photos = usePhotosVeille();
  const { duree } = veilleReglages.use();
  const tour = useDiaporama(10_000, Math.max(6, duree / 2), undefined, "photo");
  const maintenant = useMaintenant();
  const style = useStyleHorloge();
  const m = useMeteo().data;
  const { portrait } = scene.use();
  // Chaque case avance à son tour : une seule photo change à chaque fois.
  const cases = 4;
  const photo = (c: number) => photos.length ? photos[(c + cases * Math.floor((tour + cases - 1 - c) / cases)) % photos.length] : undefined;
  const tuile = (
    <div className="flex h-full flex-col justify-between rounded-[26px] bg-white/10 p-7 backdrop-blur-xl">
      <Cadran date={maintenant} style={style} taille={style === "flip" ? 48 : 76} />
      <div className="flex flex-col gap-1">
        <span className="whitespace-nowrap text-[20px] font-semibold">{dateLongue(maintenant)}</span>
        {m && (
          <span className="texte-2 flex items-center gap-2 text-[19px]">
            <IconeMeteo famille={familleMeteo(m.code)} taille={22} /> {m.temperature}° · {libelleMeteo(m.code)}
          </span>
        )}
      </div>
    </div>
  );
  const boite = (c: number, cls: string) => (
    <div className={cx("relative overflow-hidden rounded-[26px]", cls)}>
      <Photo photo={photo(c)} forcerCouverture />
    </div>
  );
  return (
    <div className={cx("absolute inset-0 grid gap-3 bg-[#0d0f14] p-3", portrait ? "grid-cols-2 grid-rows-4" : "grid-cols-4 grid-rows-2")}>
      {boite(0, portrait ? "col-span-2 row-span-2" : "col-span-2 row-span-2")}
      {boite(1, "")}
      {boite(2, "")}
      <div className={portrait ? "" : ""}>{tuile}</div>
      {boite(3, "")}
    </div>
  );
}

/** Photo plein cadre qui avance lentement (effet Ken Burns), heure discrète en bas à droite. */
function Travelling() {
  const photos = usePhotosVeille();
  const { duree } = veilleReglages.use();
  const i = useDiaporama(photos.length, duree, undefined, "photo");
  const maintenant = useMaintenant();
  const style = useStyleHorloge();
  const sens = ["travelling-a", "travelling-b", "travelling-c"][i % 3];
  return (
    <div className="absolute inset-0">
      <Photo photo={photos[i]} forcerCouverture className={sens} style={{ animationDuration: `${duree + 2}s, 1.2s` }} />
      <Degrade haut={false} />
      <div className="absolute bottom-24 right-10 flex flex-col items-end" style={ombre}>
        <Cadran date={maintenant} style={style} taille={style === "flip" ? 48 : 72} />
        <span className="text-[20px] font-semibold">{dateLongue(maintenant)}</span>
      </div>
    </div>
  );
}

/** L'heure en très grand, sur la photo très assombrie. */
function GrandeHorloge() {
  const photos = usePhotosVeille();
  const { duree } = veilleReglages.use();
  const i = useDiaporama(photos.length, duree * 2, undefined, "photo");
  const maintenant = useMaintenant();
  const style = useStyleHorloge();
  const m = useMeteo().data;
  const { portrait } = scene.use();
  return (
    <div className="absolute inset-0">
      <Photo photo={photos[i]} forcerCouverture className="opacity-45 blur-[2px]" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/10 to-black/60" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-6" style={ombre}>
        <Cadran date={maintenant} style={style} taille={style === "flip" ? (portrait ? 120 : 150) : portrait ? 190 : 250} />
        <div className="flex items-center gap-6 text-[26px] font-semibold">
          <span>{dateLongue(maintenant)}</span>
          {m && (
            <span className="flex items-center gap-2 opacity-90">
              <IconeMeteo famille={familleMeteo(m.code)} taille={28} /> {m.temperature}°
            </span>
          )}
        </div>
        <ProchainRdv className="text-[22px]" />
        <PostItsVeille max={3} className="mt-2 w-[760px] !flex-row [&>*]:flex-1" />
      </div>
    </div>
  );
}

/** Tirages façon Polaroïd posés en vrac ; un nouveau arrive par-dessus à chaque tour. */
function Polaroids() {
  const photos = usePhotosVeille();
  const { duree } = veilleReglages.use();
  const tour = useDiaporama(100_000, Math.max(6, duree / 2), undefined, "photo");
  const maintenant = useMaintenant();
  const style = useStyleHorloge();
  const { portrait } = scene.use();
  const n = photos.length;
  // Les 5 derniers tirages restent sur la table ; positions et angles stables pour chaque tirage.
  const tirages = Array.from({ length: Math.min(5, n) }, (_, k) => tour - (Math.min(5, n) - 1 - k));
  const pos = (t: number) => {
    const g = (x: number) => ((Math.sin(t * 12.9898 + x * 78.233) * 43758.5453) % 1 + 1) % 1;
    return { x: 6 + g(1) * (portrait ? 46 : 58), y: 6 + g(2) * (portrait ? 52 : 36), r: (g(3) - 0.5) * 18 };
  };
  return (
    <div className="absolute inset-0" style={{ background: "radial-gradient(circle at 30% 20%, #3a3128 0%, #221c17 55%, #15110e 100%)" }}>
      {n > 0 &&
        tirages.map((t, k) => {
          const p = photos[((t % n) + n) % n];
          const { x, y, r } = pos(t);
          const derniere = k === tirages.length - 1;
          return (
            <div
              key={t}
              className={cx("absolute bg-[#F7F3EC] p-[14px] pb-[58px] shadow-[0_18px_40px_rgba(0,0,0,0.55)]", derniere && "polaroid-arrive")}
              style={{ left: `${x}%`, top: `${y}%`, transform: `rotate(${r}deg)`, width: estPortrait(p) ? 300 : 400 }}
            >
              <img src={p.url} alt="" className="block w-full object-cover" style={{ aspectRatio: estPortrait(p) ? "3 / 4" : "4 / 3" }} />
              <span className="absolute bottom-[14px] left-[16px] font-serif-ed text-[24px] italic text-[#3b3530]">
                {p.date ? new Date(p.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : ""}
              </span>
            </div>
          );
        })}
      <div className="absolute bottom-24 right-10 flex flex-col items-end text-[#F7F3EC]" style={ombre}>
        <Cadran date={maintenant} style={style === "theme" ? "editorial" : style} taille={style === "flip" ? 48 : 84} />
        <span className="font-serif-ed text-[26px] italic">{dateLongue(maintenant)}</span>
      </div>
    </div>
  );
}

/** Mise en page de magazine : grande photo (ou grande météo sans photo), colonne de texte en serif. */
function Magazine({ sombre, sansPhoto }: { sombre?: boolean; sansPhoto?: boolean }) {
  const photos = usePhotosVeille();
  const { duree } = veilleReglages.use();
  const i = useDiaporama(photos.length, duree, undefined, "photo");
  const maintenant = useMaintenant();
  const m = useMeteo().data;
  const { portrait } = scene.use();
  const jour = dateLongue(maintenant).split(" ");
  const c = sombre
    ? { fond: "#14120F", texte: "#F1E9DC", doux: "#A89C8B", trait: "rgba(241,233,220,0.18)", panneau: "#1E1B17" }
    : { fond: "#F4EFE6", texte: "#1d1a16", doux: "#8a7f70", trait: "rgba(29,26,22,0.2)", panneau: "#E9E1D3" };
  const JOURS_ABR = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  return (
    <div className={cx("absolute inset-0 flex", portrait && "flex-col")} style={{ background: c.fond, color: c.texte }}>
      <div className={cx("relative overflow-hidden", portrait ? "h-[58%]" : "w-[60%]")} style={{ background: c.panneau }}>
        {sansPhoto ? (
          m ? (
            <div className="absolute inset-0 flex flex-col justify-between p-12">
              <span className="text-[17px] font-semibold uppercase tracking-[0.3em]" style={{ color: c.doux }}>
                Le temps à Versailles
              </span>
              <div className="flex items-end gap-6">
                <span className="font-serif-ed text-[220px] leading-[180px]">{m.temperature}°</span>
                <span className="mb-4 flex flex-col">
                  <span className="font-serif-ed text-[44px] italic leading-[48px]">{libelleMeteo(m.code)}</span>
                  <span className="text-[20px]" style={{ color: c.doux }}>
                    ressenti {m.ressenti}° · vent {m.vent} km/h
                  </span>
                </span>
              </div>
              <div className="flex justify-between border-t pt-5" style={{ borderColor: c.trait }}>
                {m.jours.slice(0, 5).map((j) => (
                  <div key={j.date} className="flex flex-col items-center gap-2">
                    <span className="text-[18px] font-semibold uppercase tracking-[0.1em]" style={{ color: c.doux }}>
                      {JOURS_ABR[new Date(j.date).getDay()]}
                    </span>
                    <IconeMeteo famille={familleMeteo(j.code)} taille={34} />
                    <span className="font-serif-ed text-[30px]">
                      {j.max}° <span style={{ color: c.doux }}>{j.min}°</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null
        ) : (
          <Photo photo={photos[i]} forcerCouverture />
        )}
      </div>
      <div className={cx("flex grow flex-col justify-between", portrait ? "px-12 py-10" : "px-12 py-12")}>
        <div className="flex flex-col">
          <span className="text-[17px] font-semibold uppercase tracking-[0.3em]" style={{ color: c.doux }}>
            {jour[0]}
          </span>
          <span className="font-serif-ed text-[150px] leading-[130px]">{jour[1]}</span>
          <span className="font-serif-ed text-[40px] italic leading-[44px]">{jour.slice(2).join(" ")}</span>
        </div>
        <div className="flex flex-col gap-3">
          <span className="font-serif-ed text-[96px] leading-[90px]">{heure2(maintenant)}</span>
          {m && !sansPhoto && (
            <span className="border-t pt-3 text-[20px] font-medium" style={{ borderColor: c.trait, color: c.doux }}>
              {m.temperature}° · {libelleMeteo(m.code)} · {m.min}° / {m.max}°
            </span>
          )}
          <span style={{ color: c.doux }}>
            <ProchainRdv className="!opacity-100" />
          </span>
          <PostItsVeille max={2} className="mt-2 !flex-row [&>*]:flex-1" />
        </div>
      </div>
    </div>
  );
}

/** Une bande de photos qui défile lentement, l'heure au-dessus. */
function Pellicule() {
  const photos = usePhotosVeille();
  const maintenant = useMaintenant();
  const style = useStyleHorloge();
  const m = useMeteo().data;
  const { portrait } = scene.use();
  const bande = [...photos, ...photos];
  const hauteur = portrait ? 520 : 400;
  return (
    <div className="absolute inset-0 flex flex-col justify-center gap-10 overflow-hidden bg-[#0b0c10]">
      <div className="flex items-end justify-between px-14">
        <Cadran date={maintenant} style={style} taille={style === "flip" ? 64 : 112} />
        <div className="flex flex-col items-end gap-1 pb-2">
          <span className="text-[24px] font-semibold">{dateLongue(maintenant)}</span>
          {m && (
            <span className="texte-2 flex items-center gap-2 text-[20px]">
              <IconeMeteo famille={familleMeteo(m.code)} taille={22} /> {m.temperature}° · {libelleMeteo(m.code)}
            </span>
          )}
        </div>
      </div>
      <div className="relative" style={{ height: hauteur + 40 }}>
        <div className="pellicule absolute left-0 top-0 flex gap-4 bg-[#16171c] px-4 py-5" style={{ animationDuration: `${Math.max(40, photos.length * 9)}s` }}>
          {bande.map((p, k) => (
            <img key={k} src={p.url} alt="" className="flex-none rounded-[10px] object-cover" style={{ height: hauteur, width: (hauteur * p.largeur) / p.hauteur }} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Photo dans un cercle, entourée d'un anneau qui montre l'avancée de la journée. */
function Hublot() {
  const photos = usePhotosVeille();
  const { duree } = veilleReglages.use();
  const i = useDiaporama(photos.length, duree, undefined, "photo");
  const p = photos[i];
  const maintenant = useMaintenant();
  const style = useStyleHorloge();
  const m = useMeteo().data;
  const { portrait } = scene.use();
  const d = portrait ? 560 : 520;
  const part = (maintenant.getHours() * 60 + maintenant.getMinutes()) / 1440;
  const r = 48;
  const c = 2 * Math.PI * r;
  return (
    <div className={cx("absolute inset-0 flex items-center justify-center gap-16", portrait && "flex-col gap-10")}>
      {p && <img key={p.id + "-flou"} src={p.url} alt="" className="fondu-fond absolute inset-0 h-full w-full scale-125 object-cover opacity-50 blur-[70px]" />}
      <div className="absolute inset-0 bg-black/45" />
      <div className="relative flex-none" style={{ width: d, height: d }}>
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90">
          <circle cx={50} cy={50} r={r} fill="none" stroke="white" strokeOpacity={0.15} strokeWidth={1.2} />
          <circle cx={50} cy={50} r={r} fill="none" stroke="white" strokeWidth={1.2} strokeLinecap="round" strokeDasharray={`${c * part} ${c}`} />
        </svg>
        <div className="absolute inset-[22px] overflow-hidden rounded-full shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
          {p && <img key={p.id} src={p.url} alt="" className="fondu-fond h-full w-full object-cover" />}
        </div>
      </div>
      <div className={cx("relative flex flex-col gap-3", portrait && "items-center text-center")} style={ombre}>
        <Cadran date={maintenant} style={style} taille={style === "flip" ? 64 : 120} />
        <span className="text-[26px] font-semibold">{dateLongue(maintenant)}</span>
        {m && (
          <span className="flex items-center gap-2 text-[22px] opacity-90">
            <IconeMeteo famille={familleMeteo(m.code)} taille={26} /> {m.temperature}° · {libelleMeteo(m.code)}
          </span>
        )}
        <span className="texte-2 text-[18px]">{Math.round(part * 100)} % de la journée</span>
      </div>
    </div>
  );
}

/** Tout d'un coup d'œil : heure, agenda du jour, météo des prochains jours et une photo. */
function Tableau({ sansPhoto }: { sansPhoto?: boolean }) {
  const photos = usePhotosVeille();
  const { duree } = veilleReglages.use();
  const i = useDiaporama(photos.length, duree, undefined, "photo");
  const maintenant = useMaintenant();
  const style = useStyleHorloge();
  const m = useMeteo().data;
  const { data } = useAgenda();
  const { portrait } = scene.use();
  const evts = (data?.evenements ?? []).filter((e) => e.fin > maintenant).slice(0, 4);
  const JOURS_ABR = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  return (
    <div className={cx("absolute inset-0 grid gap-4 bg-[#0d0f14] p-4", portrait ? "grid-cols-2 grid-rows-[1fr_1fr_1.2fr]" : "grid-cols-3 grid-rows-2")}>
      <div className="flex flex-col justify-between rounded-[26px] bg-white/[0.07] p-7">
        <Cadran date={maintenant} style={style} taille={style === "flip" ? 52 : 92} />
        <span className="text-[22px] font-semibold">{dateLongue(maintenant)}</span>
      </div>
      <div className={cx("relative overflow-hidden rounded-[26px]", portrait ? "col-span-2 row-start-3" : "col-span-2 row-span-2", sansPhoto && "bg-white/[0.07]")}>
        {sansPhoto ? <PrevisionsGrandes /> : <Photo photo={photos[i]} />}
      </div>
      <div className="flex flex-col gap-3 rounded-[26px] bg-white/[0.07] p-7">
        <span className="texte-2 text-[18px] font-semibold uppercase tracking-[0.08em]">Aujourd'hui</span>
        {evts.length ? (
          evts.map((e) => (
            <div key={e.id} className="flex gap-3 text-[20px]">
              <span className="texte-2 w-[58px] flex-none tabular-nums">{heure2(e.debut)}</span>
              <span className="truncate font-semibold">{e.titre}</span>
            </div>
          ))
        ) : (
          <span className="texte-2 text-[20px]">Rien de prévu</span>
        )}
        <PostItsVeille max={2} className="mt-auto" />
      </div>
      {portrait && m && !sansPhoto && (
        <div className="col-span-2 flex items-center justify-between rounded-[26px] bg-white/[0.07] px-7">
          {m.jours.slice(0, 5).map((j) => (
            <div key={j.date} className="flex flex-col items-center gap-1">
              <span className="texte-2 text-[17px]">{JOURS_ABR[new Date(j.date).getDay()]}</span>
              <IconeMeteo famille={familleMeteo(j.code)} taille={30} />
              <span className="text-[18px] font-semibold">{j.max}°</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Quand de la musique joue : pochette, titre et ligne de paroles en cours. */
function Musique() {
  const media = useMedia();
  const position = usePosition(media, 250);
  const paroles = useParoles(media);
  const { valeur } = useDecalage(media);
  const maintenant = useMaintenant();
  const { portrait } = scene.use();
  if (!media) return <GrandeHorloge />;
  const idx = paroles.etat === "synchro" ? ligneCourante(paroles.lignes, position, valeur) : -1;
  const ligne = paroles.etat === "synchro" && idx >= 0 ? paroles.lignes[idx].texte : "";
  const suivante = paroles.etat === "synchro" ? paroles.lignes[idx + 1]?.texte : "";
  return (
    <div className="absolute inset-0">
      {media.pochette ? (
        <img src={media.pochette} alt="" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-[70px]" />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#3B2D5C] via-[#1B2A5C] to-[#0B1024]" />
      )}
      <div className="absolute inset-0 bg-black/35" />
      <div className="absolute right-10 top-8 text-[26px] font-semibold tabular-nums opacity-90">{heure2(maintenant)}</div>
      <div className={cx("absolute inset-0 flex items-center gap-14 px-20", portrait && "flex-col justify-center px-12")}>
        <div className="flex-none overflow-hidden rounded-[30px] shadow-[0_30px_80px_rgba(0,0,0,0.5)]">
          <Pochette media={media} taille={portrait ? 420 : 400} rayon={30} />
        </div>
        <div className={cx("flex min-w-0 flex-col gap-3", portrait && "items-center text-center")}>
          <span className="text-[44px] font-bold leading-[50px]">{media.titre}</span>
          <span className="texte-2 text-[24px]">{media.artiste}</span>
          {ligne && <span className="mt-6 text-[38px] font-bold leading-[46px]">{ligne}</span>}
          {suivante && <span className="texte-3 text-[28px] font-semibold leading-[36px]">{suivante}</span>}
          <div className="mt-6 h-[6px] w-full max-w-[520px] overflow-hidden rounded-full bg-white/20">
            <div className="h-full bg-white" style={{ width: `${(position / Math.max(1, media.dureeMs)) * 100}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Météo du jour et des 4 jours suivants, en grand (Tableau de bord sans photo). */
function PrevisionsGrandes() {
  const m = useMeteo().data;
  const JOURS_ABR = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  if (!m) return null;
  return (
    <div className="flex h-full flex-col justify-between p-8">
      <div className="flex items-center gap-6">
        <IconeMeteo famille={familleMeteo(m.code)} taille={96} />
        <div className="flex flex-col">
          <span className="text-[88px] font-light leading-[88px]">{m.temperature}°</span>
          <span className="text-[24px] font-semibold">{libelleMeteo(m.code)}</span>
          <span className="texte-2 text-[19px]">
            Ressenti {m.ressenti}° · {m.humidite} % · {m.vent} km/h
          </span>
        </div>
      </div>
      <div className="flex justify-between">
        {m.jours.slice(0, 5).map((j) => (
          <div key={j.date} className="flex flex-col items-center gap-2">
            <span className="texte-2 text-[19px] font-semibold">{JOURS_ABR[new Date(j.date).getDay()]}</span>
            <IconeMeteo famille={familleMeteo(j.code)} taille={40} />
            <span className="text-[22px] font-semibold">
              {j.max}° <span className="texte-2 font-normal">{j.min}°</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Fond noir, lueur ambrée : heure et date en grand, météo, et le planning du jour sur le côté. */
function Nuit() {
  const maintenant = useMaintenant();
  const style = useStyleHorloge();
  const { portrait } = scene.use();
  const m = useMeteo().data;
  const { data } = useAgenda();
  const evts = data?.evenements ?? [];
  const couleur = "rgba(255,196,170,0.5)";
  const doux = "rgba(255,196,170,0.3)";
  return (
    <div className={cx("absolute inset-0 flex bg-black", portrait ? "flex-col" : "")} style={{ color: couleur }}>
      <div className={cx("flex flex-col items-center justify-center gap-5", portrait ? "h-[52%]" : "grow")}>
        <Cadran date={maintenant} style={style === "neon" || style === "degrade" ? "fin" : style} taille={portrait ? 200 : 250} />
        <span className="text-[34px] font-medium">{dateLongue(maintenant)}</span>
        {m && (
          <span className="flex items-center gap-3 text-[26px]" style={{ color: doux }}>
            <IconeMeteo famille={familleMeteo(m.code)} taille={30} /> {m.temperature}° · {libelleMeteo(m.code)} · {m.min}° / {m.max}°
          </span>
        )}
      </div>
      <div className={cx("flex flex-col gap-1 border-white/10", portrait ? "mx-12 border-t pt-6" : "my-12 mr-12 w-[360px] flex-none border-l pl-10")}>
        <span className="mb-3 text-[18px] font-semibold uppercase tracking-[0.12em]" style={{ color: doux }}>
          Aujourd'hui
        </span>
        {evts.length ? (
          evts.map((e) => {
            const fini = e.fin <= maintenant;
            const enCours = e.debut <= maintenant && !fini;
            return (
              <div key={e.id} className="flex gap-4 py-2" style={{ opacity: fini ? 0.45 : 1 }}>
                <span className="w-[64px] flex-none text-[22px] tabular-nums">{heure2(e.debut)}</span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-[22px] font-semibold" style={{ color: enCours ? "rgba(255,210,185,0.75)" : couleur }}>
                    {e.titre}
                  </span>
                  {e.lieu && (
                    <span className="truncate text-[18px]" style={{ color: doux }}>
                      {e.lieu}
                    </span>
                  )}
                </span>
              </div>
            );
          })
        ) : (
          <span className="text-[22px]" style={{ color: doux }}>
            Rien de prévu
          </span>
        )}
        <PostItsVeille max={3} nuit className="mt-auto pt-6" />
      </div>
    </div>
  );
}

/** Aperçu : le mode Galerie ou autre, plein écran, avec retour au toucher. */
export function useVeilleDepuisAdresse(): ModeVeille | null {
  const [mode] = useState(() => new URLSearchParams(location.search).get("veille") as ModeVeille | null);
  useEffect(() => {
    if (mode) void import("../lib/veille").then((m) => m.chargerDemo());
  }, [mode]);
  return mode;
}
