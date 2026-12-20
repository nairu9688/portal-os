import { useState } from "react";
import { Check, Plus } from "lucide-react";
import type { WidgetProps } from "./types";
import { ajouterPostIt, couleurPostIt, rangerPostIt, usePlanningPlus, usePlanningPlusActif, type PPPostIt } from "../lib/planningPlus";
import { BoutonRond, cx } from "../ui/base";

/** Un post-it de Planning Plus, légèrement penché, avec un bouton pour le ranger. */
export function PostIt({ note, k, compact, onRanger }: { note: PPPostIt; k: number; compact?: boolean; onRanger?: () => void }) {
  const c = couleurPostIt(note.color);
  return (
    <div
      className={cx("relative flex flex-col shadow-[0_10px_24px_rgba(0,0,0,0.35)]", compact ? "rounded-[6px] p-3" : "rounded-[8px] p-4")}
      style={{ background: c.fond, color: c.texte, transform: `rotate(${((k * 37) % 5) - 2}deg)` }}
      data-testid="postit"
    >
      <span className={cx("whitespace-pre-line font-semibold", compact ? "line-clamp-3 text-[18px] leading-[23px]" : "line-clamp-5 text-[20px] leading-[26px]")}>{note.content}</span>
      {onRanger && (
        <button
          aria-label="Ranger le post-it"
          className="absolute -right-2 -top-2 flex h-[44px] w-[44px] items-center justify-center rounded-full bg-black/25 text-white"
          onClick={(e) => {
            e.stopPropagation();
            onRanger();
          }}
        >
          <Check size={20} strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
}

/** Post-it à afficher ailleurs (veille) : rien si Planning Plus n'est pas réglé. */
export function usePostIts(): PPPostIt[] {
  const actif = usePlanningPlusActif();
  const pp = usePlanningPlus();
  return actif ? (pp.data?.notes ?? []) : [];
}

/** Tableau de post-it avec ajout et rangement (écran Prépa, widget grand). */
export function TableauPostIts({ max = 6, colonnes = 2 }: { max?: number; colonnes?: number }) {
  const notes = usePostIts();
  const [texte, setTexte] = useState("");
  const [rangees, setRangees] = useState<string[]>([]);
  const [erreur, setErreur] = useState("");
  const visibles = notes.filter((n) => !rangees.includes(n.id)).slice(0, max);
  const ajouter = () => {
    const t = texte.trim();
    if (!t) return;
    setTexte("");
    ajouterPostIt(t).then(
      () => setErreur(""),
      (e: Error) => setErreur(e.message),
    );
  };
  return (
    <div className="flex min-h-0 grow flex-col gap-4">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          ajouter();
        }}
      >
        <input className="champ" placeholder="Nouveau post-it" value={texte} onChange={(e) => setTexte(e.target.value)} />
        <BoutonRond label="Ajouter le post-it" plein onClick={ajouter}>
          <Plus size={26} />
        </BoutonRond>
      </form>
      {erreur && <span className="text-[17px] text-[#FFB4A8]">{erreur}</span>}
      <div className="defile grid min-h-0 grow content-start gap-4 p-1" style={{ gridTemplateColumns: `repeat(${colonnes}, minmax(0, 1fr))` }}>
        {visibles.map((n, k) => (
          <PostIt
            key={n.id}
            note={n}
            k={k}
            onRanger={() => {
              setRangees((r) => [...r, n.id]);
              rangerPostIt(n.id).catch((e: Error) => {
                setErreur(e.message);
                setRangees((r) => r.filter((x) => x !== n.id));
              });
            }}
          />
        ))}
        {!visibles.length && <span className="texte-2 col-span-full text-[20px]">Aucun post-it.</span>}
      </div>
    </div>
  );
}

/** Widget Post-it (Planning Plus). */
export function PostIts({ taille, apercu }: WidgetProps) {
  const actif = usePlanningPlusActif();
  const notes = usePostIts();
  if (!actif)
    return (
      <div className="flex h-full flex-col justify-between">
        <span className="texte-2 titre-widget">Post-it</span>
        <span className="texte-2 text-[20px]">Règle Planning Plus dans les Réglages pour voir tes post-it.</span>
      </div>
    );
  if (taille === "grand" && !apercu)
    return (
      <div className="flex h-full flex-col gap-3">
        <span className="texte-2 titre-widget">Post-it</span>
        <TableauPostIts max={6} colonnes={2} />
      </div>
    );
  const n = taille === "petit" ? 1 : 2;
  return (
    <div className="flex h-full flex-col gap-3">
      <span className="texte-2 titre-widget">Post-it{notes.length > n ? ` · ${notes.length}` : ""}</span>
      <div className="grid min-h-0 grow gap-4 p-1" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {notes.slice(0, n).map((note, k) => (
          <PostIt key={note.id} note={note} k={k} compact />
        ))}
        {!notes.length && <span className="texte-2 text-[20px]">Aucun post-it.</span>}
      </div>
    </div>
  );
}
