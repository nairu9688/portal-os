import { useEffect, useState } from "react";
import { Play, Shuffle, Square, Timer } from "lucide-react";
import type { WidgetProps } from "./types";
import { completerPochettes, jouerRaccourci, raccourcisMusique, type RaccourciMusique } from "../lib/musique";
import { arreterChrono, demarrerChrono, MATIERES_PP, usePlanningPlus, usePlanningPlusActif } from "../lib/planningPlus";
import { useMaintenant } from "../lib/horloge";
import { cx } from "../ui/base";

/* ---------------- Playlists ---------------- */

/** Raccourcis vers les playlists Apple Music de Naïm, lancées en aléatoire d'un toucher. */
export function Playlists({ taille, apercu }: WidgetProps) {
  const liste = raccourcisMusique.use();
  const [retour, setRetour] = useState<string | null>(null);
  const visibles = taille === "petit" ? liste.slice(0, 2) : liste.slice(0, 4);
  useEffect(() => {
    void completerPochettes();
  }, [liste.map((p) => p.lien).join()]);
  const lancer = async (p: RaccourciMusique) => {
    if (apercu) return;
    setRetour("Lancement…");
    const r = await jouerRaccourci(p);
    setRetour(r.ok ? null : r.message);
  };
  return (
    <div className="flex h-full flex-col gap-3" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center justify-between">
        <span className="texte-2 titre-widget">Playlists</span>
        <span className="texte-2 flex items-center gap-1 text-[17px]">
          <Shuffle size={18} strokeWidth={1.75} /> aléatoire
        </span>
      </div>
      <div className={cx("grid min-h-0 grow gap-3", taille === "petit" ? "grid-cols-1" : "grid-cols-2", taille === "grand" && "grid-rows-2")}>
        {visibles.map((p) => (
          <button
            key={p.id}
            onClick={() => lancer(p)}
            className={cx("appui relative flex min-h-[56px] overflow-hidden rounded-[22px] text-left text-white", taille === "grand" ? "flex-col" : "items-center gap-3 p-2")}
            style={p.image ? { background: "rgba(255,255,255,0.08)" } : { background: `linear-gradient(135deg, ${p.couleur}, ${p.couleur}99 60%, #00000055)` }}
          >
            {p.image ? (
              <img
                src={p.image}
                alt=""
                className={cx("flex-none object-cover", taille === "grand" ? "aspect-square w-full" : "h-full max-h-[96px] w-auto rounded-[16px]")}
                style={taille === "grand" ? undefined : { aspectRatio: "1 / 1" }}
              />
            ) : null}
            <span className={cx("flex min-w-0 grow items-center justify-between gap-2", taille === "grand" ? "px-4 py-2" : "pr-2", !p.image && "self-end p-2")}>
              <span className={cx("truncate font-bold leading-tight", taille === "grand" ? "text-[22px]" : "text-[20px]")}>{p.titreExact ?? p.nom}</span>
              <Play size={22} fill="currentColor" className="flex-none opacity-90" />
            </span>
          </button>
        ))}
      </div>
      {retour && <span className="texte-2 text-[17px]">{retour}</span>}
    </div>
  );
}

/* ---------------- Session de travail (Planning Plus) ---------------- */

const duree = (ms: number) => {
  const m = Math.max(0, Math.floor(ms / 60000));
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}` : `${m} min`;
};

/** Lance une session de travail Planning Plus (libre ou par matière) et suit le chrono en cours. */
export function SessionTravail({ taille, apercu }: WidgetProps) {
  const actif = usePlanningPlusActif();
  const { data } = usePlanningPlus();
  const maintenant = useMaintenant("minute");
  const [attente, setAttente] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const focus = data?.focus;
  const agir = async (f: () => Promise<unknown>) => {
    if (apercu) return;
    setAttente(true);
    setErreur(null);
    try {
      await f();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : String(e));
    } finally {
      setAttente(false);
    }
  };

  if (!actif) return <span className="texte-2 text-[20px]">Règle Planning Plus dans les Réglages pour lancer des sessions.</span>;

  if (focus?.running) {
    const depuis = focus.startedAt ? maintenant.getTime() - new Date(focus.startedAt).getTime() : 0;
    return (
      <div className="flex h-full flex-col gap-2" onClick={(e) => e.stopPropagation()}>
        <span className="texte-2 titre-widget flex items-center gap-2">
          <Timer size={20} strokeWidth={1.75} /> Session en cours
        </span>
        <span className="text-[24px] font-semibold leading-[30px]">{focus.label || "Session libre"}</span>
        <span className={cx("font-semibold tabular-nums", taille === "petit" ? "text-[40px]" : "text-[52px] leading-[58px]")}>{duree(depuis)}</span>
        <button
          disabled={attente}
          onClick={() => agir(arreterChrono)}
          className="appui mt-auto flex min-h-[56px] items-center justify-center gap-2 rounded-full bg-white text-[19px] font-semibold text-encre"
        >
          <Square size={20} fill="currentColor" /> Arrêter
        </button>
        {erreur && <span className="text-[17px] text-[#FCA5A5]">{erreur}</span>}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-3" onClick={(e) => e.stopPropagation()}>
      <span className="texte-2 titre-widget flex items-center gap-2">
        <Timer size={20} strokeWidth={1.75} /> Session de travail
      </span>
      <button
        disabled={attente}
        onClick={() => agir(() => demarrerChrono())}
        className="appui flex min-h-[56px] items-center justify-center gap-2 rounded-full bg-white text-[19px] font-semibold text-encre"
      >
        <Play size={20} fill="currentColor" /> Session libre
      </button>
      {taille !== "petit" && (
        <div className="flex flex-wrap gap-2">
          {MATIERES_PP.slice(0, taille === "grand" ? 8 : 4).map((m) => (
            <button key={m.cle} disabled={attente} onClick={() => agir(() => demarrerChrono(m.cle))} className="appui creux min-h-[56px] rounded-full px-4 text-[18px] font-semibold">
              {m.nom}
            </button>
          ))}
        </div>
      )}
      {erreur && <span className="text-[17px] text-[#FCA5A5]">{erreur}</span>}
    </div>
  );
}
