import { Plug } from "lucide-react";
import { useState } from "react";
import type { WidgetProps } from "./types";
import { reglages, routines } from "../lib/etat";
import { executer, LIBELLES_ACTIONS, prochainesRoutines } from "../lib/actions";
import { useMaintenant } from "../lib/horloge";
import { heure2, jourRelatif } from "../lib/temps";
import { cx, Interrupteur } from "../ui/base";

export function Routines({ taille, apercu }: WidgetProps) {
  const maintenant = useMaintenant();
  const liste = routines.use();
  const prochaines = prochainesRoutines(liste, maintenant);
  if (taille === "petit")
    return (
      <div className="flex h-full flex-col justify-between">
        <span className="texte-2 titre-widget">Routines</span>
        <div className="flex flex-col gap-1">
          {prochaines.slice(0, 3).map(({ r, quand }, i) => (
            <span key={r.id} className={cx("truncate text-[20px] font-semibold leading-[28px]", i === 2 && "texte-2")}>
              {heure2(quand).replace(/^0/, "")} {r.nom}
            </span>
          ))}
          {!prochaines.length && <span className="texte-2 text-[20px]">Aucune routine active</span>}
        </div>
      </div>
    );
  return (
    <div className="flex h-full flex-col gap-2">
      <span className="texte-2 titre-widget mb-1">Routines</span>
      <div className="defile flex flex-col">
        {liste.slice(0, taille === "grand" ? 8 : 3).map((r) => {
          const q = prochaines.find((p) => p.r.id === r.id)?.quand;
          return (
            <div key={r.id} className="flex items-center gap-4">
              <span className="w-[70px] text-[20px] font-semibold tabular-nums">{r.heure}</span>
              <div className="flex min-w-0 grow flex-col">
                <span className="truncate text-[20px] font-semibold">{r.nom}</span>
                <span className="texte-2 truncate text-[17px]">{q ? jourRelatif(q, maintenant) : "désactivée"}</span>
              </div>
              <Interrupteur
                label={`Activer ${r.nom}`}
                actif={r.active}
                onChange={(v) => !apercu && routines.set((l) => l.map((x) => (x.id === r.id ? { ...x, active: v } : x)))}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Prise({ apercu }: WidgetProps) {
  const { sources } = reglages.use();
  const [allumee, setAllumee] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const configuree = !!(sources.priseUrlOn && sources.priseUrlOff);
  return (
    <div className="flex h-full flex-col justify-between">
      <span className="texte-2 titre-widget">Prise connectée</span>
      <button
        disabled={apercu}
        onClick={async (e) => {
          e.stopPropagation();
          if (!configuree) return setMessage("À régler dans Réglages, Comptes et sources.");
          const ok = await executer({ type: "prise", cible: "", etat: allumee ? "off" : "on" });
          if (ok) setAllumee(!allumee);
          setMessage(ok ? null : "La prise ne répond pas.");
        }}
        className={cx("appui flex h-[110px] w-[110px] items-center justify-center rounded-full", allumee ? "bg-[#FFC93C] text-encre" : "creux")}
        aria-label={allumee ? "Éteindre la prise" : "Allumer la prise"}
      >
        <Plug size={48} strokeWidth={1.5} />
      </button>
      <span className="text-[19px] font-medium">{message ?? (allumee ? "Allumée" : "Éteinte")}</span>
    </div>
  );
}

export { LIBELLES_ACTIONS };
