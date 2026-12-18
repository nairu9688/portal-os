import type { ReactNode } from "react";
import { Check, Pause, Play, RotateCcw } from "lucide-react";
import type { WidgetProps } from "./types";
import { epreuves, taches } from "../lib/etat";
import { useMaintenant } from "../lib/horloge";
import { dureeTexte, heure2, jourRelatif, restant } from "../lib/temps";
import { dateEpreuve, prochainesEpreuves, useAgenda, useAnki } from "../lib/sources";
import { useMinuteur, minuteur } from "../lib/pomodoro";
import { ouvrir } from "../lib/apps";
import { ANKIDROID } from "../data/apps";
import { BoutonRond, cx, Exemple } from "../ui/base";
import type { Epreuve } from "../lib/types";

/** « de maths », « d'anglais », « d'économie » */
export function deMatiere(m: string) {
  const x = m.trim().toLowerCase();
  return /^[aeiouyéèêàâîôûh]/.test(x) ? `d'${x}` : `de ${x}`;
}

export function nomEpreuve(e: Epreuve) {
  return `${e.type} ${deMatiere(e.matiere)}`;
}

/* ---------------- Compte à rebours ---------------- */

export function CompteARebours({ taille }: WidgetProps) {
  const maintenant = useMaintenant();
  const liste = prochainesEpreuves(epreuves.use(), maintenant);
  const e = liste[0];
  if (!e)
    return (
      <div className="flex h-full flex-col justify-between">
        <span className="titre-widget">Prochain DS</span>
        <span className="text-[22px] font-semibold">Rien de prévu</span>
      </div>
    );
  const d = dateEpreuve(e);
  const r = restant(d, maintenant);
  const fin = new Date(d.getTime() + e.dureeMin * 60000);
  const quand = r.passe ? `jusqu'à ${heure2(fin)}` : `${jourRelatif(d, maintenant) === "aujourd'hui" ? "à" : jourRelatif(d, maintenant) + " à"} ${heure2(d)}`;
  const detail = `${quand}${e.lieu ? " · " + e.lieu : ""}`;
  return (
    <div className="flex h-full flex-col justify-between">
      <span className="titre-widget">{nomEpreuve(e).replace(/^./, (c) => c.toUpperCase())}</span>
      <div className={cx("flex", taille === "petit" ? "flex-col" : "items-end justify-between gap-6")}>
        <div className="flex flex-col">
          <span className={cx("font-semibold tracking-[-0.033em] tabular-nums", r.passe ? "text-[48px] leading-[56px]" : "text-[60px] leading-[62px]")}>{r.valeur}</span>
          <span className="text-[19px] font-medium leading-[24px] opacity-85">{detail}</span>
        </div>
        {taille !== "petit" && (
          <div className="flex min-w-0 flex-col gap-2 text-right">
            {liste.slice(1, 3).map((x) => (
              <span key={x.id} className="truncate text-[19px] leading-[24px] opacity-85">
                {nomEpreuve(x)} · {jourRelatif(dateEpreuve(x), maintenant)}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- Agenda du jour ---------------- */

export function Agenda({ taille }: WidgetProps) {
  const maintenant = useMaintenant();
  const { data, erreur } = useAgenda();
  const evs = data?.evenements ?? [];
  // Mise en avant : l'évènement en cours, sinon le prochain.
  const focus = evs.find((e) => e.fin > maintenant)?.id;

  if (taille === "grand")
    return (
      <div className="flex h-full flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="texte-2 titre-widget">Aujourd'hui</span>
          <Exemple visible={!!data?.exemple} />
        </div>
        <div className="defile flex flex-col gap-3">
          {evs.map((e) => (
            <div key={e.id} className={cx("flex flex-col rounded-[18px] border-l-4 px-4 py-2", e.id === focus ? "border-[#7EA2FF] bg-[rgba(27,42,92,0.85)]" : "border-white/40")}>
              <span className="texte-2 text-[17px] leading-[22px]">
                {e.journee ? "Toute la journée" : `${heure2(e.debut)} – ${heure2(e.fin)}`}
                {e.lieu ? " · " + e.lieu : ""}
              </span>
              <span className="text-[22px] font-semibold leading-[28px]">{e.titre}</span>
            </div>
          ))}
          {!evs.length && <span className="texte-2 text-[20px]">{erreur ?? "Rien à l'agenda."}</span>}
        </div>
      </div>
    );

  const visibles = evs.length <= 4 ? evs : evs.slice(Math.max(0, Math.min(evs.findIndex((e) => e.id === focus), evs.length - 4)), undefined).slice(0, 4);
  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="titre-widget" style={{ opacity: 0.75 }}>
          Aujourd'hui
        </span>
        <Exemple visible={!!data?.exemple} />
      </div>
      {visibles.map((e) => {
        const actif = e.id === focus;
        const duree = Math.round((e.fin.getTime() - e.debut.getTime()) / 60000);
        return (
          <div key={e.id} className={cx("-mx-3 flex items-center gap-4 rounded-[20px] px-3", actif ? "bg-[rgba(27,42,92,0.85)] py-2" : "py-[2px]")}>
            <span className={cx("w-[72px] flex-none text-[20px] leading-[26px] tabular-nums", actif ? "font-bold" : "font-semibold opacity-65")}>
              {e.journee ? "Jour" : heure(e.debut)}
            </span>
            <span className={cx("truncate text-[22px] leading-[28px]", actif ? "font-bold" : "font-semibold")}>
              {e.titre}
              {actif && duree >= 120 ? ` · ${dureeTexte(duree)}` : ""}
            </span>
          </div>
        );
      })}
      {!evs.length && <span className="texte-2 text-[20px]">{erreur ?? "Rien à l'agenda aujourd'hui."}</span>}
    </div>
  );
}

function heure(d: Date) {
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/* ---------------- Tâches ---------------- */

export function Taches({ taille, apercu }: WidgetProps) {
  const liste = taches.use();
  const restantes = liste.filter((t) => !t.faite);
  if (taille === "petit")
    return (
      <div className="flex h-full flex-col justify-between">
        <span className="texte-2 titre-widget">Tâches</span>
        <span className="text-[76px] font-semibold leading-[76px]">{restantes.length}</span>
        <span className="truncate text-[19px] font-medium">{restantes[0]?.titre ?? "Tout est fait"}</span>
      </div>
    );
  return (
    <div className="flex h-full flex-col gap-2">
      <span className="texte-2 titre-widget mb-1">Tâches</span>
      <div className="defile flex flex-col">
        {[...restantes, ...liste.filter((t) => t.faite)].slice(0, taille === "grand" ? 10 : 4).map((t) => (
          <button
            key={t.id}
            disabled={apercu}
            onClick={(e) => {
              e.stopPropagation();
              taches.set((l) => l.map((x) => (x.id === t.id ? { ...x, faite: !x.faite } : x)));
            }}
            className="flex min-h-[48px] items-center gap-4 text-left"
          >
            <span className={cx("flex h-[26px] w-[26px] flex-none items-center justify-center rounded-full border-2", t.faite ? "border-[#4A8CFF] bg-[#4A8CFF]" : "border-white/80")}>
              {t.faite && <Check size={16} strokeWidth={3} />}
            </span>
            <span className={cx("truncate text-[21px] font-medium", t.faite && "texte-3 line-through")}>{t.titre}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Anki ---------------- */

export function Anki({ taille, apercu }: WidgetProps) {
  const { data, erreur } = useAnki();
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex items-center justify-between">
        <span className="titre-widget">Révisions Anki</span>
        <Exemple visible={!!data?.exemple} />
      </div>
      {data ? (
        <div className={cx("flex", taille === "petit" ? "flex-col" : "items-end justify-between")}>
          <div className="flex flex-col">
            <span className="text-[76px] font-semibold leading-[76px] tabular-nums">{data.dues}</span>
            <span className="text-[19px] font-medium opacity-85">cartes · série {data.serie} j</span>
          </div>
          {taille !== "petit" && (
            <div className="flex flex-col items-end gap-3">
              <span className="text-[19px] opacity-85">{data.nouvelles} nouvelles</span>
              <button
                disabled={apercu}
                onClick={(e) => {
                  e.stopPropagation();
                  ouvrir(ANKIDROID);
                }}
                className="appui cible rounded-full bg-white px-6 text-[18px] font-semibold text-[#3D2F9E]"
              >
                Réviser
              </button>
            </div>
          )}
        </div>
      ) : (
        <span className="text-[20px] opacity-85">{erreur ? "AnkiConnect injoignable" : "Chargement…"}</span>
      )}
    </div>
  );
}

/* ---------------- Pomodoro ---------------- */

export function Anneau({ part, taille, epaisseur = 10, children }: { part: number; taille: number; epaisseur?: number; children?: ReactNode }) {
  const r = (taille - epaisseur) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative flex-none" style={{ width: taille, height: taille }}>
      <svg width={taille} height={taille} className="-rotate-90">
        <circle cx={taille / 2} cy={taille / 2} r={r} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={epaisseur} />
        <circle
          cx={taille / 2}
          cy={taille / 2}
          r={r}
          fill="none"
          stroke="white"
          strokeWidth={epaisseur}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - part)}
          style={{ transition: "stroke-dashoffset 0.3s linear" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}

export function Pomodoro({ taille, apercu }: WidgetProps) {
  const m = useMinuteur();
  const min = Math.floor(m.reste / 60000);
  const sec = Math.floor((m.reste % 60000) / 1000);
  const temps = `${min}:${String(sec).padStart(2, "0")}`;
  const commandes = (
    <div className="flex gap-3">
      <BoutonRond label={m.enMarche ? "Pause" : "Démarrer"} plein onClick={() => !apercu && minuteur.basculer()}>
        {m.enMarche ? <Pause size={24} /> : <Play size={24} />}
      </BoutonRond>
      <BoutonRond label="Recommencer" onClick={() => !apercu && minuteur.reinitialiser()}>
        <RotateCcw size={22} strokeWidth={1.75} />
      </BoutonRond>
    </div>
  );
  if (taille === "petit")
    return (
      <div className="flex h-full flex-col items-center justify-between">
        <span className="titre-widget self-start">{m.phase === "travail" ? "Pomodoro" : "Pause"}</span>
        <Anneau part={1 - m.reste / m.total} taille={140} epaisseur={9}>
          <span className="text-[34px] font-semibold tabular-nums">{temps}</span>
        </Anneau>
        {commandes}
      </div>
    );
  return (
    <div className="flex h-full items-center gap-8">
      <Anneau part={1 - m.reste / m.total} taille={190}>
        <span className="text-[52px] font-semibold tabular-nums">{temps}</span>
        <span className="texte-2 text-[18px]">{m.phase === "travail" ? "Concentration" : "Pause"}</span>
      </Anneau>
      <div className="flex flex-col gap-4">
        <span className="titre-widget">Pomodoro</span>
        <span className="texte-2 text-[20px]">Séance de 25 min, puis 5 min de pause.</span>
        {commandes}
      </div>
    </div>
  );
}
