import { useState } from "react";
import { palabraDelDia, PALABRAS } from "../data/palabras";
import { useBrief } from "../lib/sources";
import { TuileTve } from "../widgets/medias";
import { cx, EnTete, Exemple, Panneau } from "../ui/base";
import { LecteurArticle } from "./Brief";

export function Espanol() {
  const { data } = useBrief();
  const p = palabraDelDia();
  const [index, setIndex] = useState(0);
  const [revele, setRevele] = useState(false);
  const articles = data?.es ?? [];
  const autres = PALABRAS.filter((x) => x.mot !== p.mot).slice(0, 3);

  return (
    <div className="flex h-full flex-col gap-5">
      <EnTete titre="Español" sousTitre="JT, artículos y palabra del día" actions={<Exemple visible={!!data?.exemple} />} />
      <div className="flex min-h-0 grow gap-5 portrait:flex-col">
        <div className="flex w-[420px] flex-none flex-col gap-5 portrait:h-[330px] portrait:w-full portrait:flex-row portrait:[&>*]:flex-1">
          <TuileTve />
          <Panneau className="flex grow flex-col gap-3 p-6">
            <span className="texte-2 titre-widget">Palabra del día</span>
            <span className="text-[40px] font-bold leading-[46px]">{p.mot}</span>
            <button onClick={() => setRevele(!revele)} className={cx("appui creux min-h-[56px] rounded-[18px] px-4 text-left text-[22px]", !revele && "texte-2")}>
              {revele ? p.sens : "Touche pour voir la traduction"}
            </button>
            <span className="text-[20px] italic leading-[28px]">{p.exemple}</span>
            <span className="texte-3 mt-auto text-[17px]">Avant : {autres.map((a) => a.mot).join(" · ")}</span>
          </Panneau>
        </div>
        <Panneau className="flex min-h-0 min-w-0 grow gap-6 px-8 py-6 portrait:flex-col">
          <div className="defile flex w-[300px] flex-none flex-col gap-2 portrait:max-h-[220px] portrait:w-full">
            <span className="texte-2 titre-widget mb-2">Artículos</span>
            {articles.map((a, i) => (
              <button key={i} onClick={() => setIndex(i)} className={cx("appui rounded-[20px] p-3 text-left text-[20px] font-semibold leading-[26px]", i === index && "bg-white/20")}>
                {a.titre}
              </button>
            ))}
          </div>
          <div className="min-w-0 grow">
            <LecteurArticle article={articles[index]} />
          </div>
        </Panneau>
      </div>
    </div>
  );
}
