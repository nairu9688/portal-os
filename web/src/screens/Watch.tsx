import { Play } from "lucide-react";
import { aller, reglages } from "../lib/etat";
import { ouvrir, useApps } from "../lib/apps";
import { TuileWatch } from "../ui/LogosWatch";
import { estSurAppareil } from "../lib/bridge";
import { journauxChoisis, nomJournal, ouvrirEpisode, useEpisodes } from "../lib/rtve";
import { resoudre, WATCH, type AppConnue } from "../data/apps";
import { cx, EnTete } from "../ui/base";

function lancer(app: AppConnue) {
  reglages.set((r) => ({ ...r, recentsWatch: [app.id, ...r.recentsWatch.filter((x) => x !== app.id)].slice(0, 4) }));
  // RTVE : les journaux sont lus directement dans Portal OS (rediffusions, directs, VPN pour La 1).
  if (app.id === "rtve") return aller("tve");
  ouvrir(app);
}

/** « Top shelf » façon Apple TV : le dernier journal en grande bannière, les précédents à côté. */
function EtagereHaute() {
  const programme = journauxChoisis.use()[0] ?? null;
  const { data: episodes } = useEpisodes(programme);
  const liste = (episodes ?? []).slice(0, 3);
  if (!programme || !liste.length) return null;
  const [une, ...autres] = liste;
  const jour = (ms: number) => new Date(ms).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  return (
    <div className="flex h-[250px] flex-none gap-5" data-testid="etagere-watch">
      <button onClick={() => ouvrirEpisode(programme, une)} className="appui relative min-w-0 grow overflow-hidden rounded-[26px] bg-white/10 text-left shadow-2xl">
        {une.image && <img src={une.image} alt="" className="absolute inset-0 h-full w-full object-cover" onError={(ev) => (ev.currentTarget.style.display = "none")} />}
        <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/35 to-transparent" />
        <div className="absolute bottom-6 left-7 flex flex-col gap-2 text-white">
          <span className="text-[17px] font-semibold uppercase tracking-[0.1em] text-white/75">RTVE · à revoir</span>
          <span className="text-[34px] font-bold leading-[38px]">{nomJournal(programme)}</span>
          <span className="text-[19px] text-white/80">{jour(une.date)}</span>
          <span className="mt-2 flex h-[52px] w-fit items-center gap-2 rounded-full bg-white px-6 text-[19px] font-semibold text-encre">
            <Play size={20} fill="currentColor" /> Lire
          </span>
        </div>
      </button>
      <div className="flex w-[300px] flex-none flex-col gap-5">
        {autres.map((e) => (
          <button key={e.id} onClick={() => ouvrirEpisode(programme, e)} className="appui relative min-h-0 flex-1 overflow-hidden rounded-[22px] bg-white/10 text-left shadow-xl">
            {e.image && <img src={e.image} alt="" className="absolute inset-0 h-full w-full object-cover" onError={(ev) => (ev.currentTarget.style.display = "none")} />}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
            <span className="absolute bottom-3 left-4 text-[18px] font-semibold text-white">{jour(e.date)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Watch, façon écran d'accueil de l'Apple TV : une grille de tuiles-logos, sans texte en dessous. */
export function Watch() {
  const apps = useApps();
  // Les apps installées d'abord, puis celles qui ne s'ouvrent que dans le navigateur.
  const tuiles = [...WATCH].sort((a, b) => Number(!!resoudre(b, apps)) - Number(!!resoudre(a, apps)));

  return (
    <div className="flex h-full flex-col gap-6">
      <EnTete titre="Watch" />
      <div className="defile flex min-h-0 grow flex-col gap-7 px-2 pb-4">
        <EtagereHaute />
        <div className="grid grid-cols-5 gap-5">
          {tuiles.map((w) => {
            const installee = !!resoudre(w, apps);
            return (
              <button
                key={w.id}
                data-testid={`watch-${w.id}`}
                aria-label={w.nom}
                onClick={() => lancer(w)}
                className={cx("appui relative transition-transform", estSurAppareil && !installee && "opacity-60")}
              >
                <TuileWatch id={w.id} nom={w.nom} />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
