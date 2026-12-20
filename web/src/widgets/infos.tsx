import { useState } from "react";
import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, Sun } from "lucide-react";
import type { WidgetProps } from "./types";
import { reglages } from "../lib/etat";
import { useMaintenant } from "../lib/horloge";
import { dateLongue, heure, heure2, salutation, JOURS } from "../lib/temps";
import { familleMeteo, libelleMeteo, useMeteo, type FamilleMeteo } from "../lib/meteo";
import { useAnki, useAgenda } from "../lib/sources";
import { ouvrirAssistant } from "../lib/assistantLive";
import { icone } from "../lib/apps";
import logoGemini from "../assets/gemini.svg";
import { photoDe, sujets, useEdition, type Edition, type LangueBrief } from "../lib/dailyBrief";
import { resumeDuJour } from "../lib/assistant";
import { bridge } from "../lib/bridge";
import { cx, Exemple } from "../ui/base";
import { Cadran } from "../ui/Cadran";
import { STYLES_RONDS, styleValide, type InfoHorloge } from "../lib/horloges";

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

/** Les trois assistants vocaux : un toucher lance une conversation en direct. */
const ASSISTANTS = [
  { id: "gemini", nom: "Gemini", appel: "hey Gemini", paquet: "" },
  { id: "claude", nom: "Claude", appel: "app Claude", paquet: "com.anthropic.claude" },
  { id: "muse", nom: "Muse", appel: "hey Muse", paquet: "com.facebook.aura" },
] as const;

function LogoAssistant({ id, paquet, taille }: { id: string; paquet: string; taille: number }) {
  const src = id === "gemini" ? logoGemini : paquet ? icone(paquet) : "";
  return src ? (
    <img src={src} alt="" draggable={false} style={{ width: taille, height: taille }} className={cx("object-contain", id !== "gemini" && "rounded-[22%]")} />
  ) : (
    <span className="flex items-center justify-center rounded-[22%] bg-white/20 text-[24px] font-bold" style={{ width: taille, height: taille }}>
      {id[0].toUpperCase()}
    </span>
  );
}

export function Assistant({ taille, apercu }: WidgetProps) {
  const [retour, setRetour] = useState<string | null>(null);
  const resume = resumeDuJour();
  const lancer = (id: string) => {
    if (apercu) return;
    setRetour(null);
    if (id === "gemini") ouvrirAssistant();
    else if (id === "muse") !bridge.museAppel() && setRetour("Muse n'est pas installée sur le Portal.");
    else if (!bridge.claudeVocal()) setRetour("L'app Claude ne s'ouvre pas sans les services Google.");
  };
  const grand = taille === "grand";
  const logo = grand ? 92 : taille === "petit" ? 52 : 64;
  return (
    <div className="flex h-full flex-col gap-3" onClick={(e) => e.stopPropagation()}>
      <span className="titre-widget" style={{ opacity: 0.75 }}>
        Assistants
      </span>
      {grand && (
        <div className="flex flex-col">
          <span className="text-[24px] font-bold leading-[30px]">{resume.titre}</span>
          <span className="texte-2 line-clamp-2 text-[20px] leading-[28px]">{resume.texte}</span>
        </div>
      )}
      <div className={cx("grid min-h-0 grow gap-3", taille === "petit" ? "grid-cols-1" : "grid-cols-3")}>
        {(taille === "petit" ? ASSISTANTS.slice(0, 1) : ASSISTANTS).map((a) => (
          <button
            key={a.id}
            onClick={() => lancer(a.id)}
            className="appui creux flex min-h-[56px] flex-col items-center justify-center gap-2 rounded-[24px] p-3"
            aria-label={`Parler avec ${a.nom}`}
          >
            <LogoAssistant id={a.id} paquet={a.paquet} taille={logo} />
            <span className={cx("font-semibold", grand ? "text-[22px]" : "text-[19px]")}>{a.nom}</span>
            {taille !== "petit" && <span className="texte-2 text-[17px]">« {a.appel} »</span>}
          </button>
        ))}
      </div>
      {retour && <span className="text-[17px] text-[#FCA5A5]">{retour}</span>}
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
