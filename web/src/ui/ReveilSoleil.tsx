import { Pause, Play, X } from "lucide-react";
import { useMaintenant } from "../lib/horloge";
import { libelleMeteo, useMeteo } from "../lib/meteo";
import { arreterReveil, avancement, repousser, reveilSoleil, seLever } from "../lib/reveil";
import { audioBrief, basculerAudio, nomEtape, suite } from "../lib/enchainement";
import { useAgenda } from "../lib/sources";
import { dateLongue, heure, heure2 } from "../lib/temps";
import { reglages } from "../lib/etat";
import { cx } from "./base";

/** Couleurs du ciel, de la nuit au plein jour : [avancement, haut, horizon]. */
const CIEL: [number, number[], number[]][] = [
  [0, [4, 2, 6], [22, 6, 8]],
  [0.25, [20, 8, 22], [92, 26, 18]],
  [0.5, [58, 28, 52], [198, 84, 38]],
  [0.75, [150, 104, 120], [250, 160, 84]],
  [1, [178, 210, 238], [255, 236, 196]],
];

export function ciel(p: number): string {
  const k = Math.max(1, CIEL.findIndex(([q]) => q >= p));
  const [p0, h0, b0] = CIEL[k - 1];
  const [p1, h1, b1] = CIEL[k];
  const t = Math.max(0, Math.min(1, (p - p0) / (p1 - p0)));
  const m = (a: number[], b: number[]) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(",")})`;
  return `linear-gradient(180deg, ${m(h0, h1)} 0%, ${m(b0, b1)} 100%)`;
}

/** Réveil soleil : lever de soleil plein écran, puis deux grands boutons, faciles à viser les yeux mi-clos. */
export function ReveilSoleil() {
  const e = reveilSoleil.use();
  const maintenant = useMaintenant("seconde");
  const { prenom } = reglages.use();
  const { data: meteo } = useMeteo();
  const { data: agenda } = useAgenda();
  const s = suite.use();
  const audio = audioBrief.use();
  if (!e) return null;
  const p = avancement(e, maintenant.getTime());
  const jour = p > 0.8;
  const premier = agenda?.evenements.find((x) => !x.journee && x.debut > maintenant);
  const sonne = e.phase === "sonne" || e.phase === "lecture";
  return (
    <div className="absolute inset-0 flex flex-col overflow-hidden transition-colors duration-1000" style={{ background: ciel(p), color: jour ? "#1B2230" : "rgba(255,236,220,0.92)" }} data-testid="reveil-soleil">
      <div
        aria-hidden
        className="absolute left-1/2 rounded-full"
        style={{
          width: 420, height: 420, top: `${108 - p * 62}%`, transform: "translateX(-50%)",
          background: "radial-gradient(circle, rgba(255,250,225,1) 0%, rgba(255,214,130,0.95) 32%, rgba(255,150,70,0.35) 60%, rgba(255,140,60,0) 72%)", opacity: 0.25 + 0.75 * p,
        }}
      />
      <div className="relative flex grow flex-col items-center justify-center gap-3 px-10 text-center">
        <span className="text-[150px] font-semibold leading-[150px] tabular-nums tracking-[-0.04em]" style={{ opacity: 0.35 + 0.65 * p }}>
          {heure(maintenant)}
        </span>
        {sonne ? (
          <>
            <span className="text-[34px] font-semibold leading-[42px]">Bonjour{prenom ? ` ${prenom}` : ""}</span>
            <span className="text-[22px] leading-[30px]">
              {[dateLongue(maintenant), meteo && `${meteo.temperature}°, ${libelleMeteo(meteo.code).toLowerCase()}`, premier ? `${heure2(premier.debut)} ${premier.titre}` : "rien de prévu"].filter(Boolean).join(" · ")}
            </span>
          </>
        ) : (
          <span className="text-[22px] leading-[30px]" style={{ opacity: 0.45 + 0.4 * p }}>
            {e.phase === "repousse" ? "De retour à" : "Réveil à"} {heure(new Date(e.heure))}
          </span>
        )}
      </div>
      {s && e.phase === "lecture" && (
        <div className="relative mb-5 flex items-center justify-center gap-4">
          {audio && (
            <button onClick={basculerAudio} aria-label={audio.enLecture ? "Pause" : "Lecture"} className="appui flex h-[64px] w-[64px] items-center justify-center rounded-full bg-black/15">
              {audio.enLecture ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}
            </button>
          )}
          <span className="text-[22px] font-semibold">
            {s.message ?? nomEtape(s.etapes[s.index])}
            {s.etapes.length > 1 && <span className="font-normal opacity-70"> · {s.index + 1} sur {s.etapes.length}</span>}
          </span>
        </div>
      )}
      <div className="relative flex gap-5 px-10 pb-10 portrait:flex-col">
        {sonne && (
          <button onClick={repousser} className="appui h-[120px] grow basis-0 rounded-[40px] bg-black/15 text-[30px] font-semibold portrait:grow-0 portrait:basis-auto">
            Encore 9 min
          </button>
        )}
        {(sonne || e.phase === "repousse") && (
          <button onClick={seLever} className={cx("appui h-[120px] grow basis-0 rounded-[40px] text-[30px] font-semibold portrait:grow-0 portrait:basis-auto", jour ? "bg-[#1B2230] text-white" : "bg-white/85 text-encre")}>
            Je suis levé
          </button>
        )}
        <button onClick={arreterReveil} aria-label="Arrêter le réveil" className={cx("appui flex h-[120px] flex-none items-center justify-center gap-3 rounded-[40px] text-[22px] font-semibold", sonne || e.phase === "repousse" ? "w-[180px] bg-black/10 portrait:w-full" : "mx-auto w-[260px] bg-white/10")}>
          <X size={28} strokeWidth={1.75} /> Arrêter
        </button>
      </div>
    </div>
  );
}
