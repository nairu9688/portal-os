import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useAgenda, useTaches } from "../lib/sources";
import { useMaintenant } from "../lib/horloge";
import { dateLongue, heure2, jourRelatif, majuscule } from "../lib/temps";
import { BoutonRond, cx, EnTete, Exemple, Panneau } from "../ui/base";

const DEBUT_H = 7;
const FIN_H = 22;
const PX_H = 58;

export function Agenda() {
  const maintenant = useMaintenant();
  const [decalage, setDecalage] = useState(0);
  const jour = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + decalage);
  const { data, erreur } = useAgenda(jour);
  const evs = (data?.evenements ?? []).filter((e) => !e.journee);
  const journees = (data?.evenements ?? []).filter((e) => e.journee);
  const ligneMaintenant = decalage === 0 ? (maintenant.getHours() + maintenant.getMinutes() / 60 - DEBUT_H) * PX_H : null;
  const defile = useRef<HTMLDivElement>(null);
  const premier = evs[0]?.debut.getHours();

  // Aujourd'hui : on montre l'heure actuelle ; un autre jour : le premier évènement.
  useEffect(() => {
    const cible = decalage === 0 ? (ligneMaintenant ?? 0) - 120 : premier != null ? (premier - DEBUT_H) * PX_H - 20 : 0;
    defile.current?.scrollTo({ top: Math.max(0, cible) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decalage, premier]);

  return (
    <div className="flex h-full flex-col gap-5">
      <EnTete
        titre="Agenda et tâches"
        sousTitre={data?.exemple ? "Exemple : ajoute l'adresse iCal de ton agenda dans les Réglages" : "Google Agenda"}
        actions={
          <>
            <BoutonRond label="Jour précédent" onClick={() => setDecalage((d) => d - 1)}>
              <ChevronLeft size={26} />
            </BoutonRond>
            <span className="w-[300px] text-center text-[22px] font-semibold">
              {majuscule(jourRelatif(jour, maintenant))}
              {Math.abs(decalage) > 1 ? "" : ` · ${dateLongue(jour).split(" ").slice(1).join(" ")}`}
            </span>
            <BoutonRond label="Jour suivant" onClick={() => setDecalage((d) => d + 1)}>
              <ChevronRight size={26} />
            </BoutonRond>
          </>
        }
      />
      <div className="flex min-h-0 grow gap-5 portrait:flex-col">
        <Panneau className="relative flex min-h-0 min-w-0 grow flex-col px-6 py-5">
          {journees.map((e) => (
            <div key={e.id} className="creux mb-3 rounded-[16px] px-4 py-2 text-[19px] font-semibold">
              {e.titre} · toute la journée
            </div>
          ))}
          <div ref={defile} className="defile relative min-h-0 grow pt-3">
            <div className="relative" style={{ height: (FIN_H - DEBUT_H) * PX_H }}>
              {Array.from({ length: FIN_H - DEBUT_H }, (_, i) => (
                <div key={i} className="absolute left-0 right-0 flex items-start gap-3 border-t border-white/10" style={{ top: i * PX_H }}>
                  <span className="texte-3 w-[64px] -translate-y-3 bg-transparent text-[17px] tabular-nums">{DEBUT_H + i}:00</span>
                </div>
              ))}
              {evs.map((e) => {
                const top = (e.debut.getHours() + e.debut.getMinutes() / 60 - DEBUT_H) * PX_H;
                const h = Math.max(PX_H * 0.8, ((e.fin.getTime() - e.debut.getTime()) / 3600000) * PX_H - 4);
                const encours = decalage === 0 && e.debut <= maintenant && e.fin > maintenant;
                return (
                  <div
                    key={e.id}
                    className={cx("absolute left-[76px] right-2 overflow-hidden rounded-[16px] border-l-4 px-4 py-2", encours ? "border-[#7EA2FF] bg-[rgba(27,42,92,0.92)]" : "border-white/50 bg-white/15")}
                    style={{ top: Math.max(0, top), height: h }}
                  >
                    <span className="block truncate text-[21px] font-semibold leading-[26px]">{e.titre}</span>
                    <span className="texte-2 block truncate text-[17px] leading-[22px]">
                      {heure2(e.debut)} – {heure2(e.fin)}
                      {e.lieu ? ` · ${e.lieu}` : ""}
                    </span>
                  </div>
                );
              })}
              {ligneMaintenant != null && ligneMaintenant > 0 && (
                <div className="absolute left-[64px] right-0 h-[2px] bg-[#FF6B6B]" style={{ top: ligneMaintenant }}>
                  <span className="absolute -left-[6px] -top-[5px] h-3 w-3 rounded-full bg-[#FF6B6B]" />
                </div>
              )}
            </div>
            {!evs.length && !journees.length && <p className="texte-2 absolute inset-x-0 top-1/3 text-center text-[22px]">{erreur ?? "Rien de prévu ce jour-là."}</p>}
          </div>
        </Panneau>
        <ListeTaches />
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
