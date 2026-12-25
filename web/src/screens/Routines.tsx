import { useState } from "react";

import { ChevronDown, ChevronUp, Minus, Play, Plus, Sunrise, Trash2, X } from "lucide-react";
import { routines } from "../lib/etat";
import { prochaineOccurrence } from "../lib/actions";
import { lancerSuite, nomEtape } from "../lib/enchainement";
import { raccourcisMusique } from "../lib/musique";
import { essayerReveil } from "../lib/reveil";
import { CATALOGUE } from "../lib/rtve";
import { useApps } from "../lib/apps";
import { useMaintenant } from "../lib/horloge";
import { heure2, JOURS_COURTS, jourRelatif } from "../lib/temps";
import { uid } from "../lib/store";
import type { ActionRoutine, Routine } from "../lib/types";
import { Bouton, BoutonRond, cx, EnTete, Interrupteur, Panneau } from "../ui/base";

/** Ce qu'on peut ajouter, dans l'ordre du menu. Chaque choix est prêt à l'emploi. */
const AJOUTS: { nom: string; groupe: "À écouter et regarder" | "Actions"; action: ActionRoutine }[] = [
  { nom: "Daily Brief audio · Français", groupe: "À écouter et regarder", action: { type: "brief-audio", langue: "fr" } },
  { nom: "Daily Brief audio · English", groupe: "À écouter et regarder", action: { type: "brief-audio", langue: "en" } },
  { nom: "Daily Brief audio · Español", groupe: "À écouter et regarder", action: { type: "brief-audio", langue: "es" } },
  { nom: "Journal espagnol", groupe: "À écouter et regarder", action: { type: "journal", programme: "dernier" } },
  { nom: "24 Horas en direct", groupe: "À écouter et regarder", action: { type: "direct-24h" } },
  { nom: "Playlist", groupe: "À écouter et regarder", action: { type: "playlist", id: "", minutes: 0 } },
  { nom: "Écran Daily Brief", groupe: "Actions", action: { type: "daily-brief" } },
  { nom: "Mode nuit", groupe: "Actions", action: { type: "mode-nuit" } },
  { nom: "Sortir du mode nuit", groupe: "Actions", action: { type: "reveil" } },
  { nom: "Prise connectée", groupe: "Actions", action: { type: "prise", cible: "", etat: "on" } },
  { nom: "Ouvrir une app", groupe: "Actions", action: { type: "ouvrir-app", cible: "" } },
];

const REVEIL_PAR_DEFAUT = { aube: 20, volume: 0.6, carillon: true };

