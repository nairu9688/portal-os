import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, GraduationCap, Headphones, MapPin, Quote } from "lucide-react";
import {
  aujourdhuiIso,
  dateEdition,
  photoDe,
  sujets,
  useArchiveBrief,
  useEdition,
  type Edition,
  type LangueBrief,
  type Rubrique,
  type Sujet,
} from "../lib/dailyBrief";
import { heure } from "../lib/temps";
import { lancerBriefs, NOM_LANGUE, suite } from "../lib/enchainement";
import { Bouton, BoutonRond, cx, EnTete, Exemple, Panneau, Segments, Vide } from "../ui/base";

const LANGUES: { valeur: LangueBrief; libelle: string }[] = [
  { valeur: "fr", libelle: "Français" },
  { valeur: "en", libelle: "English" },
  { valeur: "es", libelle: "Español" },
];

/** Écouter cette langue, ou les trois à la suite. */
function Ecouter({ langue }: { langue: LangueBrief }) {
  const [ouvert, setOuvert] = useState(false);
  if (suite.use()) return null;
  return (
    <div className="relative">
      <Bouton testId="ecouter-brief" icone={<Headphones size={22} strokeWidth={1.75} />} onClick={() => setOuvert(!ouvert)}>
        Écouter
      </Bouton>
      {ouvert && (
        <div className="apparition absolute right-0 top-[64px] z-20 flex w-[290px] flex-col gap-1 rounded-[26px] border border-white/20 bg-[#1B2230] p-2 shadow-2xl">
          {([[NOM_LANGUE[langue], [langue]], ["Français, English, Español", ["fr", "en", "es"]], ["English puis Français", ["en", "fr"]]] as [string, LangueBrief[]][]).map(([nom, l]) => (
            <button
              key={nom}
              onClick={() => {
                setOuvert(false);
                lancerBriefs(l);
              }}
              className="appui min-h-[56px] rounded-[20px] px-4 text-left text-[19px] font-semibold"
            >
              {nom}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const MORNING = { fr: "Morning Brief", en: "Morning Brief", es: "Morning Brief" };
const AUSSI = { fr: "Aussi dans la rubrique", en: "Also in this section", es: "También en la sección" };

/** Petite étiquette en capitales, comme sur le site du Daily Brief. */
export function Etiquette({ children, accent, className }: { children: React.ReactNode; accent?: boolean; className?: string }) {
  return <span className={cx("text-[17px] font-semibold uppercase leading-[22px] tracking-[0.08em]", accent ? "text-[#A9BCFF]" : "texte-2", className)}>{children}</span>;
}

/* ------------------------------------------------------------------ */
/* Lecture d'un sujet                                                  */
/* ------------------------------------------------------------------ */

export function LecteurSujet({
  sujet,
  rubrique,
  briefs,
  langue = "fr",
}: {
  sujet?: Sujet & { rubrique?: string };
  rubrique?: Rubrique;
  briefs?: boolean;
  langue?: LangueBrief;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: 0 });
  }, [sujet?.id]);
  if (!sujet) return <Vide titre="Choisis un sujet" />;
  const photo = photoDe(sujet);
  const carte = sujet.visual?.type === "map" ? (sujet.visual as { caption?: string; places?: { name: string; primary?: boolean }[] }) : undefined;
  const autres = briefs ? rubrique?.briefs ?? [] : [];

  return (
    <article ref={ref} className="defile h-full pr-2" data-testid="lecteur-sujet">
      {photo && (
        <figure className="relative mb-6 overflow-hidden rounded-[24px]">
          <img
            src={photo.src}
            alt=""
            className="h-[260px] w-full object-cover portrait:h-[300px]"
            onError={(ev) => ((ev.currentTarget.parentElement as HTMLElement).style.display = "none")}
          />
          {photo.author && (
            <figcaption className="absolute bottom-3 left-3 rounded-full bg-black/55 px-3 py-[2px] text-[17px] text-white/85">
              Photo : {photo.author}
              {photo.license ? ` · ${photo.license}` : ""}
            </figcaption>
          )}
        </figure>
      )}
      {carte && (
        <div className="creux mb-6 flex items-start gap-4 rounded-[24px] p-5">
          <MapPin size={30} strokeWidth={1.75} className="mt-1 flex-none text-[#A9BCFF]" />
          <div className="flex flex-col gap-2">
            {carte.caption && <span className="text-[21px] font-semibold leading-[28px]">{carte.caption}</span>}
            {carte.places && (
              <span className="texte-2 text-[19px] leading-[26px]">
                {carte.places.map((p) => p.name).join(" · ")}
              </span>
            )}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-3">
        {sujet.kicker && <Etiquette accent>{sujet.kicker}</Etiquette>}
        {sujet.rubrique && <Etiquette>{sujet.rubrique}</Etiquette>}
      </div>
      <h2 className="mt-2 text-[34px] font-semibold leading-[42px] tracking-[-0.01em]">{sujet.title}</h2>
      <p className="mt-4 text-[23px] leading-[35px]">{sujet.summary}</p>

      {sujet.stats && sujet.stats.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3">
          {sujet.stats.map((s) => (
            <div key={s.label} className="creux flex flex-col gap-1 rounded-[22px] p-5">
              <span className="text-[30px] font-semibold leading-[36px]">{s.value}</span>
              <span className="texte-2 text-[19px] leading-[25px]">{s.label}</span>
            </div>
          ))}
        </div>
      )}

      {sujet.quote && (
        <blockquote className="mt-6 flex gap-4 border-l-[3px] border-[#A9BCFF] pl-5">
          <Quote size={26} strokeWidth={1.75} className="mt-1 flex-none text-[#A9BCFF]" />
          <div className="flex flex-col gap-2">
            <p className="text-[23px] italic leading-[34px]">« {sujet.quote.text} »</p>
            {sujet.quote.translation && <p className="texte-2 text-[20px] leading-[28px]">{sujet.quote.translation}</p>}
            {sujet.quote.speaker && <span className="texte-2 text-[19px] font-semibold">{sujet.quote.speaker}</span>}
          </div>
        </blockquote>
      )}

      {sujet.divergences && sujet.divergences.length > 0 && (
        <div className="mt-6 flex flex-col gap-3">
          <Etiquette>Divergences</Etiquette>
          {sujet.divergences.map((d, i) => (
            <p key={i} className="text-[21px] leading-[30px]">
              {d.outlet && <span className="font-semibold">{d.outlet} : </span>}
              {d.text ?? d.view}
            </p>
          ))}
        </div>
      )}

      {sujet.prepa?.text && (
        <div className="mt-6 flex gap-4 rounded-[22px] border-2 border-dashed border-white/25 p-5">
          <GraduationCap size={30} strokeWidth={1.75} className="mt-1 flex-none text-[#A9BCFF]" />
          <div className="flex flex-col gap-1">
            <Etiquette>Lien Prépa{sujet.prepa.subject ? ` · ${sujet.prepa.subject}` : ""}</Etiquette>
            <p className="text-[21px] leading-[30px]">{sujet.prepa.text}</p>
          </div>
        </div>
      )}

      {sujet.sources && sujet.sources.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {sujet.sources.map((s) => (
            <span key={s.outlet + s.url} className="creux rounded-full px-4 py-[6px] text-[18px] font-medium">
              {s.outlet}
            </span>
          ))}
        </div>
      )}

      {autres.length > 0 && (
        <div className="mt-8 flex flex-col gap-3 border-t border-white/15 pt-5">
          <Etiquette>{AUSSI[langue]}</Etiquette>
          {autres.map((b) => (
            <p key={b.title} className="text-[20px] leading-[28px]">
              <span className="texte-2 font-semibold">{b.outlet} · </span>
              {b.title}
            </p>
          ))}
        </div>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Morning Brief : les 5 infos du matin, numérotées                   */
/* ------------------------------------------------------------------ */

function MorningBrief({ edition, ouvrir }: { edition: Edition; ouvrir: (id: string) => void }) {
  const tous = sujets(edition);
  const photoDeInfo = (id?: string) => {
    const s = id ? tous.find((x) => x.id === id) : undefined;
    return s ? photoDe(s) : undefined;
  };
  const une = photoDeInfo(edition.morningBrief[0]?.storyId) ?? tous.map(photoDe).find(Boolean);
  return (
    <div className="defile h-full pr-2" data-testid="morning-brief">
      {une && (
        <figure className="relative mb-6 overflow-hidden rounded-[24px]">
          <img
            src={une.src}
            alt=""
            className="h-[240px] w-full object-cover"
            onError={(ev) => ((ev.currentTarget.parentElement as HTMLElement).style.display = "none")}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
          <div className="absolute bottom-4 left-5 right-5 flex flex-col gap-1">
            <Etiquette className="!text-white/85">
              {MORNING[edition.lang]} · {edition.morningBrief.length} infos
            </Etiquette>
            <h2 className="text-[36px] font-semibold leading-[42px] tracking-[-0.01em] text-white drop-shadow">{edition.headline}</h2>
          </div>
        </figure>
      )}
      {!une && (
        <>
          <Etiquette accent>
            {MORNING[edition.lang]} · {edition.morningBrief.length} infos
          </Etiquette>
          <h2 className="mt-2 text-[40px] font-semibold leading-[46px] tracking-[-0.01em]">{edition.headline}</h2>
        </>
      )}
      <ol className="mt-2 flex flex-col">
        {edition.morningBrief.map((m, i) => {
          const vignette = photoDeInfo(m.storyId);
          return (
            <li key={i} className="border-t border-white/15 first:border-t-0">
              <button
                className="appui flex w-full items-start gap-5 rounded-[18px] px-2 py-4 text-left"
                onClick={() => m.storyId && ouvrir(m.storyId)}
                disabled={!m.storyId}
              >
                <span className="w-[32px] flex-none text-[19px] font-semibold leading-[32px] text-[#A9BCFF]">{String(i + 1).padStart(2, "0")}</span>
                <span className="flex min-w-0 grow flex-col gap-1">
                  <span className="text-[22px] leading-[32px]">
                    <span className="font-semibold">{m.lead}</span> <span className="texte-2">{m.text}</span>
                  </span>
                  {m.rubric && <Etiquette>{m.rubric}</Etiquette>}
                </span>
                {vignette && (
                  <img
                    src={vignette.src}
                    alt=""
                    className="mt-1 h-[96px] w-[128px] flex-none rounded-[16px] object-cover"
                    onError={(ev) => (ev.currentTarget.style.display = "none")}
                  />
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Écran Daily Brief                                                   */
/* ------------------------------------------------------------------ */

export function Brief() {
  const [langue, setLangue] = useState<LangueBrief>("fr");
  const [date, setDate] = useState<string | undefined>();
  const [choix, setChoix] = useState<string>("matin");
  const { data: e, chargement } = useEdition(langue, date);
  const { data: archive = [] } = useArchiveBrief();

  const i = e ? archive.indexOf(e.date) : -1;
  const plusAncienne = i >= 0 ? archive[i + 1] : undefined;
  const plusRecente = i > 0 ? archive[i - 1] : undefined;
  const liste = e ? sujets(e) : [];
  const sujet = liste.find((s) => s.id === choix);
  const rubrique = e?.sections.find((r) => r.stories.some((s) => s.id === choix));

  const changerJour = (d?: string) => {
    setDate(d && d !== archive[0] ? d : undefined);
    setChoix("matin");
  };

  const sousTitre = e
    ? `${LANGUES.find((l) => l.valeur === e.lang)?.libelle} · édition de ${heure(new Date(e.generatedAt))}${
        !date && e.date !== aujourdhuiIso() ? " · l'édition du jour n'est pas encore publiée" : ""
      }`
    : chargement
      ? "Chargement…"
      : "Daily Brief indisponible";

  return (
    <div className="flex h-full flex-col gap-5" data-testid="brief">
      <EnTete
        titre={e ? dateEdition(e.date) : "Daily Brief"}
        sousTitre={sousTitre}
        actions={
          <>
            <Exemple visible={!!e?.exemple} />
            <Ecouter langue={langue} />
            <BoutonRond label="Édition précédente" onClick={() => plusAncienne && changerJour(plusAncienne)} className={cx(!plusAncienne && "opacity-40")}>
              <ChevronLeft size={28} strokeWidth={1.75} />
            </BoutonRond>
            <BoutonRond label="Édition suivante" onClick={() => plusRecente && changerJour(plusRecente)} className={cx(!plusRecente && "opacity-40")}>
              <ChevronRight size={28} strokeWidth={1.75} />
            </BoutonRond>
            <Segments<LangueBrief>
              options={LANGUES.filter((l) => !e || e.langs.includes(l.valeur))}
              valeur={langue}
              onChange={(l) => {
                setLangue(l);
                setChoix("matin");
              }}
            />
          </>
        }
      />
      <div className="flex min-h-0 grow gap-5 portrait:flex-col">
        <Panneau className="defile flex w-[430px] flex-none flex-col gap-1 p-4 portrait:h-[340px] portrait:w-full">
          {e && (
            <>
              <button
                onClick={() => setChoix("matin")}
                className={cx("appui flex flex-col gap-1 rounded-[22px] p-4 text-left", choix === "matin" && "bg-white/20")}
              >
                <Etiquette accent>{MORNING[e.lang]}</Etiquette>
                <span className="line-clamp-2 text-[22px] font-semibold leading-[28px]">{e.headline}</span>
              </button>
              {e.sections
                .filter((r) => r.stories.length > 0)
                .map((r) => (
                  <div key={r.key} className="flex flex-col gap-1">
                    <Etiquette className="px-4 pb-1 pt-4">{r.title}</Etiquette>
                    {r.stories.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => setChoix(s.id)}
                        className={cx("appui rounded-[22px] px-4 py-3 text-left", choix === s.id && "bg-white/20")}
                      >
                        <span className="line-clamp-3 text-[21px] font-semibold leading-[27px]">{s.title}</span>
                      </button>
                    ))}
                  </div>
                ))}
            </>
          )}
        </Panneau>
        <Panneau className="min-h-0 min-w-0 grow px-10 py-8 portrait:px-8">
          {!e ? (
            <Vide titre={chargement ? "Chargement…" : "Daily Brief indisponible"} />
          ) : choix === "matin" || !sujet ? (
            <MorningBrief edition={e} ouvrir={setChoix} />
          ) : (
            <LecteurSujet sujet={sujet} rubrique={rubrique} briefs langue={e.lang} />
          )}
        </Panneau>
      </div>
    </div>
  );
}

/** Lecture en portrait : le Morning Brief, et le sujet touché en plein panneau. */
export function MorningBriefCompact({ edition }: { edition: Edition }) {
  const [choix, setChoix] = useState<string | null>(null);
  const sujet = choix ? sujets(edition).find((s) => s.id === choix) : undefined;
  if (!sujet) return <MorningBrief edition={edition} ouvrir={setChoix} />;
  return (
    <div className="flex h-full flex-col gap-4">
      <button className="appui capsule flex h-[56px] flex-none items-center gap-2 self-start rounded-full pl-3 pr-5 text-[18px] font-semibold" onClick={() => setChoix(null)}>
        <ChevronLeft size={26} strokeWidth={1.75} /> {MORNING[edition.lang]}
      </button>
      <div className="min-h-0 grow">
        <LecteurSujet sujet={sujet} langue={edition.lang} />
      </div>
    </div>
  );
}
