import { useState } from "react";
import { useBrief } from "../lib/sources";
import { heure } from "../lib/temps";
import { cx, EnTete, Exemple, Panneau, Segments, Vide } from "../ui/base";
import type { Article } from "../data/brief";

type Langue = "fr" | "en" | "es";

export function LecteurArticle({ article }: { article?: Article }) {
  if (!article) return <Vide titre="Choisis un article" />;
  return (
    <article className="defile h-full pr-2">
      {article.image && <img src={article.image} alt="" className="mb-5 h-[220px] w-full rounded-[24px] object-cover" />}
      <h2 className="text-[32px] font-bold leading-[40px]">{article.titre}</h2>
      {article.source && <p className="texte-2 mt-1 text-[18px]">{article.source}</p>}
      <p className="mt-4 text-[23px] font-medium leading-[34px]">{article.resume}</p>
      {article.corps && <p className="texte-2 mt-4 whitespace-pre-line text-[22px] leading-[34px]">{article.corps}</p>}
      {article.notions && article.notions.length > 0 && (
        <div className="creux mt-6 rounded-[22px] p-5">
          <p className="mb-2 text-[20px] font-semibold">À retenir</p>
          <ul className="flex flex-col gap-1 text-[21px]">
            {article.notions.map((n) => (
              <li key={n}>· {n}</li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}

export function Brief() {
  const { data, erreur } = useBrief();
  const [langue, setLangue] = useState<Langue>("fr");
  const [index, setIndex] = useState(0);
  const articles = data?.[langue] ?? [];

  return (
    <div className="flex h-full flex-col gap-5">
      <EnTete
        titre="Daily Brief"
        sousTitre={data ? `Édition de ${heure(new Date(data.edition))}` : erreur ?? "Chargement…"}
        actions={
          <>
            <Exemple visible={!!data?.exemple} />
            <Segments<Langue>
              options={[
                { valeur: "fr", libelle: "Français" },
                { valeur: "en", libelle: "English" },
                { valeur: "es", libelle: "Español" },
              ]}
              valeur={langue}
              onChange={(l) => {
                setLangue(l);
                setIndex(0);
              }}
            />
          </>
        }
      />
      <div className="flex min-h-0 grow gap-5 portrait:flex-col">
        <Panneau className="defile flex w-[420px] flex-none flex-col gap-2 p-4 portrait:h-[300px] portrait:w-full">
          {articles.map((a, i) => (
            <button key={i} onClick={() => setIndex(i)} className={cx("appui rounded-[22px] p-4 text-left", i === index ? "bg-white/20" : "")}>
              <span className="line-clamp-3 text-[21px] font-semibold leading-[27px]">{a.titre}</span>
            </button>
          ))}
          {!articles.length && <p className="texte-2 p-4 text-[20px]">Pas d'article dans cette langue.</p>}
        </Panneau>
        <Panneau className="min-w-0 grow px-10 py-8">
          <LecteurArticle article={articles[index]} />
        </Panneau>
      </div>
    </div>
  );
}