function decalerHeure(h: string, minutes: number) {
  const [hh, mm] = h.split(":").map(Number);
  const t = (((hh * 60 + mm + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

function Puces<T extends string | number>({ options, valeur, onChange, label }: { options: [T, string][]; valeur: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
      {options.map(([v, nom]) => (
        <button key={v} aria-pressed={v === valeur} onClick={() => onChange(v)} className={cx("appui min-h-[56px] rounded-full px-5 text-[18px] font-semibold", v === valeur ? "bg-white text-encre" : "creux")}>
          {nom}
        </button>
      ))}
    </div>
  );
}

/** Options propres à un élément (quel journal, quelle playlist…). */
function Options({ a, onChange }: { a: ActionRoutine; onChange: (a: ActionRoutine) => void }) {
  const apps = useApps();
  const playlists = raccourcisMusique.use();
  switch (a.type) {
    case "journal":
      return (
        <select className="champ" value={a.programme} aria-label="Journal" onChange={(e) => onChange({ ...a, programme: e.target.value })}>
          <option value="dernier" className="text-black">Le plus récent</option>
          {CATALOGUE.map((c) => (
            <option key={c.id} value={c.id} className="text-black">{c.nom}</option>
          ))}
        </select>
      );
    case "playlist":
      return (
        <div className="flex flex-col gap-3">
          <Puces label="Playlist" options={playlists.map((p) => [p.id, p.titreExact ?? p.nom])} valeur={a.id} onChange={(id) => onChange({ ...a, id })} />
          <Puces label="Durée" options={[[0, "Sans fin"], [10, "10 min"], [20, "20 min"], [30, "30 min"]]} valeur={a.minutes} onChange={(minutes) => onChange({ ...a, minutes })} />
        </div>
      );
    case "ouvrir-app":
    case "podcast":
      return (
        <select className="champ" value={a.cible} aria-label="App" onChange={(e) => onChange({ ...a, cible: e.target.value })}>
          <option value="" className="text-black">Choisir une app…</option>
          {apps.map((x) => (
            <option key={x.package} value={x.package} className="text-black">{x.label}</option>
          ))}
        </select>
      );
    case "prise":
      return <Puces label="Prise" options={[["on", "Allumer"], ["off", "Éteindre"]]} valeur={a.etat} onChange={(etat) => onChange({ ...a, etat })} />;
    default:
      return null;
  }
}

function Editeur({ routine, onChange }: { routine: Routine; onChange: (r: Routine) => void }) {
  const [menu, setMenu] = useState(false);
  const { actions, reveil } = routine;
  const majActions = (l: ActionRoutine[]) => onChange({ ...routine, actions: l });
  const deplacer = (i: number, sens: -1 | 1) => {
    const l = [...actions];
    [l[i], l[i + sens]] = [l[i + sens], l[i]];
    majActions(l);
  };
  const majReveil = (p: Partial<typeof REVEIL_PAR_DEFAUT>) => {
    const r = { ...reveil!, ...p };
    onChange({ ...routine, reveil: r, avance: r.aube });
  };
  // Un élément sans fin bloque ceux qui suivent : on le dit.
  const sansFin = actions.findIndex((a, i) => i < actions.length - 1 && (a.type === "direct-24h" || (a.type === "playlist" && !a.minutes)));
  return (
    <div className="defile flex h-full flex-col gap-5 pr-1" data-testid="editeur-routine">
      <div className="flex gap-3">
        <input className="champ text-[24px] font-semibold" value={routine.nom} onChange={(e) => onChange({ ...routine, nom: e.target.value })} aria-label="Nom de la routine" />
        <Bouton icone={<Play size={20} />} onClick={() => (reveil ? essayerReveil(routine) : lancerSuite(actions, routine.nom))} testId="essayer-routine">
          Essayer
        </Bouton>
        <Bouton icone={<Trash2 size={20} />} label="Supprimer la routine" className="!px-4" onClick={() => routines.set((l) => l.filter((x) => x.id !== routine.id))} />
      </div>

      <div className="flex items-center gap-3 portrait:flex-wrap">
        {([[-60, "1 h"], [-5, "5 min"]] as const).map(([m, l]) => (
          <Bouton key={l} variante="creux" icone={<Minus size={20} />} onClick={() => onChange({ ...routine, heure: decalerHeure(routine.heure, m) })} className="!px-4">
            {l}
          </Bouton>
        ))}
        <span className="w-[150px] text-center text-[48px] font-semibold tabular-nums" aria-label="Heure" data-testid="heure-routine">
          {routine.heure}
        </span>
        {([[5, "5 min"], [60, "1 h"]] as const).map(([m, l]) => (
          <Bouton key={l} variante="creux" icone={<Plus size={20} />} onClick={() => onChange({ ...routine, heure: decalerHeure(routine.heure, m) })} className="!px-4">
            {l}
          </Bouton>
        ))}
      </div>

      <div className="flex gap-2" role="group" aria-label="Jours">
        {JOURS_COURTS.map((j, i) => {
          const n = i + 1;
          const actif = routine.jours.includes(n);
          return (
            <button
              key={n}
              aria-pressed={actif}
              onClick={() => onChange({ ...routine, jours: actif ? routine.jours.filter((x) => x !== n) : [...routine.jours, n].sort() })}
              className={cx("appui h-[56px] w-[56px] rounded-full text-[20px] font-semibold", actif ? "bg-white text-encre" : "creux")}
            >
              {j}
            </button>
          );
        })}
      </div>

      <div className="creux flex flex-col gap-4 rounded-[26px] p-5">
        <div className="flex items-center gap-4">
          <Sunrise size={28} strokeWidth={1.75} className="flex-none" />
          <span className="flex grow flex-col">
            <span className="text-[21px] font-semibold leading-[27px]">Réveil soleil</span>
            <span className="texte-2 text-[17px] leading-[22px]">L'écran s'éclaire peu à peu avant l'heure, puis le son monte doucement</span>
          </span>
          <Interrupteur
            label="Réveil soleil"
            actif={!!reveil}
            onChange={(v) => onChange(v ? { ...routine, reveil: REVEIL_PAR_DEFAUT, avance: REVEIL_PAR_DEFAUT.aube } : { ...routine, reveil: undefined, avance: 0 })}
          />
        </div>
        {reveil && (
          <>
            <span className="texte-2 text-[18px]">Lever de soleil</span>
            <Puces label="Lever de soleil" options={[[0, "Aucun"], [10, "10 min"], [20, "20 min"], [30, "30 min"]]} valeur={reveil.aube} onChange={(aube) => majReveil({ aube })} />
            <span className="texte-2 text-[18px]">Volume</span>
            <Puces label="Volume du réveil" options={[[0.35, "Doux"], [0.6, "Moyen"], [0.85, "Fort"]]} valeur={reveil.volume} onChange={(volume) => majReveil({ volume })} />
            <div className="flex items-center gap-4">
              <span className="flex grow flex-col">
                <span className="text-[20px] font-semibold">Carillon d'abord</span>
                <span className="texte-2 text-[17px] leading-[22px]">Il sonne jusqu'à ce que tu te lèves, puis la suite démarre</span>
              </span>
              <Interrupteur label="Carillon d'abord" actif={reveil.carillon} onChange={(carillon) => majReveil({ carillon })} />
            </div>
          </>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <span className="text-[21px] font-semibold">{reveil ? "Puis, à la suite" : "À la suite"}</span>
        {!actions.length && <span className="texte-2 text-[19px]">{reveil ? "Rien : seulement le carillon." : "Ajoute au moins un élément."}</span>}
        {actions.map((a, i) => (
          <div key={i} className="creux flex flex-col gap-3 rounded-[24px] p-3 pl-5" data-testid={`etape-${i}`}>
            <div className="flex items-center gap-2">
              <span className="texte-2 w-[30px] text-[20px] font-semibold tabular-nums">{i + 1}</span>
              <span className="min-w-0 grow truncate text-[21px] font-semibold">{nomEtape(a)}</span>
              {i > 0 && (
                <BoutonRond label={`Monter ${nomEtape(a)}`} onClick={() => deplacer(i, -1)}>
                  <ChevronUp size={24} />
                </BoutonRond>
              )}
              {i < actions.length - 1 && (
                <BoutonRond label={`Descendre ${nomEtape(a)}`} onClick={() => deplacer(i, 1)}>
                  <ChevronDown size={24} />
                </BoutonRond>
              )}
              <BoutonRond label={`Retirer ${nomEtape(a)}`} onClick={() => majActions(actions.filter((_, k) => k !== i))}>
                <X size={24} strokeWidth={1.75} />
              </BoutonRond>
            </div>
            <Options a={a} onChange={(x) => majActions(actions.map((y, k) => (k === i ? x : y)))} />
          </div>
        ))}
        {sansFin >= 0 && <span className="text-[18px] leading-[24px] text-[#FFD08A]">« {nomEtape(actions[sansFin])} » ne s'arrête pas : ce qui suit ne se lancera pas.</span>}
        {menu ? (
          <div className="creux flex flex-col gap-3 rounded-[24px] p-4" data-testid="menu-ajout">
            {(["À écouter et regarder", "Actions"] as const).map((g) => (
              <div key={g} className="flex flex-col gap-2">
                <span className="texte-2 px-1 text-[18px]">{g}</span>
                <div className="flex flex-wrap gap-2">
                  {AJOUTS.filter((x) => x.groupe === g).map((x) => (
                    <button
                      key={x.nom}
                      onClick={() => {
                        const premiere = raccourcisMusique.get()[0]?.id ?? "";
                        majActions([...actions, x.action.type === "playlist" ? { ...x.action, id: premiere } : x.action]);
                        setMenu(false);
                      }}
                      className="appui capsule min-h-[56px] px-5 text-[18px] font-semibold"
                    >
                      {x.nom}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Bouton icone={<Plus size={22} />} onClick={() => setMenu(true)} testId="ajouter-etape" className="self-start">
            Ajouter un élément
          </Bouton>
        )}
      </div>
    </div>
  );
}

export function Routines() {
  const maintenant = useMaintenant();
  const liste = routines.use();
  const [selection, setSelection] = useState<string | null>(liste[0]?.id ?? null);
  const courante = liste.find((r) => r.id === selection);
  const maj = (r: Routine) => routines.set((l) => l.map((x) => (x.id === r.id ? r : x)));
  const creer = (p: Pick<Routine, "nom" | "heure" | "actions" | "reveil" | "avance">) => {
    const r: Routine = { id: uid(), jours: [1, 2, 3, 4, 5], active: true, ...p };
    routines.set((l) => [...l, r]);
    setSelection(r.id);
  };

  return (
    <div className="flex h-full flex-col gap-5">
      <EnTete
        titre="Routines"
        sousTitre="Réveils et suites d'éléments à heure fixe"
        actions={
          <>
            <Bouton icone={<Sunrise size={22} strokeWidth={1.75} />} testId="nouveau-reveil" onClick={() => creer({ nom: "Réveil", heure: "07:00", actions: [{ type: "brief-audio", langue: "fr" }], reveil: REVEIL_PAR_DEFAUT, avance: REVEIL_PAR_DEFAUT.aube })}>
              Nouveau réveil
            </Bouton>
            <Bouton icone={<Plus size={22} />} testId="nouvelle-routine" onClick={() => creer({ nom: "Nouvelle routine", heure: "08:00", actions: [{ type: "daily-brief" }] })}>
              Nouvelle routine
            </Bouton>
          </>
        }
      />
      <div className="flex min-h-0 grow gap-5 portrait:flex-col">
        <Panneau className="defile flex w-[520px] flex-none flex-col gap-2 p-4 portrait:h-[360px] portrait:w-full">
          {[...liste]
            .sort((a, b) => a.heure.localeCompare(b.heure))
            .map((r) => {
              const q = prochaineOccurrence(r, maintenant);
              return (
                <div
                  key={r.id}
                  onClick={() => setSelection(r.id)}
                  className={cx("appui flex cursor-pointer items-center gap-4 rounded-[22px] px-4 py-3", r.id === selection ? "bg-white/20" : "")}
                >
                  <span className={cx("w-[86px] text-[28px] font-semibold tabular-nums", !r.active && "texte-3")}>{r.heure}</span>
                  <div className="flex min-w-0 grow flex-col">
                    <span className="flex items-center gap-2 truncate text-[21px] font-semibold">
                      {r.reveil && <Sunrise size={20} strokeWidth={1.75} className="flex-none" />}
                      <span className="truncate">{r.nom}</span>
                    </span>
                    <span className="texte-2 truncate text-[17px]">
                      {r.jours.length === 7 ? "Tous les jours" : r.jours.map((j) => JOURS_COURTS[j - 1]).join(" ")}
                      {q ? ` · ${jourRelatif(q, maintenant)} ${heure2(q)}` : ""}
                    </span>
                  </div>
                  <Interrupteur label={`Activer ${r.nom}`} actif={r.active} onChange={(v) => maj({ ...r, active: v })} />
                </div>
              );
            })}
        </Panneau>
        <Panneau className="min-h-0 min-w-0 grow px-8 py-6">
          {courante ? <Editeur key={courante.id} routine={courante} onChange={maj} /> : <p className="texte-2 text-[21px]">Choisis une routine ou crées-en une.</p>}
        </Panneau>
      </div>
    </div>
  );
}
