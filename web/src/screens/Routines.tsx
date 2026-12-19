import { useState } from "react";

import { Minus, Play, Plus, Trash2 } from "lucide-react";
import { routines } from "../lib/etat";
import { executer, LIBELLES_ACTIONS, prochaineOccurrence } from "../lib/actions";
import { useApps } from "../lib/apps";
import { useMaintenant } from "../lib/horloge";
import { heure2, JOURS_COURTS, jourRelatif } from "../lib/temps";
import { uid } from "../lib/store";
import type { ActionRoutine, Routine } from "../lib/types";
import { Bouton, cx, EnTete, Interrupteur, Panneau } from "../ui/base";

function actionParDefaut(type: ActionRoutine["type"]): ActionRoutine {
  switch (type) {
    case "podcast":
    case "ouvrir-app":
      return { type, cible: "" };
    case "prise":
      return { type, cible: "", etat: "on" };
    default:
      return { type } as ActionRoutine;
  }
}

function decalerHeure(h: string, minutes: number) {
  const [hh, mm] = h.split(":").map(Number);
  const t = (((hh * 60 + mm + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

function Editeur({ routine, onChange }: { routine: Routine; onChange: (r: Routine) => void }) {
  const apps = useApps();
  const [essai, setEssai] = useState<string | null>(null);
  const a = routine.action;
  return (
    <div className="defile flex h-full flex-col gap-4" data-testid="editeur-routine">
      <div className="flex gap-3">
        <input className="champ text-[24px] font-semibold" value={routine.nom} onChange={(e) => onChange({ ...routine, nom: e.target.value })} aria-label="Nom de la routine" />
        <Bouton
          icone={<Play size={20} />}
          onClick={async () => {
            const ok = await executer(routine.action);
            setEssai(ok ? "Action lancée." : "L'action n'a pas abouti : vérifie l'app ou la source.");
          }}
        >
          Essayer
        </Bouton>
        <Bouton icone={<Trash2 size={20} />} label="Supprimer la routine" className="!px-4" onClick={() => routines.set((l) => l.filter((x) => x.id !== routine.id))} />
      </div>


      <div className="flex items-center gap-3">
        {[
          [-60, "1 h"],
          [-5, "5 min"],
        ].map(([m, l]) => (
          <Bouton key={l} variante="creux" icone={<Minus size={20} />} onClick={() => onChange({ ...routine, heure: decalerHeure(routine.heure, m as number) })} className="!px-4">
            {l}
          </Bouton>
        ))}
        <span className="w-[150px] text-center text-[48px] font-semibold tabular-nums" aria-label="Heure" data-testid="heure-routine">
          {routine.heure}
        </span>
        {[
          [5, "5 min"],
          [60, "1 h"],
        ].map(([m, l]) => (
          <Bouton key={l} variante="creux" icone={<Plus size={20} />} onClick={() => onChange({ ...routine, heure: decalerHeure(routine.heure, m as number) })} className="!px-4">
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

      <div className="flex flex-wrap gap-2">
        {(Object.keys(LIBELLES_ACTIONS) as ActionRoutine["type"][]).map((t) => (
          <button
            key={t}
            onClick={() => onChange({ ...routine, action: actionParDefaut(t) })}
            className={cx("appui min-h-[52px] rounded-full px-5 text-[18px] font-semibold", a.type === t ? "bg-white text-encre" : "creux")}
          >
            {LIBELLES_ACTIONS[t]}
          </button>
        ))}
      </div>

      {(a.type === "podcast" || a.type === "ouvrir-app") && (
        <select className="champ" value={a.cible} onChange={(e) => onChange({ ...routine, action: { ...a, cible: e.target.value } })} aria-label="App">
          <option value="" className="text-black">
            Choisir une app…
          </option>
          {apps.map((x) => (
            <option key={x.package} value={x.package} className="text-black">
              {x.label}
            </option>
          ))}
        </select>
      )}
      {a.type === "prise" && (
        <div className="flex gap-2">
          {(["on", "off"] as const).map((e) => (
            <button key={e} onClick={() => onChange({ ...routine, action: { ...a, etat: e } })} className={cx("appui min-h-[52px] rounded-full px-6 text-[18px] font-semibold", a.etat === e ? "bg-white text-encre" : "creux")}>
              {e === "on" ? "Allumer" : "Éteindre"}
            </button>
          ))}
        </div>
      )}

      {essai && <p className="texte-2 text-[19px]">{essai}</p>}
    </div>
  );
}

export function Routines() {
  const maintenant = useMaintenant();
  const liste = routines.use();
  const [selection, setSelection] = useState<string | null>(liste[0]?.id ?? null);
  const courante = liste.find((r) => r.id === selection);
  const maj = (r: Routine) => routines.set((l) => l.map((x) => (x.id === r.id ? r : x)));

  return (
    <div className="flex h-full flex-col gap-5">
      <EnTete
        titre="Routines"
        sousTitre="Programme une action à heure fixe"
        actions={
          <Bouton
            icone={<Plus size={22} />}
            testId="nouvelle-routine"
            onClick={() => {
              const r: Routine = { id: uid(), nom: "Nouvelle routine", heure: "08:00", jours: [1, 2, 3, 4, 5], action: { type: "daily-brief" }, active: true };
              routines.set((l) => [...l, r]);
              setSelection(r.id);
            }}
          >
            Nouvelle routine
          </Bouton>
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
                    <span className="truncate text-[21px] font-semibold">{r.nom}</span>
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
