import { activerNuit, reglages } from "../lib/etat";
import { useMaintenant } from "../lib/horloge";
import { dateLongue, heure } from "../lib/temps";

/** Mode nuit : fond noir, horloge seule, très peu lumineuse. Un toucher en sort. */
export function Nuit() {
  const maintenant = useMaintenant();
  const { nuit } = reglages.use();
  return (
    <div className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-black" onClick={() => activerNuit(false)} data-testid="nuit">
      <span className="text-[220px] font-light leading-[220px] tracking-[-0.04em] text-[#B4462E] tabular-nums" style={{ opacity: 0.75 }}>
        {heure(maintenant)}
      </span>
      {!nuit.horlogeSeule && <span className="mt-4 text-[24px] text-[#B4462E]/70">{dateLongue(maintenant)}</span>}
    </div>
  );
}
