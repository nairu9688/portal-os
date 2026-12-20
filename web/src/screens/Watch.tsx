import { Play } from "lucide-react";
import { reglages } from "../lib/etat";
import { ouvrir, useApps } from "../lib/apps";
import { ouvrirTve } from "../lib/rtve";
import { estSurAppareil } from "../lib/bridge";
import { resoudre, WATCH, type AppConnue } from "../data/apps";
import { cx, EnTete, Panneau } from "../ui/base";

function lancer(app: AppConnue) {
  reglages.set((r) => ({ ...r, recentsWatch: [app.id, ...r.recentsWatch.filter((x) => x !== app.id)].slice(0, 4) }));
  // RTVE Play exige les services Google : on lit RTVE directement dans Portal OS.
  if (app.id === "rtve") return ouvrirTve("la1");
  ouvrir(app);
}

export function Watch() {
  const apps = useApps();
  const { recentsWatch } = reglages.use();
  const recents = recentsWatch.map((id) => WATCH.find((w) => w.id === id)).filter((w): w is AppConnue => !!w);

  return (
    <div className="flex h-full flex-col gap-5">
      <EnTete titre="Watch" sousTitre="Touche une tuile pour ouvrir l'app" />
      {recents.length > 0 && (
        <Panneau className="flex flex-none items-center gap-4 px-6 py-4">
          <span className="texte-2 titre-widget mr-2">Reprendre</span>
          {recents.map((w) => (
            <button key={w.id} onClick={() => lancer(w)} className="appui flex min-h-[56px] items-center gap-3 rounded-full py-2 pl-2 pr-6" style={{ background: w.couleur }}>
              <span className="flex h-[44px] w-[44px] items-center justify-center rounded-full bg-black/25">
                <Play size={20} fill="white" />
              </span>
              <span className="text-[19px] font-semibold">{w.nom}</span>
            </button>
          ))}
        </Panneau>
      )}
      <div className="grid min-h-0 grow grid-cols-3 grid-rows-2 gap-5">
        {WATCH.map((w) => {
          const installee = !!resoudre(w, apps);
          return (
            <button
              key={w.id}
              data-testid={`watch-${w.id}`}
              onClick={() => lancer(w)}
              className="appui relative flex flex-col justify-end overflow-hidden rounded-[var(--rayon)] border border-white/20 p-7 text-left"
              style={{ background: `linear-gradient(160deg, ${w.couleur} 0%, ${w.couleur}CC 55%, rgba(0,0,0,0.55) 100%)` }}
            >
              <span className="text-[40px] font-bold leading-[44px] tracking-[-0.01em]">{w.nom}</span>
              {estSurAppareil && !installee && (
                <span className={cx("absolute right-6 top-6 rounded-full bg-black/40 px-4 py-1 text-[17px] font-medium")}>Site web</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
