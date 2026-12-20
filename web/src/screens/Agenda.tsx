import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useAgendaPeriode, useTaches } from "../lib/sources";
import { reglages } from "../lib/etat";
import type { Evenement } from "../lib/types";
import { useMaintenant } from "../lib/horloge";
import { heure2, jourRelatif, majuscule, MOIS } from "../lib/temps";
import { BoutonRond, cx, EnTete, Exemple, Panneau, Segments } from "../ui/base";

const DEBUT_H = 7;
const FIN_H = 23;
const PX_H = 58;
const JOURS_ABR = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];

type Vue = "jour" | "3jours" | "semaine";
const NB: Record<Vue, number> = { jour: 1, "3jours": 3, semaine: 7 };

const minuit = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const plusJours = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const memeJour = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/** Premier jour affiché : aujourd'hui (jour, 3 jours) ou le lundi de la semaine, puis décalé de `page` périodes. */
function debutPeriode(vue: Vue, page: number, maintenant: Date): Date {
  const auj = minuit(maintenant);
  if (vue === "semaine") {
    const lundi = plusJours(auj, -((auj.getDay() + 6) % 7));
    return plusJours(lundi, page * 7);
  }
  return plusJours(auj, page * NB[vue]);
}

function titrePeriode(vue: Vue, debut: Date, maintenant: Date): string {
  const fin = plusJours(debut, NB[vue] - 1);
  if (vue === "jour") return `${majuscule(jourRelatif(debut, maintenant))} · ${debut.getDate()} ${MOIS[debut.getMonth()]}`;
  const memeMois = debut.getMonth() === fin.getMonth();
  const a = memeMois ? `${debut.getDate()}` : `${debut.getDate()} ${MOIS[debut.getMonth()]}`;
  const prefixe = vue === "semaine" ? "Semaine du " : "";
  return vue === "semaine" ? `${prefixe}${debut.getDate()} ${MOIS[debut.getMonth()]}` : `${a} – ${fin.getDate()} ${MOIS[fin.getMonth()]}`;
}

/** Répartit les évènements qui se chevauchent en colonnes, côte à côte. */
function colonnes(evs: Evenement[]): { e: Evenement; col: number; nb: number }[] {
  const res: { e: Evenement; col: number; nb: number }[] = [];
  let groupe: { e: Evenement; col: number }[] = [];
  let finGroupe = 0;
  const vider = () => {
    const nb = Math.max(1, ...groupe.map((g) => g.col + 1));
    groupe.forEach((g) => res.push({ ...g, nb }));
    groupe = [];
  };
  for (const e of evs) {
    if (groupe.length && e.debut.getTime() >= finGroupe) vider();
    const occupees = groupe.filter((g) => g.e.fin.getTime() > e.debut.getTime()).map((g) => g.col);
    let col = 0;
    while (occupees.includes(col)) col++;
    groupe.push({ e, col });
    finGroupe = Math.max(finGroupe, e.fin.getTime());
  }
  vider();
  return res;
}

