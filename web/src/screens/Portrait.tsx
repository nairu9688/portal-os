import { reglages } from "../lib/etat";
import { useMaintenant } from "../lib/horloge";
import { useEdition } from "../lib/dailyBrief";
import { useMeteo, libelleMeteo, familleMeteo } from "../lib/meteo";
import { dateLongue, heure } from "../lib/temps";
import { IconeMeteo } from "../widgets/infos";
import { MorningBriefCompact } from "./Brief";
import { Panneau, Segments } from "../ui/base";

/** Mise en page dédiée quand le Portal est tourné : lecture du Brief ou cadre photo. */
export function Portrait() {
  const maintenant = useMaintenant();
  const r = reglages.use();
  const { data: meteo } = useMeteo();
  const { data: brief } = useEdition("fr");

  if (r.portrait === "cadre")
    return (
      <div className="relative flex h-full flex-col justify-end p-10" data-testid="portrait-cadre">
        <Segments
          className="absolute right-8 top-8"
          options={[
            { valeur: "interface", libelle: "Interface" },
            { valeur: "lecture", libelle: "Lecture" },
            { valeur: "cadre", libelle: "Cadre photo" },
          ]}
          valeur={r.portrait}
          onChange={(portrait) => reglages.set((x) => ({ ...x, portrait }))}
        />
        <span className="horloge text-[150px] leading-[150px] drop-shadow-lg">{heure(maintenant)}</span>
        <span className="text-[28px] font-medium drop-shadow">{dateLongue(maintenant)}</span>
        {meteo && (
          <span className="text-[24px] drop-shadow">
            {meteo.temperature}° · {libelleMeteo(meteo.code)}
          </span>
        )}
      </div>
    );

  return (
    <div className="flex h-full flex-col gap-5 px-8 py-8" data-testid="portrait-lecture">
      <Panneau className="flex flex-none items-center justify-between px-8 py-6">
        <div className="flex flex-col">
          <span className="horloge text-[96px] leading-[96px]">{heure(maintenant)}</span>
          <span className="text-[22px] font-medium">{dateLongue(maintenant)}</span>
        </div>
        {meteo && (
          <div className="flex flex-col items-end gap-1">
            <IconeMeteo famille={familleMeteo(meteo.code)} taille={56} />
            <span className="text-[40px] font-light">{meteo.temperature}°</span>
            <span className="texte-2 text-[18px]">{libelleMeteo(meteo.code)}</span>
          </div>
        )}
      </Panneau>
      <Panneau className="min-h-0 grow px-8 py-7">
        {brief ? <MorningBriefCompact edition={brief} /> : <span className="texte-2 text-[22px]">Chargement…</span>}
      </Panneau>
      <Segments
        className="self-center"
        options={[
          { valeur: "interface", libelle: "Interface" },
          { valeur: "lecture", libelle: "Lecture" },
          { valeur: "cadre", libelle: "Cadre photo" },
        ]}
        valeur={r.portrait}
        onChange={(portrait) => reglages.set((x) => ({ ...x, portrait }))}
      />
    </div>
  );
}
