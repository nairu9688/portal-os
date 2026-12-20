import { useState } from "react";
import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Mic, SendHorizontal, Sun } from "lucide-react";
import type { WidgetProps } from "./types";
import { reglages } from "../lib/etat";
import { useMaintenant } from "../lib/horloge";
import { dateLongue, heure, heure2, salutation, JOURS } from "../lib/temps";
import { familleMeteo, libelleMeteo, useMeteo, type FamilleMeteo } from "../lib/meteo";
import { useAnki, useAgenda } from "../lib/sources";
import { ouvrirAssistant } from "../lib/assistantLive";
import { photoDe, sujets, useEdition, type Edition, type LangueBrief } from "../lib/dailyBrief";
import { envoyer, resumeDuJour } from "../lib/assistant";
import { cx, Exemple, Segments } from "../ui/base";
import { Cadran } from "../ui/Cadran";
import { STYLES_RONDS, styleValide, type InfoHorloge } from "../lib/horloges";
import type { IA } from "../lib/types";

/* ---------------- Horloge ---------------- */

export function Horloge({ taille }: WidgetProps) {
  const r = reglages.use();
  const style = styleValide(r.horloge.style);
  const infos = r.horloge.infos;
  const analogique = STYLES_RONDS.includes(style);
  const maintenant = useMaintenant(analogique ? "seconde" : "minute");
  const info = useInfoHorloge(infos, maintenant);

  if (taille === "petit") {
    return (
      <div className="flex h-full flex-col justify-between">
        <span className="texte-2 titre-widget">{dateLongue(maintenant)}</span>
        <Cadran date={maintenant} style={style} taille={analogique ? 150 : style === "flip" ? 62 : 92} className={analogique ? "self-center" : undefined} />
        <span className="text-[20px] font-medium leading-[26px]">{salutation(maintenant, r.prenom)}</span>
      </div>
    );
  }

  if (analogique) {
    return (
      <div className={cx("flex h-full gap-6", taille === "grand" ? "flex-col items-center justify-between" : "items-center")}>
        <Cadran date={maintenant} style={style} taille={taille === "grand" ? 380 : 230} className="flex-none" />
        <div className={cx("flex min-w-0 flex-col gap-2", taille === "grand" && "items-center text-center")}>
          <span className="text-[30px] font-medium leading-[36px]">{salutation(maintenant, r.prenom)}</span>
          <span className="text-[22px] font-semibold leading-[28px]">{dateLongue(maintenant)}</span>
          {info && infos !== "date" && <span className="texte-2 text-[20px] leading-[26px]">{info}</span>}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between">
      <Cadran date={maintenant} style={style} taille={style === "flip" ? 104 : 136} />
      {taille === "grand" && (
        <div className="flex flex-col gap-2">
          <span className="text-[24px] font-semibold leading-[30px]">{dateLongue(maintenant)}</span>
          <ProchainEvenement />
        </div>
      )}
      <div className="flex w-full items-end justify-between gap-4">
        <span className="text-[30px] font-medium leading-[36px]">{salutation(maintenant, r.prenom)}</span>
        {info && <span className="texte-2 min-w-0 truncate text-[20px] font-medium leading-[26px]" data-testid="info-horloge">{info}</span>}
      </div>
    </div>
  );
}

/** Texte de la ligne d'infos choisie dans les Réglages. */
function useInfoHorloge(infos: InfoHorloge, maintenant: Date): string {
  const anki = useAnki().data;
  const meteo = useMeteo().data;
  const { data: agenda } = useAgenda();
  switch (infos) {
    case "date":
      return dateLongue(maintenant);
    case "meteo":
      return meteo ? `${meteo.temperature}° · ${libelleMeteo(meteo.code)}` : "";
    case "prochain": {
      const p = agenda?.evenements.find((e) => e.fin > maintenant);
      return p ? `${heure2(p.debut)} · ${p.titre}` : "Rien de prévu";
    }
    case "prepa":
      return anki ? `${anki.dues} cartes · série ${anki.serie} j` : "";
    default:
      return "";
  }
}

/* ---------------- Météo ---------------- */

export function IconeMeteo({ famille, taille = 28 }: { famille: FamilleMeteo; taille?: number }) {
  const p = { size: taille, strokeWidth: 1.5 };
  switch (famille) {
    case "soleil":
      return <Sun {...p} />;
    case "eclaircies":
      return <CloudSun {...p} />;
    case "nuages":
      return <Cloud {...p} />;
    case "pluie":
      return <CloudRain {...p} />;
    case "neige":
      return <CloudSnow {...p} />;
    case "orage":
      return <CloudLightning {...p} />;
    case "brouillard":
      return <CloudFog {...p} />;
  }
}

export function Meteo({ taille }: WidgetProps) {
  const { ville } = reglages.use();
  const { data: m, erreur } = useMeteo();
  if (!m)
    return (
      <div className="flex h-full flex-col justify-between">
        <span className="titre-widget">{ville.nom}</span>
        <span className="texte-2 text-[20px]">{erreur ? "Météo indisponible" : "Chargement…"}</span>
      </div>
    );

  const actuel = (
    <>
      <span className="text-[76px] font-light leading-[76px]">{m.temperature}°</span>
      <div className="flex flex-col">
        <span className="text-[19px] font-medium leading-[24px]">{libelleMeteo(m.code)}</span>
        <span className="texte-2 text-[17px] leading-[22px]">
          Max {m.max}° · min {m.min}°
        </span>
      </div>
    </>
  );

  if (taille === "petit")
    return (
      <div className="flex h-full flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="titre-widget">{ville.nom}</span>
          <IconeMeteo famille={familleMeteo(m.code)} />
        </div>
        {actuel}
      </div>
    );

  const heures = m.heures.filter((_, i) => i % 2 === 0).slice(0, taille === "moyen" ? 4 : 6);
  return (
    <div className="flex h-full flex-col justify-between gap-4">
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-2">
          <span className="titre-widget">{ville.nom}</span>
          {actuel}
        </div>
        <IconeMeteo famille={familleMeteo(m.code)} taille={56} />
      </div>
      <div className="flex justify-between">
        {heures.map((h) => (
          <div key={h.heure} className="flex flex-col items-center gap-1">
            <span className="texte-2 text-[17px]">{h.heure} h</span>
            <IconeMeteo famille={familleMeteo(h.code)} taille={26} />
            <span className="text-[20px] font-medium">{h.temperature}°</span>
          </div>
        ))}
      </div>
      {taille === "grand" && (
        <div className="flex flex-col gap-3 border-t border-white/15 pt-4">
          {m.jours.slice(1, 5).map((j) => (
            <div key={j.date} className="flex items-center gap-4 text-[20px]">
              <span className="w-[120px] font-medium capitalize">{JOURS[new Date(j.date + "T12:00").getDay()]}</span>
              <IconeMeteo famille={familleMeteo(j.code)} taille={26} />
              <span className="texte-2 grow">{libelleMeteo(j.code)}</span>
              <span className="tabular-nums">
                {j.max}° <span className="texte-2">{j.min}°</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Daily Brief ---------------- */

const SIGLE_LANGUE: Record<LangueBrief, string> = { fr: "FR", en: "EN", es: "ES" };

/** Photo d'une info du Morning Brief : celle de son article, sinon la première de l'édition. */
function photoMatin(e: Edition, storyId?: string) {
  const tous = sujets(e);
  const s = storyId ? tous.find((x) => x.id === storyId) : undefined;
  return (s && photoDe(s)) ?? tous.map(photoDe).find(Boolean);
}

/** Widget Daily Brief dans une langue : le Morning Brief, avec photo. */
function BriefWidget({ taille, langue }: WidgetProps & { langue: LangueBrief }) {
  const { data } = useEdition(langue);
  if (!data) return <span className="texte-2">Chargement…</span>;
  const matin = data.morningBrief;
  const photo = photoMatin(data, matin[0]?.storyId);
  const fondPhoto = photo ? `linear-gradient(180deg, rgba(0,0,0,0.05), rgba(0,0,0,0.75)), center / cover url("${photo.src}")` : "linear-gradient(135deg, rgba(27,42,92,0.95), rgba(60,80,140,0.7))";
  const pastille = (
    <span className="flex items-center gap-2">
      <Exemple visible={data.exemple} />
      <span className="rounded-full bg-white px-3 text-[17px] font-bold leading-[26px] text-encre">{SIGLE_LANGUE[langue]}</span>
    </span>
  );

  if (taille === "petit")
    return (
      <div className="-m-6 flex h-[calc(100%+48px)] flex-col justify-between p-6 text-white" style={{ background: fondPhoto }}>
        <div className="flex items-center justify-between">
          <span className="titre-widget text-white/85">Daily Brief</span>
          <span className="rounded-full bg-white px-3 text-[17px] font-bold leading-[26px] text-encre">{SIGLE_LANGUE[langue]}</span>
        </div>
        <span className="line-clamp-4 text-[22px] font-bold leading-[28px] drop-shadow">{data.headline}</span>
      </div>
    );

  if (taille === "moyen")
    return (
      <div className="flex h-full gap-5">
        <div className="w-[200px] flex-none rounded-[22px]" style={{ background: fondPhoto }} />
        <div className="flex min-w-0 grow flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="texte-2 titre-widget">Daily Brief</span>
            {pastille}
          </div>
          {matin.slice(0, 3).map((m, i) => (
            <span key={i} className="line-clamp-2 text-[18px] leading-[24px]">
              <span className="font-bold">{m.lead}</span> <span className="texte-2">{m.text}</span>
            </span>
          ))}
        </div>
      </div>
    );

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="relative h-[220px] flex-none overflow-hidden rounded-[24px] p-4" style={{ background: fondPhoto }}>
        <span className="absolute right-4 top-4">{pastille}</span>
        <span className="absolute bottom-3 left-4 right-4 line-clamp-2 text-[24px] font-bold leading-[29px] text-white drop-shadow">{data.headline}</span>
      </div>
      <span className="texte-2 titre-widget">Morning Brief · {heure(new Date(data.generatedAt))}</span>
      <ol className="flex min-h-0 flex-col gap-2">
        {matin.slice(0, 5).map((m, i) => (
          <li key={i} className="flex gap-3">
            <span className="w-[26px] flex-none text-[17px] font-semibold leading-[25px] text-[#A9BCFF]">{String(i + 1).padStart(2, "0")}</span>
            <span className="line-clamp-2 text-[18px] leading-[25px]">
              <span className="font-bold">{m.lead}</span> <span className="texte-2">{m.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export const DailyBrief = (p: WidgetProps) => <BriefWidget {...p} langue="fr" />;
export const DailyBriefEn = (p: WidgetProps) => <BriefWidget {...p} langue="en" />;
export const DailyBriefEs = (p: WidgetProps) => <BriefWidget {...p} langue="es" />;

/* ---------------- Assistant ---------------- */

const IAS: { valeur: IA; libelle: string }[] = [
  { valeur: "claude", libelle: "Claude" },
  { valeur: "gemini", libelle: "Gemini" },
  { valeur: "muse", libelle: "Muse" },
];

export function Assistant({ taille, apercu }: WidgetProps) {
  const r = reglages.use();
  const [ia, setIa] = useState<IA>(r.iaParDefaut);
  const [question, setQuestion] = useState("");
  const [retour, setRetour] = useState<string | null>(null);
  const resume = resumeDuJour();
  const nom = r.ia[ia].nom;

  const soumettre = () => {
    const res = envoyer(ia, question);
    setRetour(res.message);
    if (res.ok) setQuestion("");
  };

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="titre-widget" style={{ opacity: 0.75 }}>
          Assistant
        </span>
        <Segments options={IAS} valeur={ia} onChange={setIa} taille="compact" creux />
      </div>
      <span className="text-[24px] font-bold leading-[30px]">{resume.titre}</span>
      <span className={cx("text-[20px] leading-[28px] opacity-90", taille === "grand" ? "" : "line-clamp-2")}>{retour ?? resume.texte}</span>
      {taille === "grand" && (
        <div className="texte-2 mt-2 flex flex-col gap-2 text-[19px] leading-[26px]">
          <span>La demande s'ouvre dans l'app {nom}, préremplie. La mémoire est jointe si l'option est active.</span>
        </div>
      )}
      <form
        className="mt-auto flex items-center gap-3 rounded-full border border-white/30 bg-white/15 py-2 pl-6 pr-2"
        onSubmit={(e) => {
          e.preventDefault();
          soumettre();
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <input
          className="min-w-0 grow bg-transparent text-[19px] font-medium leading-[24px] text-inherit outline-none placeholder:text-white/75"
          placeholder={`Dis « ${nom} »…`}
          value={question}
          disabled={apercu}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button
          type={question.trim() ? "submit" : "button"}
          aria-label={question.trim() ? "Envoyer" : "Parler"}
          className="appui flex h-14 w-14 flex-none items-center justify-center rounded-full bg-white text-encre"
          onClick={(e) => {
            if (question.trim()) return;
            e.stopPropagation();
            if (!apercu) ouvrirAssistant();
          }}
        >
          {question.trim() ? <SendHorizontal size={24} strokeWidth={1.75} /> : <Mic size={26} strokeWidth={1.75} />}
        </button>
      </form>
    </div>
  );
}

/* Utilisé par le widget Horloge grand et l'écran portrait */
export function ProchainEvenement() {
  const { data } = useAgenda();
  const maintenant = useMaintenant();
  const prochain = data?.evenements.find((e) => e.fin > maintenant);
  if (!prochain) return null;
  return (
    <span className="texte-2 text-[20px]">
      {heure2(prochain.debut)} · {prochain.titre}
    </span>
  );
}
