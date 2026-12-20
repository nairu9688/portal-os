import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, RotateCw, ShieldCheck, ShieldOff, X } from "lucide-react";
import { DIRECTS, lecteurTve, nomJournal, ouvrirEpisode, useEpisodes } from "../lib/rtve";
import { activerVpn, couperVpn, libelleVpn, phase, vpn, type EtatVpn } from "../lib/vpn";
import { BoutonRond, cx } from "./base";

type Shaka = typeof import("shaka-player").default;
let shakaPret: Promise<Shaka> | null = null;
const chargerShaka = () =>
  (shakaPret ??= import("shaka-player").then((m) => {
    const s = (m as unknown as { default: Shaka }).default;
    s.polyfill.installAll();
    return s;
  }));

const duree = (s: number) => {
  if (!isFinite(s) || s < 0) return "0:00";
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(Math.floor(s % 60)).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

/** Pastille d'état du VPN : toujours visible quand il est utile, avec le serveur. */
export function PastilleVpn({ etat, className }: { etat: EtatVpn; className?: string }) {
  const p = phase(etat);
  return (
    <span
      className={cx(
        "flex items-center gap-2 rounded-full px-4 py-2 text-[18px] font-semibold text-white backdrop-blur-md",
        p === "connecte" ? "bg-[#16A34A]/85" : p === "connexion" ? "bg-[#CA8A04]/85" : p === "erreur" || p === "indisponible" ? "bg-[#DC2626]/85" : "bg-black/60",
        className,
      )}
      data-testid="pastille-vpn"
      role="status"
    >
      {p === "connecte" ? <ShieldCheck size={22} strokeWidth={1.75} /> : <ShieldOff size={22} strokeWidth={1.75} />}
      {libelleVpn(etat)}
    </span>
  );
}

/** Lecteur RTVE plein écran : rediffusions des journaux, directs (La 1 via le VPN espagnol). */
export function LecteurTve() {
  const lecture = lecteurTve.use();
  const etatVpn = vpn.use();
  const video = useRef<HTMLVideoElement>(null);
  const [enPause, setEnPause] = useState(false);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [commandes, setCommandes] = useState(true);
  const [temps, setTemps] = useState({ t: 0, d: 0 });
  const minuterie = useRef<number>();
  /** Libération du lecteur précédent : il faut l'attendre avant d'en brancher un nouveau sur la vidéo. */
  const liberation = useRef<Promise<unknown>>(Promise.resolve());
  /** Vrai si c'est ce lecteur qui a allumé le VPN : il le coupera en partant. */
  const vpnAllume = useRef(false);

  const programme = lecture?.type === "replay" ? lecture.programme : null;
  const { data: autres } = useEpisodes(programme);
  const direct = lecture?.type === "direct" ? DIRECTS[lecture.chaine] : null;
  const besoinVpn = !!direct?.vpn;
  const vpnPret = !besoinVpn || phase(etatVpn) === "connecte";
  const url = lecture ? (lecture.type === "replay" ? lecture.episode.url : direct!.url) : undefined;
  const titre = lecture?.type === "replay" ? nomJournal(lecture.programme) : direct ? `${direct.nom} · en directo` : "";
  const sousTitre = lecture?.type === "replay" ? lecture.episode.titre : "RTVE · direct";

  const montrer = () => {
    setCommandes(true);
    clearTimeout(minuterie.current);
    minuterie.current = window.setTimeout(() => setCommandes(false), 4000);
  };

  useEffect(() => {
    montrer();
    return () => clearTimeout(minuterie.current);
  }, []);

  // VPN : allumé pour un programme réservé à l'Espagne, coupé dès qu'on n'en a plus besoin ou qu'on ferme.
  useEffect(() => {
    if (besoinVpn) {
      if (phase(vpn.get()) === "coupe" || phase(vpn.get()) === "erreur") {
        activerVpn();
        vpnAllume.current = true;
      }
      const delai = window.setTimeout(() => {
        if (phase(vpn.get()) !== "connecte") setErreur("Le VPN espagnol ne répond pas. Réessaie dans un instant, ou regarde une rediffusion.");
      }, 30000);
      return () => clearTimeout(delai);
    }
    if (vpnAllume.current) {
      couperVpn();
      vpnAllume.current = false;
    }
  }, [besoinVpn]);

  useEffect(
    () => () => {
      if (vpnAllume.current) couperVpn();
    },
    [],
  );

  useEffect(() => {
    if (!url || !vpnPret || !video.current) return;
    let player: InstanceType<Shaka["Player"]> | null = null;
    let fini = false;
    setChargement(true);
    setErreur(null);
    const echec = () =>
      setErreur(besoinVpn ? "Lecture impossible, même avec le VPN. Le serveur espagnol est peut-être reconnu par RTVE." : "Lecture impossible pour le moment.");
    Promise.all([chargerShaka(), liberation.current])
      .then(async ([shaka]) => {
        if (fini) return;
        player = new shaka.Player();
        await player.attach(video.current!);
        player.addEventListener("error", echec);
        await player.load(url);
        if (fini) return;
        await video.current!.play().catch(() => setEnPause(true));
      })
      .catch(() => !fini && echec())
      .finally(() => !fini && setChargement(false));
    return () => {
      fini = true;
      const p = player;
      liberation.current = liberation.current.then(() => p?.destroy()).catch(() => undefined);
    };
  }, [url, vpnPret]);

  if (!lecture) return null;

  const v = video.current;
  const basculer = () => {
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
  };
  const sauter = (s: number) => v && (v.currentTime = Math.max(0, Math.min(v.duration || 0, v.currentTime + s)));
  const vpnAbsent = besoinVpn && phase(etatVpn) === "indisponible";
  const attenteVpn = besoinVpn && !vpnPret && !erreur && !vpnAbsent;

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

      {(attenteVpn || (chargement && vpnPret) || erreur || vpnAbsent) && (
        <div className="absolute inset-0 flex items-center justify-center p-10 text-center">
          <p className="max-w-[680px] rounded-[24px] bg-black/60 px-8 py-5 text-[24px] leading-[32px]">
            {erreur ??
              (vpnAbsent
                ? "Le VPN espagnol n'est pas prêt sur ce Portal. Les rediffusions, elles, marchent sans VPN."
                : attenteVpn
                  ? "Activation du VPN espagnol avant la lecture…"
                  : "Chargement…")}
          </p>
        </div>
      )}

      {/* L'état du VPN reste affiché tant qu'il sert, même quand les commandes sont masquées. */}
      {besoinVpn && <PastilleVpn etat={etatVpn} className="absolute right-8 top-7 z-10" />}

      <div className={cx("absolute inset-0 transition-opacity duration-300", commandes || enPause ? "opacity-100" : "pointer-events-none opacity-0")}>
        <div className="absolute inset-x-0 top-0 flex items-center gap-4 bg-gradient-to-b from-black/75 to-transparent px-8 pb-16 pt-6">
          <BoutonRond label="Fermer le lecteur" onClick={() => lecteurTve.set(null)}>
            <X size={28} strokeWidth={1.75} />
          </BoutonRond>
          <div className={cx("flex min-w-0 flex-col", besoinVpn && "pr-[460px]")}>
            <span className="truncate text-[26px] font-semibold leading-[32px]">{titre}</span>
            <span className="truncate text-[18px] text-white/70">{sousTitre}</span>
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
            {lecture.type === "replay" && autres && autres.length > 1 && (
              <div className="flex min-w-0 gap-2 overflow-x-auto">
                {autres.slice(0, 4).map((e) => (
                  <button
                    key={e.id}
                    onClick={() => ouvrirEpisode(lecture.programme, e)}
                    className={cx("appui min-h-[56px] flex-none rounded-full px-5 text-[18px] font-semibold", e.id === lecture.episode.id ? "bg-white text-encre" : "bg-white/15")}
                  >
                    {new Date(e.date).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}
                  </button>
                ))}
              </div>
            )}
            <div className="ml-auto flex flex-none items-center gap-3">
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
        </div>
      </div>
    </div>
  );
}

/** Avis bref quand le VPN se coupe (après la fermeture du lecteur), pour savoir qu'il est bien désactivé. */
export function AvisVpn() {
  const etat = vpn.use();
  const [avis, setAvis] = useState<string | null>(null);
  const precedente = useRef(phase(etat));
  useEffect(() => {
    const p = phase(etat);
    if (p !== precedente.current) {
      if (p === "coupe" && precedente.current !== "indisponible") setAvis("VPN désactivé");
      if (p === "connecte" && !lecteurTve.get()) setAvis(libelleVpn(etat));
      precedente.current = p;
    }
  }, [etat]);
  useEffect(() => {
    if (!avis) return;
    const t = window.setTimeout(() => setAvis(null), 4000);
    return () => clearTimeout(t);
  }, [avis]);
  if (!avis) return null;
  return (
    <div className="pointer-events-none absolute left-1/2 top-6 z-[60] -translate-x-1/2">
      <PastilleVpn etat={etat} />
    </div>
  );
}
