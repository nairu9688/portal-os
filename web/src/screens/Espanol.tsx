import { useState } from "react";
import { sujets, useEdition, useMotDuJour } from "../lib/dailyBrief";
import { TuileTve } from "../widgets/medias";
import { cx, EnTete, Exemple, Panneau } from "../ui/base";
import { LecteurSujet } from "./Brief";

export function Espanol() {
  const { data } = useEdition("es");
  const p = useMotDuJour();
  const [choix, setChoix] = useState(0);
  const [revele, setRevele] = useState(false);
  const articles = data && data.lang === "es" ? sujets(data) : [];

  return (
    <div className="flex h-full flex-col gap-5">
      <EnTete titre="Español" sousTitre="JT, artículos y palabra del día" actions={<Exemple visible={!!data?.exemple} />} />
      <div className="flex min-h-0 grow gap-5 portrait:flex-col">
        <div className="flex w-[420px] flex-none flex-col gap-5 portrait:h-[330px] portrait:w-full portrait:flex-row portrait:[&>*]:flex-1">
          <TuileTve />
          <Panneau className="flex min-h-0 grow flex-col gap-3 p-6">
            <span className="texte-2 titre-widget">Palabra del día</span>
            <span className="text-[36px] font-bold leading-[42px]">{p.mot}</span>
            <button onClick={() => setRevele(!revele)} className={cx("appui creux min-h-[56px] rounded-[18px] px-4 text-left text-[22px]", !revele && "texte-2")}>
              {revele ? p.sens : "Touche pour voir la traduction"}
            </button>
            {p.exemple && <span className="line-clamp-3 text-[20px] italic leading-[28px]">{p.exemple}</span>}
            {p.autres.length > 0 && <span className="texte-3 mt-auto line-clamp-2 text-[17px]">Más : {p.autres.join(" · ")}</span>}
          </Panneau>
        </div>
        <Panneau className="flex min-h-0 min-w-0 grow gap-6 px-8 py-6 portrait:flex-col">
          <div className="defile flex w-[300px] flex-none flex-col gap-2 portrait:max-h-[220px] portrait:w-full">
            <span className="texte-2 titre-widget mb-2">Artículos</span>
            {articles.map((a, i) => (
              <button key={a.id} onClick={() => setChoix(i)} className={cx("appui rounded-[20px] p-3 text-left text-[20px] font-semibold leading-[26px]", i === choix && "bg-white/20")}>
                {a.title}
              </button>
            ))}
          </div>
          <div className="min-w-0 grow">
            <LecteurSujet sujet={articles[choix]} langue="es" />
          </div>
        </Panneau>
      </div>
    </div>
  );
}
