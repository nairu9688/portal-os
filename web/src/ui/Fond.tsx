import { useEffect, useRef, useState } from "react";
import { estPortrait, usePhotosVeille, veilleReglages } from "../lib/veille";
import { scene } from "../lib/etat";
import { opaciteVoile, photosFond, styleFond, usePhotoDuMoment, type FondId } from "../lib/fonds";
import type { Reglages } from "../lib/etat";
import type { Theme } from "../lib/types";

/** Résout « photos » (diaporama) et les photos supprimées en un fond affichable. */
export function useFondEffectif(fond: FondId, diaporamaMinutes: number): FondId {
  const photos = photosFond.use();
  const { photosMasquees } = veilleReglages.use();
  const duMoment = usePhotoDuMoment(photos, diaporamaMinutes);
  // Mode invités : aucune photo personnelle à l'écran.
  if (photosMasquees && (fond.startsWith("photo") || fond === "album")) return "auto";
  if (fond === "photos") return duMoment ? "photo:" + duMoment : "auto";
  if (fond.startsWith("photo:") && !photos.includes(fond.slice(6))) return "auto";
  return fond;
}

/**
 * Fond « Album iCloud » : diaporama des photos de l'album (ou des photos importées).
 * Photo dans le sens de l'écran : plein cadre ; sinon entière, sur une copie floue d'elle-même.
 */
function FondAlbum({ minutes, voile }: { minutes: number; voile: Reglages["voileFond"] }) {
  const photos = usePhotosVeille();
  const { portrait } = scene.use();
  const i = usePhotoDuMoment(photos.map((p) => p.id), minutes);
  const p = photos.find((x) => x.id === i);
  const opacite = opaciteVoile("photo:album", voile);
  if (!p) return <div className="absolute inset-0 bg-[#1b2230]" data-testid="fond" data-fond="album" />;
  const decalee = estPortrait(p) !== portrait;
  return (
    <>
      <div key={p.id} className="fondu-fond absolute inset-0 overflow-hidden" data-testid="fond" data-fond="album">
        {decalee && <img src={p.url} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-70 blur-[40px]" />}
        <img src={p.url} alt="" className={"absolute inset-0 h-full w-full " + (decalee ? "object-contain" : "object-cover")} />
      </div>
      {opacite > 0 && <div className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: opacite }} data-testid="voile" />}
    </>
  );
}

/** Fond d'écran plein cadre, avec un fondu quand il change et un voile de lisibilité. */
export function Fond({ fond, theme, voile, minutes = 10 }: { fond: FondId; theme: Theme; voile: Reglages["voileFond"]; minutes?: number }) {
  if (fond === "album") return <FondAlbum minutes={minutes} voile={voile} />;
  return <FondImage fond={fond} theme={theme} voile={voile} />;
}

function FondImage({ fond, theme, voile }: { fond: FondId; theme: Theme; voile: Reglages["voileFond"] }) {
  const cle = `${fond}|${theme}`;
  const [calques, setCalques] = useState<{ actuel: string; precedent: string | null }>({ actuel: cle, precedent: null });
  const minuteur = useRef<number>();

  useEffect(() => {
    if (cle === calques.actuel) return;
    setCalques({ actuel: cle, precedent: calques.actuel });
    window.clearTimeout(minuteur.current);
    minuteur.current = window.setTimeout(() => setCalques((c) => ({ ...c, precedent: null })), 900);
  }, [cle, calques.actuel]);
  useEffect(() => () => window.clearTimeout(minuteur.current), []);

  const calque = (k: string, fondu: boolean) => {
    const [f, t] = k.split("|") as [FondId, Theme];
    return <div key={k} className={"absolute inset-0 bg-cover bg-center" + (fondu ? " fondu-fond" : "")} style={styleFond(f, t)} data-testid="fond" data-fond={f} />;
  };
  const opacite = opaciteVoile(fond, voile);
  return (
    <>
      {calques.precedent && calque(calques.precedent, false)}
      {calque(calques.actuel, calques.precedent !== null)}
      {opacite > 0 && <div className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: opacite }} data-testid="voile" />}
    </>
  );
}