export function Agenda() {
  const maintenant = useMaintenant();
  const r = reglages.use();
  const vue = r.agendaVue;
  const [page, setPage] = useState(0);
  const debut = debutPeriode(vue, page, maintenant);
  const jours = Array.from({ length: NB[vue] }, (_, i) => plusJours(debut, i));
  const { evenements, exemple, erreur } = useAgendaPeriode(debut, NB[vue]);
  const defile = useRef<HTMLDivElement>(null);
  const aujourdhuiVisible = jours.some((j) => memeJour(j, maintenant));
  const ligneMaintenant = aujourdhuiVisible ? (maintenant.getHours() + maintenant.getMinutes() / 60 - DEBUT_H) * PX_H : null;
  const premier = evenements.find((e) => !e.journee)?.debut.getHours();

  useEffect(() => {
    const cible = ligneMaintenant != null ? ligneMaintenant - 120 : premier != null ? (premier - DEBUT_H) * PX_H - 20 : 0;
    defile.current?.scrollTo({ top: Math.max(0, cible) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, vue, premier]);

  const choisirVue = (v: Vue) => {
    reglages.set((x) => ({ ...x, agendaVue: v }));
    setPage(0);
  };
  const semaine = vue === "semaine";

  return (
    <div className="flex h-full flex-col gap-5">
      <EnTete
        titre="Agenda et tâches"
        sousTitre={exemple ? "Exemple : ajoute l'adresse iCal de ton agenda dans les Réglages" : "Google Agenda"}
        actions={
          <>
            <Segments
              taille="compact"
              options={[
                { valeur: "jour", libelle: "Jour" },
                { valeur: "3jours", libelle: "3 jours" },
                { valeur: "semaine", libelle: "Semaine" },
              ]}
              valeur={vue}
              onChange={choisirVue}
            />
            <BoutonRond label="Période précédente" onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft size={26} />
            </BoutonRond>
            <button
              className={cx("appui min-h-[56px] min-w-[220px] px-2 text-center text-[21px] font-semibold portrait:min-w-[170px]", page !== 0 && "underline-offset-4")}
              onClick={() => setPage(0)}
              title="Revenir à aujourd'hui"
              data-testid="periode"
            >
              {titrePeriode(vue, debut, maintenant)}
            </button>
            <BoutonRond label="Période suivante" onClick={() => setPage((p) => p + 1)}>
              <ChevronRight size={26} />
            </BoutonRond>
          </>
        }
      />
      <div className="flex min-h-0 grow gap-5 portrait:flex-col">
        <Panneau className="relative flex min-h-0 min-w-0 grow flex-col px-5 py-4">
          {/* En-têtes des jours et évènements « toute la journée » */}
          <div className="flex flex-none pl-[60px]">
            {jours.map((j) => {
              const auj = memeJour(j, maintenant);
              const journees = evenements.filter((e) => e.journee && memeJour(e.debut, j));
              return (
                <div key={j.toDateString()} className="flex min-w-0 flex-1 flex-col gap-1 px-1 pb-2">
                  {vue !== "jour" && (
                    <span className={cx("self-start rounded-full px-3 py-1 text-[18px] font-semibold", auj ? "bg-white text-encre" : "texte-2")}>
                      {JOURS_ABR[j.getDay()]} {j.getDate()}
                    </span>
                  )}
                  {journees.map((e) => (
                    <span key={e.id} className="creux truncate rounded-[12px] px-2 py-1 text-[17px] font-semibold">
                      {e.titre}
                    </span>
                  ))}
                </div>
              );
            })}
          </div>
          <div ref={defile} className="defile relative min-h-0 grow pt-3">
            <div className="relative" style={{ height: (FIN_H - DEBUT_H) * PX_H }}>
              {Array.from({ length: FIN_H - DEBUT_H }, (_, i) => (
                <div key={i} className="absolute left-0 right-0 flex items-start border-t border-white/10" style={{ top: i * PX_H }}>
                  <span className="texte-3 w-[56px] -translate-y-3 text-[17px] tabular-nums">{DEBUT_H + i}:00</span>
                </div>
              ))}
              <div className="absolute inset-y-0 left-[60px] right-0 flex">
                {jours.map((j) => {
                  const evs = colonnes(evenements.filter((e) => !e.journee && memeJour(e.debut, j)));
                  return (
                    <div key={j.toDateString()} className="relative min-w-0 flex-1 border-l border-white/[0.06]">
                      {evs.map(({ e, col, nb }) => {
                        const top = (e.debut.getHours() + e.debut.getMinutes() / 60 - DEBUT_H) * PX_H;
                        const h = Math.max(PX_H * 0.75, ((e.fin.getTime() - e.debut.getTime()) / 3600000) * PX_H - 4);
                        const encours = e.debut <= maintenant && e.fin > maintenant;
                        const etroit = semaine || nb > 1;
                        return (
                          <div
                            key={e.id}
                            className={cx(
                              "absolute overflow-hidden rounded-[14px] border-l-4",
                              etroit ? "px-2 py-1" : "px-4 py-2",
                              encours ? "border-[#7EA2FF] bg-[rgba(27,42,92,0.92)]" : "border-white/50 bg-white/15",
                            )}
                            style={{ top: Math.max(0, top), height: h, left: `calc(${(col / nb) * 100}% + 3px)`, width: `calc(${100 / nb}% - 6px)` }}
                          >
                            <span className={cx("block font-semibold", etroit ? "line-clamp-2 text-[17px] leading-[21px]" : "truncate text-[21px] leading-[26px]")}>{e.titre}</span>
                            <span className="texte-2 block truncate text-[17px] leading-[22px]">
                              {heure2(e.debut)}
                              {!etroit && ` – ${heure2(e.fin)}`}
                              {!etroit && e.lieu ? ` · ${e.lieu}` : ""}
                            </span>
                          </div>
                        );
                      })}
                      {memeJour(j, maintenant) && ligneMaintenant != null && ligneMaintenant > 0 && (
                        <div className="absolute left-0 right-0 h-[2px] bg-[#FF6B6B]" style={{ top: ligneMaintenant }}>
                          <span className="absolute -left-[6px] -top-[5px] h-3 w-3 rounded-full bg-[#FF6B6B]" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            {!evenements.length && <p className="texte-2 absolute inset-x-0 top-1/3 text-center text-[22px]">{erreur ?? "Rien de prévu sur cette période."}</p>}
          </div>
        </Panneau>
        {!semaine && <ListeTaches />}
      </div>
    </div>
  );
}

function ListeTaches() {
  const t = useTaches();
  const liste = t.liste;
  const [nouvelle, setNouvelle] = useState("");
  const [erreur, setErreur] = useState("");
  const ajouter = () => {
    if (!nouvelle.trim()) return;
    t.ajouter(nouvelle.trim()).then(
      () => setErreur(""),
      (e: Error) => setErreur(e.message),
    );
    setNouvelle("");
  };
  const triees = [...liste.filter((t) => !t.faite), ...liste.filter((t) => t.faite)];
  return (
    <Panneau className="flex w-[460px] flex-none flex-col gap-3 px-6 py-5 portrait:h-[330px] portrait:w-full">
      <div className="flex items-center justify-between">
        <span className="titre-widget">{t.source === "planning-plus" ? "Devoirs" : "Tâches"}</span>
        <Exemple visible={t.source === "local"} />
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          ajouter();
        }}
      >
        <input className="champ" placeholder={t.source === "planning-plus" ? "Nouveau devoir" : "Nouvelle tâche"} value={nouvelle} onChange={(e) => setNouvelle(e.target.value)} />
        <BoutonRond label="Ajouter la tâche" plein onClick={ajouter}>
          <Plus size={26} />
        </BoutonRond>
      </form>
      <div className="defile flex min-h-0 grow flex-col">
        {triees.map((x) => (
          <div key={x.id} className="flex min-h-[60px] items-center gap-4 border-b border-white/10">
            <button aria-label={x.faite ? "Marquer à faire" : "Marquer comme faite"} onClick={() => t.basculer(x.id)} className="cible flex items-center justify-center">
              <span className={cx("flex h-[30px] w-[30px] items-center justify-center rounded-full border-2", x.faite ? "border-[#4A8CFF] bg-[#4A8CFF]" : "border-white/80")}>
                {x.faite && <Check size={18} strokeWidth={3} />}
              </span>
            </button>
            <span className="flex min-w-0 grow flex-col">
              <span className={cx("text-[21px] font-medium", x.faite && "texte-3 line-through")}>{x.titre}</span>
              {x.detail && <span className="texte-2 truncate text-[17px]">{x.detail}</span>}
            </span>
            {t.supprimer && (
              <button aria-label="Supprimer" className="cible texte-3 flex items-center justify-center" onClick={() => t.supprimer!(x.id)}>
                <Trash2 size={22} strokeWidth={1.75} />
              </button>
            )}
          </div>
        ))}
        {!triees.length && <p className="texte-2 py-4 text-[20px]">{t.source === "planning-plus" ? "Aucun devoir à faire" : "Aucune tâche"}</p>}
      </div>
      {erreur && <p className="text-[17px] text-[#FFB4A8]">{erreur}</p>}
      <p className="texte-3 text-[17px] leading-[22px]">
        {t.source === "planning-plus" ? "Devoirs de Planning Plus, synchronisés avec Google Tasks." : "Tâches locales. Règle Planning Plus pour voir tes devoirs et Google Tasks."}
      </p>
    </Panneau>
  );
}
