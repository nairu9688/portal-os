import { useState } from "react";
import { Check, Flame, Play, Square, Timer } from "lucide-react";
import { useMaintenant } from "../lib/horloge";
import { arreterChrono, demarrerChrono, MATIERES_PP, usePlanningPlus, type PPExamen } from "../lib/planningPlus";
import { majuscule } from "../lib/temps";
import { Bouton, cx, EnTete, Panneau } from "../ui/base";
import { TableauPostIts } from "../widgets/postits";

const deux = (n: number) => String(n).padStart(2, "0");

function duree(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  return h ? `${h}:${deux(Math.floor((s % 3600) / 60))}:${deux(s % 60)}` : `${deux(Math.floor(s / 60))}:${deux(s % 60)}`;
}

const heures = (min: number) => (min >= 60 ? `${Math.floor(min / 60)} h ${deux(min % 60)}` : `${min} min`);

/** Prépa quand Planning Plus est réglé : la version Portal de Planning Plus (sans l'emploi du temps, déjà dans Agenda). */
export function PrepaPP() {
  const { data, erreur } = usePlanningPlus();
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);
  const examens: (PPExamen & { genre: string })[] = [
    ...(data?.ds ?? []).map((e) => ({ ...e, genre: "DS" })),
    ...(data?.kholles ?? []).map((e) => ({ ...e, genre: "Khôlle" })),
    ...(data?.cb ? [{ ...data.cb, genre: "Concours blanc" }] : []),
  ].sort((a, b) => a.start.localeCompare(b.start));

  const agir = (f: () => Promise<{ text?: string } | null>) => {
    setEnCours(true);
    f()
      .then((r) => setMessage(r?.text ?? ""))
      .catch((e: Error) => setMessage(e.message))
      .finally(() => setEnCours(false));
  };

  return (
    <div className="flex h-full flex-col gap-5">
      <EnTete
        titre="Prépa"
        sousTitre={erreur ? `Planning Plus : ${erreur}` : "Planning Plus : épreuves, session du soir, chrono et post-it"}
        actions={
          data && (
            <span className="capsule flex h-[56px] items-center gap-4 px-5 text-[18px] font-semibold">
              <span className="flex items-center gap-2">
                <Flame size={20} /> {data.streak} j
              </span>
              {data.weekWork && (
                <span className="texte-2">
                  {heures(data.weekWork.realMinutes)}
                  {data.weekWork.plannedMinutes ? ` / ${heures(data.weekWork.plannedMinutes)}` : ""} cette semaine
                </span>
              )}
            </span>
          )
        }
      />
      <div className="grid min-h-0 grow grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,0.95fr)] gap-5 portrait:grid-cols-1 portrait:grid-rows-[1fr_auto_1fr]">
        {/* À venir */}
        <Panneau className="defile flex min-h-0 flex-col gap-2 px-5 py-4">
          <span className="texte-2 titre-widget mb-1">À venir</span>
          {examens.map((e, i) => (
            <div key={e.genre + e.id} className={cx("flex items-center gap-4 rounded-[20px] px-4 py-3", i === 0 ? "bg-[rgba(27,42,92,0.9)]" : "creux")}>
              <span className="w-[62px] flex-none text-[26px] font-semibold tabular-nums">{e.daysLeft} j</span>
              <span className="flex min-w-0 flex-col">
                <span className="line-clamp-2 text-[20px] font-semibold leading-[25px]">
                  {e.genre} {e.subject ?? e.short}
                </span>
                <span className="texte-2 text-[17px] leading-[22px]">{e.countdownText}</span>
              </span>
            </div>
          ))}
          {data && !examens.length && <span className="texte-2 text-[20px]">Aucune épreuve à venir.</span>}
          {!data && !erreur && <span className="texte-2 text-[20px]">Chargement…</span>}
        </Panneau>

        {/* Chrono et post-it */}
        <div className="flex min-h-0 flex-col gap-5">
          <Chrono data={data?.focus} enCours={enCours} agir={agir} />
          <Panneau className="flex min-h-0 grow flex-col gap-3 px-5 py-4">
            <span className="texte-2 titre-widget">Post-it</span>
            <TableauPostIts max={8} colonnes={2} />
          </Panneau>
          {message && <span className="texte-2 text-[17px]">{message}</span>}
        </div>

        {/* Session du soir */}
        <div className="flex min-h-0 flex-col gap-5">
          <Panneau className="defile flex min-h-0 grow flex-col gap-2 px-5 py-4">
            <span className="texte-2 titre-widget mb-1">Ce soir</span>
            {data?.tonight ? (
              <>
                <span className="text-[20px] font-semibold">
                  {majuscule(data.tonight.mode)} · {data.tonight.startLabel} – {data.tonight.endLabel}
                </span>
                {data.tonight.items.map((it) => (
                  <div key={it.id} className="flex items-center gap-3 text-[19px]">
                    <span className="h-[12px] w-[12px] flex-none rounded-full" style={{ background: it.color ?? "#fff" }} />
                    <span className={cx("grow truncate", it.done && "texte-3 line-through")}>{it.label}</span>
                    <span className="texte-2 whitespace-nowrap tabular-nums">{it.minutes} min</span>
                    {it.done && <Check size={18} />}
                  </div>
                ))}
              </>
            ) : (
              <span className="texte-2 text-[20px]">Pas de session prévue ce soir.</span>
            )}
          </Panneau>
        </div>
      </div>
    </div>
  );
}

/** Chrono de travail de Planning Plus : il tourne ? on voit la matière et le temps ; sinon, on le lance. */
function Chrono({ data, enCours, agir }: { data?: { running: boolean; startedAt?: string; label?: string; color?: string | null }; enCours: boolean; agir: (f: () => Promise<{ text?: string } | null>) => void }) {
  const maintenant = useMaintenant("seconde");
  if (data?.running && data.startedAt)
    return (
      <Panneau className="flex flex-none items-center gap-5 px-5 py-4" testId="chrono">
        <span className="h-[14px] w-[14px] flex-none rounded-full" style={{ background: data.color ?? "#7EA2FF" }} />
        <span className="flex min-w-0 grow flex-col">
          <span className="texte-2 text-[17px]">Chrono en cours</span>
          <span className="truncate text-[21px] font-semibold">{data.label}</span>
        </span>
        <span className="flex-none text-[34px] font-semibold tabular-nums">{duree(maintenant.getTime() - new Date(data.startedAt).getTime())}</span>
        <Bouton icone={<Square size={18} fill="currentColor" />} onClick={() => agir(arreterChrono)} disabled={enCours} testId="arreter-chrono">
          Arrêter
        </Bouton>
      </Panneau>
    );
  return (
    <Panneau className="flex flex-none flex-col gap-3 px-5 py-4" testId="chrono">
      <span className="texte-2 flex items-center gap-2 text-[18px] font-semibold">
        <Timer size={20} /> Lancer une session de travail
      </span>
      <div className="flex flex-wrap gap-2">
        {MATIERES_PP.map((m) => (
          <button
            key={m.cle}
            disabled={enCours}
            onClick={() => agir(() => demarrerChrono(m.cle))}
            className="creux appui flex min-h-[56px] items-center gap-2 rounded-full px-4 text-[18px] font-semibold"
          >
            <Play size={16} fill="currentColor" /> {m.nom}
          </button>
        ))}
      </div>
    </Panneau>
  );
}
