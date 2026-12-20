import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { epreuves } from "../lib/etat";
import { dateEpreuve, prochainesEpreuves, useEpreuves } from "../lib/sources";
import { useMaintenant } from "../lib/horloge";
import { dureeTexte, heure2, jourRelatif, majuscule, restant } from "../lib/temps";
import { uid } from "../lib/store";
import type { Epreuve, TypeEpreuve } from "../lib/types";
import { Anki, nomEpreuve, Pomodoro } from "../widgets/prepa";
import { Bouton, BoutonRond, cx, EnTete, Panneau, Segments } from "../ui/base";
import { usePlanningPlusActif } from "../lib/planningPlus";
import { PrepaPP } from "./PrepaPP";

const VIDE: Omit<Epreuve, "id"> = { type: "DS", matiere: "", debut: "", dureeMin: 240, lieu: "" };

function Formulaire({ initial, onFini }: { initial?: Epreuve; onFini: () => void }) {
  const [e, setE] = useState<Omit<Epreuve, "id">>(initial ?? { ...VIDE, debut: demainHuitHeures() });
  const valide = e.matiere.trim() && e.debut;
  const enregistrer = () => {
    if (!valide) return;
    epreuves.set((l) => (initial ? l.map((x) => (x.id === initial.id ? { ...initial, ...e } : x)) : [...l, { id: uid(), ...e }]));
    onFini();
  };
  return (
    <div className="flex flex-col gap-4" data-testid="formulaire-epreuve">
      <Segments<TypeEpreuve>
        options={(["DS", "Khôlle", "Oral", "Concours"] as TypeEpreuve[]).map((t) => ({ valeur: t, libelle: t }))}
        valeur={e.type}
        onChange={(type) => setE({ ...e, type, dureeMin: type === "Khôlle" ? 60 : type === "Oral" ? 30 : 240 })}
        creux
        className="self-start"
      />
      <input className="champ" placeholder="Matière (Maths, Économie…)" value={e.matiere} onChange={(x) => setE({ ...e, matiere: x.target.value })} />
      <div className="flex gap-3">
        <input className="champ" type="datetime-local" value={e.debut} onChange={(x) => setE({ ...e, debut: x.target.value })} />
        <select className="champ !w-[170px]" value={e.dureeMin} onChange={(x) => setE({ ...e, dureeMin: Number(x.target.value) })}>
          {[30, 60, 120, 180, 240, 300, 360].map((m) => (
            <option key={m} value={m} className="text-black">
              {dureeTexte(m)}
            </option>
          ))}
        </select>
      </div>
      <input className="champ" placeholder="Salle" value={e.lieu} onChange={(x) => setE({ ...e, lieu: x.target.value })} />
      <div className="flex gap-3">
        <Bouton variante="plein" onClick={enregistrer} disabled={!valide}>
          Enregistrer
        </Bouton>
        <Bouton onClick={onFini}>Annuler</Bouton>
      </div>
    </div>
  );
}

function demainHuitHeures() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T08:00`;
}

export function Prepa() {
  // Planning Plus réglé : la version Portal de Planning Plus.
  if (usePlanningPlusActif()) return <PrepaPP />;
  return <PrepaLocale />;
}

function PrepaLocale() {
  const maintenant = useMaintenant();
  const { liste: toutes, source } = useEpreuves();
  const liste = prochainesEpreuves(toutes, maintenant);
  const [edition, setEdition] = useState<Epreuve | "nouvelle" | null>(null);

  return (
    <div className="flex h-full flex-col gap-5">
      <EnTete
        titre="Prépa"
        sousTitre={source === "planning-plus" ? "DS et khôlles de Planning Plus, révisions et concentration" : "DS, khôlles, révisions et concentration"}
        actions={
          source === "local" ? (
            <Bouton icone={<Plus size={22} />} onClick={() => setEdition("nouvelle")} testId="ajouter-epreuve">
              Ajouter une épreuve
            </Bouton>
          ) : undefined
        }
      />
      <div className="flex min-h-0 grow gap-5 portrait:flex-col">
        <Panneau className="flex min-h-0 min-w-0 grow flex-col gap-3 px-6 py-5">
          <span className="texte-2 titre-widget">{edition ? (edition === "nouvelle" ? "Nouvelle épreuve" : "Modifier l'épreuve") : "À venir"}</span>
          {edition ? (
            <Formulaire initial={edition === "nouvelle" ? undefined : edition} onFini={() => setEdition(null)} />
          ) : (
            <div className="defile flex flex-col gap-2">
              {liste.map((e, i) => {
                const d = dateEpreuve(e);
                return (
                  <div key={e.id} className={cx("flex items-center gap-5 rounded-[22px] px-5 py-3", i === 0 ? "bg-[rgba(27,42,92,0.9)]" : "creux")}>
                    <span className="w-[130px] flex-none text-[30px] font-semibold tabular-nums">{restant(d, maintenant).valeur}</span>
                    <div className="flex min-w-0 grow flex-col">
                      <span className="truncate text-[22px] font-semibold">{majuscule(nomEpreuve(e))}</span>
                      <span className="texte-2 truncate text-[18px]">
                        {majuscule(jourRelatif(d, maintenant))} à {heure2(d)} · {dureeTexte(e.dureeMin)}
                        {e.lieu ? ` · ${e.lieu}` : ""}
                      </span>
                    </div>
                    {source === "local" && (
                      <>
                        <BoutonRond label="Modifier" taille={52} onClick={() => setEdition(e)}>
                          <Pencil size={20} strokeWidth={1.75} />
                        </BoutonRond>
                        <BoutonRond label="Supprimer" taille={52} onClick={() => epreuves.set((l) => l.filter((x) => x.id !== e.id))}>
                          <Trash2 size={20} strokeWidth={1.75} />
                        </BoutonRond>
                      </>
                    )}
                  </div>
                );
              })}
              {!liste.length && <p className="texte-2 p-6 text-center text-[21px]">Aucune épreuve à venir.</p>}
            </div>
          )}
        </Panneau>
        <div className="flex w-[598px] flex-none flex-col gap-5 portrait:h-[540px] portrait:w-full">
          <div className="panneau h-[230px] flex-none !border-white/25 !bg-[#5B4FC9]/90 px-7 py-6">
            <Anki taille="moyen" />
          </div>
          <div className="panneau min-h-0 grow px-7 py-6">
            <Pomodoro taille="moyen" />
          </div>
        </div>
      </div>
    </div>
  );
}
