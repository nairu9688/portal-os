import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, RotateCw, X } from "lucide-react";
import { DIRECTS, lecteurTve, useTelediarios, type ChaineTve } from "../lib/rtve";
import { BoutonRond, cx, Segments } from "./base";

type Shaka = typeof import("shaka-player").default;
let shakaPret: Promise<Shaka> | null = null;
const chargerShaka = () =>
  (shakaPret ??= import("shaka-player").then((m) => {
    const s = (m as unknown as { default: Shaka }).default;
    s.polyfill.installAll();
    return s;
  }));

const CHAINES: { valeur: ChaineTve; libelle: string }[] = [
  { valeur: "la1", libelle: "La 1" },
  { valeur: "24h", libelle: "24 Horas" },
  { valeur: "telediario", libelle: "Telediario" },
];

const duree = (s: number) => {
  if (!isFinite(s) || s < 0) return "0:00";
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(Math.floor(s % 60)).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

/** Lecteur RTVE plein écran : La 1 et 24 Horas en direct, derniers Telediario complets. */
export function LecteurTve() {
  const etat = lecteurTve.use();
  const { data: editions, erreur: erreurListe } = useTelediarios();
  const video = useRef<HTMLVideoElement>(null);
  const [enPause, setEnPause] = useState(false);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [commandes, setCommandes] = useState(true);
  const [temps, setTemps] = useState({ t: 0, d: 0 });
  const minuterie = useRef<number>();
  /** Libération du lecteur précédent : il faut l'attendre avant d'en brancher un nouveau sur la vidéo. */
  const liberation = useRef<Promise<unknown>>(Promise.resolve());

  const chaine = etat?.chaine ?? "telediario";
  const edition = chaine === "telediario" ? editions?.find((e) => e.id === etat?.edition) ?? editions?.[0] : undefined;
  const url = chaine === "telediario" ? edition?.url : DIRECTS[chaine].url;
  const titre = chaine === "telediario" ? edition?.titre ?? "Telediario" : `${DIRECTS[chaine].nom} · en directo`;
  const direct = chaine !== "telediario";

  const montrer = () => {
    setCommandes(true);
    clearTimeout(minuterie.current);
    minuterie.current = window.setTimeout(() => setCommandes(false), 4000);
  };

  useEffect(() => {
    montrer();
    return () => clearTimeout(minuterie.current);
  }, []);

  useEffect(() => {
    if (!url || !video.current) return;
    let player: InstanceType<Shaka["Player"]> | null = null;
    let fini = false;
    setChargement(true);
    setErreur(null);
    Promise.all([chargerShaka(), liberation.current])
      .then(async ([shaka]) => {
        if (fini) return;
        player = new shaka.Player();
        await player.attach(video.current!);
        player.addEventListener("error", () => setErreur(chaine === "la1" ? "La 1 en direct est réservée à l'Espagne : active un VPN espagnol, ou regarde 24 Horas et le Telediario." : "Lecture impossible pour le moment."));
        await player.load(url);
        if (fini) return;
        await video.current!.play().catch(() => setEnPause(true));
      })
      .catch(() => !fini && setErreur("Lecture impossible : ce programme est peut-être réservé à l'Espagne."))
      .finally(() => !fini && setChargement(false));
    return () => {
      fini = true;
      const p = player;
      liberation.current = liberation.current.then(() => p?.destroy()).catch(() => undefined);
    };
  }, [url]);

  if (!etat) return null;

  const v = video.current;
  const basculer = () => {
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
  };
  const sauter = (s: number) => v && (v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + s)));

  return (
    <div className="absolute inset-0 z-50 bg-black text-white" onClick={montrer} data-testid="lecteur-tve">
      <video
        ref={video}
        className="absolute inset-0 h-full w-full object-contain"
        playsInline
        onPlay={() => setEnPause(false)}
        onPause={() => setEnPause(true)}
        onWaiting={() => setChargement(true)}
        onPlaying={() => setChargement(false)}
        onTimeUpdate={(e) => setTemps({ t: e.currentTarget.currentTime, d: e.currentTarget.duration })}
      />

      {(chargement || erreur || (chaine === "telediario" && !edition)) && (
        <div className="absolute inset-0 flex items-center justify-center p-10 text-center">
          <p className="max-w-[640px] rounded-[24px] bg-black/60 px-8 py-5 text-[24px] leading-[32px]">
            {erreur ?? (chaine === "telediario" && !edition ? (erreurListe ? "Telediario introuvable pour le moment." : "Recherche du dernier Telediario…") : "Chargement…")}
          </p>
        </div>
      )}

      <div className={cx("absolute inset-0 transition-opacity duration-300", commandes || enPause ? "opacity-100" : "pointer-events-none opacity-0")}>
        <div className="absolute inset-x-0 top-0 flex items-center gap-4 bg-gradient-to-b from-black/75 to-transparent px-8 pb-16 pt-6">
          <BoutonRond label="Fermer le lecteur" onClick={() => lecteurTve.set(null)}>
            <X size={28} strokeWidth={1.75} />
          </BoutonRond>
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-[26px] font-semibold leading-[32px]">{titre}</span>
            <span className="text-[18px] text-white/70">{direct ? "RTVE · direct" : "RTVE · dernière édition complète"}</span>
          </div>
        </div>

        <div className="absolute inset-x-0 bottom-0 flex flex-col gap-4 bg-gradient-to-t from-black/80 to-transparent px-8 pb-7 pt-20" onClick={(e) => e.stopPropagation()}>
          {!direct && temps.d > 0 && (
            <div className="flex items-center gap-4 text-[18px] tabular-nums text-white/80">
              <span>{duree(temps.t)}</span>
              <div
                className="relative h-[8px] grow cursor-pointer rounded-full bg-white/25"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  if (v) v.currentTime = ((e.clientX - r.left) / r.width) * temps.d;
                }}
              >
                <div className="absolute inset-y-0 left-0 rounded-full bg-white" style={{ width: `${(temps.t / temps.d) * 100}%` }} />
              </div>
              <span>{duree(temps.d)}</span>
            </div>
          )}
          <div className="flex items-center gap-4">
            <Segments<ChaineTve> options={CHAINES} valeur={chaine} onChange={(c) => lecteurTve.set({ chaine: c })} />
            <div className="ml-auto flex items-center gap-3">
              {!direct && (
                <BoutonRond label="Reculer de 30 secondes" onClick={() => sauter(-30)}>
                  <RotateCcw size={26} strokeWidth={1.75} />
                </BoutonRond>
              )}
              <BoutonRond label={enPause ? "Lecture" : "Pause"} onClick={basculer} plein taille={72}>
                {enPause ? <Play size={32} fill="currentColor" /> : <Pause size={32} fill="currentColor" />}
              </BoutonRond>
              {!direct && (
                <BoutonRond label="Avancer de 30 secondes" onClick={() => sauter(30)}>
                  <RotateCw size={26} strokeWidth={1.75} />
                </BoutonRond>
              )}
            </div>
          </div>
          {chaine === "telediario" && editions && editions.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {editions.slice(0, 5).map((e) => (
                <button
                  key={e.id}
                  onClick={() => lecteurTve.set({ chaine: "telediario", edition: e.id })}
                  className={cx("appui min-h-[56px] flex-none rounded-full px-5 text-[18px] font-semibold", e.id === edition?.id ? "bg-white text-encre" : "bg-white/15")}
                >
                  {e.titre.replace(/^Telediario\s*-\s*/i, "")}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
