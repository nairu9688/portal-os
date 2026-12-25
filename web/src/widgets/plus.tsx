import { useMemo, useState } from "react";
import { AlarmClock, Headphones, Pause, Play, Sunrise, Sunset } from "lucide-react";
import type { WidgetProps } from "./types";
import { minuteurs } from "../lib/assistantLive";
import { arreterSuite, audioBrief, basculerAudio, lancerBriefs, NOM_LANGUE, suite } from "../lib/enchainement";
import { prochaineOccurrence } from "../lib/actions";
import { useEdition, useMotDuJour, type LangueBrief } from "../lib/dailyBrief";
import { routines } from "../lib/etat";
import { useMaintenant } from "../lib/horloge";
import { useMeteo } from "../lib/meteo";
import { usePlanningPlus } from "../lib/planningPlus";
import { dernierJournal, nomJournal, ouvrirEpisode } from "../lib/rtve";
import { useRessource } from "../lib/ressource";
import { dureeTexte, heure, jourRelatif, majuscule, minSec } from "../lib/temps";
import { usePhotosVeille, veilleReglages } from "../lib/veille";
import { cx, Interrupteur } from "../ui/base";

const Titre = ({ children }: { children: React.ReactNode }) => <span className="texte-2 titre-widget truncate">{children}</span>;
const stop = (e: React.MouseEvent) => e.stopPropagation();

/* ---------------- Écouter le Daily Brief ---------------- */

const LANGUES: LangueBrief[] = ["fr", "en", "es"];

export function EcouterBrief({ taille, apercu }: WidgetProps) {
  const s = suite.use();
  const a = audioBrief.use();
  const { data } = useEdition("fr");
  const lancer = (l: LangueBrief[]) => !apercu && lancerBriefs(l);
  const petit = taille === "petit";
  if (a && !apercu)
    return (
      <div className="flex h-full flex-col justify-between gap-2" onClick={stop}>
        <Titre>Daily Brief · {NOM_LANGUE[a.langue]}</Titre>
        {!petit && <span className="line-clamp-2 text-[22px] font-semibold leading-[28px]">{a.langue === "fr" ? data?.headline : `Édition ${NOM_LANGUE[a.langue]}`}</span>}
        <div className="flex flex-col gap-2">
          <div className="h-[8px] overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-white" style={{ width: `${a.duree ? (a.position / a.duree) * 100 : 0}%` }} /></div>
          <span className="texte-2 text-[17px] tabular-nums">{minSec(a.position * 1000)} / {minSec(a.duree * 1000)}{s && s.etapes.length > 1 ? ` · ${s.index + 1} sur ${s.etapes.length}` : ""}</span>
        </div>
        <div className="flex gap-3">
          <button onClick={basculerAudio} aria-label={a.enLecture ? "Pause" : "Lecture"} className="appui flex h-[56px] grow items-center justify-center rounded-full bg-white text-encre">{a.enLecture ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}</button>
          <button onClick={arreterSuite} className="appui creux h-[56px] rounded-full px-5 text-[18px] font-semibold">Stop</button>
        </div>
      </div>
    );
  return (
    <div className="flex h-full flex-col justify-between gap-3" onClick={stop}>
      <div className="flex items-center justify-between"><Titre>Écouter le Brief</Titre><Headphones size={24} strokeWidth={1.75} className="flex-none" /></div>
      {!petit && data && <span className="line-clamp-2 text-[22px] font-semibold leading-[28px]">{data.headline}</span>}
      <div className="grid grid-cols-3 gap-2">
        {LANGUES.map((l) => (
          <button key={l} onClick={() => lancer([l])} aria-label={`Écouter en ${NOM_LANGUE[l]}`} className="appui creux h-[60px] rounded-[20px] text-[19px] font-semibold">{petit ? l.toUpperCase() : NOM_LANGUE[l]}</button>
        ))}
      </div>
      <button onClick={() => lancer(LANGUES)} className="appui flex h-[56px] items-center justify-center gap-2 rounded-full bg-white text-[19px] font-semibold text-encre"><Play size={20} fill="currentColor" /> Les trois</button>
    </div>
  );
}

/* ---------------- Prochain réveil ---------------- */

export function Reveil({ taille, apercu }: WidgetProps) {
  const liste = routines.use().filter((r) => r.reveil);
  const maintenant = useMaintenant();
  const suivants = liste.map((r) => ({ r, q: prochaineOccurrence(r, maintenant) })).sort((x, y) => (x.q?.getTime() ?? Infinity) - (y.q?.getTime() ?? Infinity));
  const { r, q } = suivants[0] ?? {};
  if (!r)
    return (
      <div className="flex h-full flex-col justify-between"><Titre>Réveil</Titre><AlarmClock size={56} strokeWidth={1.25} /><span className="text-[19px] leading-[25px]">Aucun réveil. Touche pour en créer un.</span></div>
    );
  const dans = q ? Math.round((q.getTime() - maintenant.getTime()) / 60000) : 0;
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex items-center justify-between"><Titre>{r.nom}</Titre><span onClick={stop}><Interrupteur label={`Activer ${r.nom}`} actif={r.active} onChange={(v) => !apercu && routines.set((l) => l.map((x) => (x.id === r.id ? { ...x, active: v } : x)))} /></span></div>
      <span className={cx("font-semibold tabular-nums leading-none", taille === "petit" ? "text-[72px]" : "text-[96px]", !r.active && "opacity-40")}>{r.heure.replace(/^0/, "")}</span>
      <span className="texte-2 text-[19px] leading-[25px]">{q ? `${majuscule(jourRelatif(q, maintenant))}, dans ${dureeTexte(dans)}` : "Désactivé"}{taille !== "petit" && r.reveil!.aube > 0 ? ` · lever de soleil ${r.reveil!.aube} min avant` : ""}</span>
    </div>
  );
}

/* ---------------- Prépa ---------------- */

const SansPP = () => <span className="texte-2 text-[20px] leading-[28px]">Règle Planning Plus dans les Réglages.</span>;

export function Kholles({ taille }: WidgetProps) {
  const { data } = usePlanningPlus();
  if (!data) return <SansPP />;
  const n = taille === "grand" ? 6 : taille === "moyen" ? 3 : 2;
  return (
    <div className="flex h-full flex-col gap-3">
      <Titre>Prochaines khôlles</Titre>
      {!data.kholles.length && <span className="texte-2 text-[20px]">Aucune khôlle prévue</span>}
      <div className="flex min-h-0 flex-col gap-3 overflow-hidden">
        {data.kholles.slice(0, n).map((k) => {
          const d = new Date(k.start);
          return (
            <div key={k.id} className="flex items-center gap-3">
              <span className="h-[44px] w-[6px] flex-none rounded-full" style={{ background: k.color ?? "#A9BCFF" }} />
              <span className="flex min-w-0 grow flex-col">
                <span className="truncate text-[20px] font-semibold leading-[25px]">{k.subject ?? k.short}</span>
                <span className="texte-2 truncate text-[17px] leading-[22px]">{majuscule(jourRelatif(d, new Date()))} {heure(d)}{taille !== "petit" && k.location ? ` · ${k.location}` : ""}</span>
              </span>
              {taille !== "petit" && <span className="flex-none text-[20px] font-semibold">{k.daysLeft} j</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TravailSemaine({ taille }: WidgetProps) {
  const { data } = usePlanningPlus();
  if (!data) return <SansPP />;
  const w = data.weekWork;
  const jours = w?.byDay ?? [];
  const max = Math.max(60, ...jours.map((j) => j.minutes));
  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="flex items-center justify-between"><Titre>Travail de la semaine</Titre>{taille !== "petit" && data.streak > 0 && <span className="texte-2 text-[17px]">série de {data.streak} j</span>}</div>
      <span className="text-[44px] font-semibold leading-[48px]">{dureeTexte(w?.realMinutes ?? 0)}</span>
      <div className="flex min-h-0 grow items-end gap-2">
        {jours.map((j, i) => (
          <span key={i} className="flex h-full grow flex-col items-center justify-end gap-1.5">
            <span className="w-full rounded-[8px]" style={{ height: `${Math.max(6, (j.minutes / max) * 100)}%`, background: j.isToday ? "#fff" : "rgba(255,255,255,0.35)" }} />
            <span className={cx("text-[17px] leading-[20px]", j.isToday ? "font-bold" : "texte-2")}>{j.short}</span>
          </span>
        ))}
      </div>
      {taille === "grand" && !!data.neglected?.length && (
        <div className="flex flex-col gap-2 border-t border-white/15 pt-4">
          <Titre>Matières à reprendre</Titre>
          {data.neglected.slice(0, 3).map((n) => (
            <span key={n.name} className="flex items-center gap-3 text-[20px]"><span className="h-3 w-3 rounded-full" style={{ background: n.color ?? "#fff" }} /><span className="grow font-semibold">{n.name}</span><span className="texte-2">{n.days == null ? "pas encore cette année" : `depuis ${n.days} j`}</span></span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Vacances scolaires (données ouvertes de l'Éducation nationale, zone C) ---------------- */

interface Vacances { nom: string; debut: number; fin: number }

export function useVacances() {
  return useRessource<Vacances[]>("vacances", async () => {
    const jour = new Date().toISOString().slice(0, 10);
    const q = new URLSearchParams({ select: "description,start_date,end_date,population", where: `location="Versailles" and end_date>="${jour}"`, order_by: "start_date", limit: "12" });
    const r = await fetch(`https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records?${q}`);
    if (!r.ok) throw new Error("Calendrier indisponible");
    const j = (await r.json()) as { results: { description: string; start_date: string; end_date: string; population: string }[] };
    return j.results.filter((x) => x.population !== "Enseignants" && /^Vacances|^Pont/.test(x.description)).map((x) => ({ nom: x.description, debut: Date.parse(x.start_date), fin: Date.parse(x.end_date) }));
  }, 12 * 3600_000);
}

export function VacancesWidget({ taille }: WidgetProps) {
  const { data, erreur } = useVacances();
  const t = useMaintenant().getTime();
  const reste = (ms: number) => Math.max(0, Math.ceil((ms - t) / 86400000));
  const v = data?.find((x) => x.fin > t);
  if (!v) return <div className="flex h-full flex-col justify-between"><Titre>Vacances</Titre><span className="texte-2 text-[20px]">{erreur ?? "Chargement…"}</span></div>;
  const dedans = v.debut <= t;
  const date = (ms: number) => new Date(ms).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });
  return (
    <div className="flex h-full flex-col justify-between">
      <Titre>{v.nom}</Titre>
      <span className="text-[72px] font-semibold leading-[72px] tabular-nums">{reste(dedans ? v.fin : v.debut)}<span className="text-[30px]"> j</span></span>
      <span className="texte-2 text-[19px] leading-[25px]">{dedans ? `Reprise le ${date(v.fin)}` : `À partir du ${date(v.debut)}`}</span>
      {taille === "moyen" && dedans && (
        <div className="h-[8px] overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-white" style={{ width: `${((t - v.debut) / (v.fin - v.debut)) * 100}%` }} /></div>
      )}
    </div>
  );
}

/* ---------------- Photo, mot du jour, minuteurs, journal, soleil ---------------- */

export function Photo({ taille }: WidgetProps) {
  const photos = usePhotosVeille();
  const { photosMasquees } = veilleReglages.use();
  const maintenant = useMaintenant();
  const p = photos.length ? photos[Math.floor(maintenant.getTime() / 600_000) % photos.length] : undefined;
  if (!p || photosMasquees) return <div className="flex h-full flex-col justify-between"><Titre>Photo</Titre><span className="texte-2 text-[20px] leading-[27px]">{photosMasquees ? "Photos masquées" : "Ajoute un album dans Réglages, Écran de veille."}</span></div>;
  return (
    <div className={cx("relative h-[calc(100%+48px)]", taille === "petit" ? "-m-6" : "-mx-7 -my-6")}>
      <img key={p.id} src={p.url} alt="" className="apparition h-full w-full object-cover" />
      {p.date && <span className="absolute bottom-4 left-5 rounded-full bg-black/45 px-4 py-1 text-[17px] font-medium text-white">{new Date(p.date).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}</span>}
    </div>
  );
}

export function MotDuJour({ taille }: WidgetProps) {
  const mot = useMotDuJour();
  const [vu, setVu] = useState(false);
  return (
    <div className="flex h-full flex-col justify-between" onClick={(e) => { stop(e); setVu(!vu); }}>
      <Titre>Palabra del día</Titre>
      <span className={cx("font-semibold leading-tight", taille === "petit" ? "text-[32px]" : "text-[44px]")}>{mot.mot}</span>
      <span className="flex min-h-[56px] flex-col justify-end">
        {vu ? <span className="apparition text-[21px] font-medium leading-[27px]">{mot.sens}</span> : <span className="texte-2 text-[18px]">Touche pour la traduction</span>}
        {taille === "moyen" && mot.exemple && <span className="texte-2 line-clamp-2 text-[19px] italic leading-[26px]">{mot.exemple}</span>}
      </span>
    </div>
  );
}

export function Minuteurs({ taille, apercu }: WidgetProps) {
  const liste = minuteurs.use();
  const maintenant = useMaintenant("seconde").getTime();
  const durees = taille === "petit" ? [5, 10, 25, 45] : [1, 3, 5, 10, 15, 25, 45, 60];
  const lancer = (n: number) => !apercu && minuteurs.set((l) => [...l, { id: Date.now(), nom: "Minuteur", fin: Date.now() + n * 60_000 }]);
  const m = liste[0];
  return (
    <div className="flex h-full flex-col gap-3" onClick={stop}>
      <div className="flex items-center justify-between"><Titre>Minuteur</Titre>{m && <button onClick={() => minuteurs.set((l) => l.slice(1))} className="texte-2 min-h-[44px] text-[18px] font-semibold">Annuler</button>}</div>
      {m ? (
        <span className="m-auto text-[72px] font-semibold tabular-nums">{minSec(m.fin - maintenant)}</span>
      ) : (
        <div className={cx("grid min-h-0 grow gap-2", taille === "petit" ? "grid-cols-2" : "grid-cols-4")}>
          {durees.map((n) => <button key={n} onClick={() => lancer(n)} className="appui creux min-h-[56px] rounded-[20px] text-[20px] font-semibold">{n} min</button>)}
        </div>
      )}
    </div>
  );
}

export function Telediario({ taille, apercu }: WidgetProps) {
  const { data, erreur } = useRessource("widget-telediario", dernierJournal, 15 * 60_000);
  if (!data) return <div className="flex h-full flex-col justify-between"><Titre>Telediario</Titre><span className="texte-2 text-[20px]">{erreur ? "RTVE ne répond pas" : "Chargement…"}</span></div>;
  const { programme, episode } = data;
  const d = new Date(episode.date);
  return (
    <div
      className={cx("flex h-[calc(100%+48px)] flex-col justify-between p-6 text-white", taille === "petit" ? "-m-6" : "-mx-7 -my-6")}
      style={{ background: `linear-gradient(180deg, rgba(0,0,0,0.25), rgba(0,0,0,0.75)), center / cover url("${episode.image ?? ""}"), #7a1622` }}
      onClick={(e) => { stop(e); if (!apercu) ouvrirEpisode(programme, episode); }}
    >
      <span className="titre-widget truncate">{nomJournal(programme)}</span>
      <span className="flex items-end justify-between gap-3">
        <span className="text-[19px] font-medium leading-[25px]">{majuscule(jourRelatifPasse(d))}, {heure(d)}{taille !== "petit" ? ` · ${Math.round(episode.duree / 60)} min` : ""}</span>
        <span className="flex h-[60px] w-[60px] flex-none items-center justify-center rounded-full bg-white text-encre"><Play size={26} fill="currentColor" /></span>
      </span>
    </div>
  );
}

const jourRelatifPasse = (d: Date) => {
  const j = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
  return j <= 0 ? "aujourd'hui" : j === 1 ? "hier" : d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric" });
};

export function Soleil({ taille }: WidgetProps) {
  const { data } = useMeteo();
  const t = useMaintenant().getTime();
  const [lever, coucher] = useMemo(() => [data?.lever, data?.coucher].map((x) => (x ? new Date(x) : null)), [data?.lever, data?.coucher]);
  if (!lever || !coucher) return <div className="flex h-full flex-col justify-between"><Titre>Soleil</Titre><span className="texte-2 text-[20px]">Chargement…</span></div>;
  const p = Math.max(0, Math.min(1, (t - lever.getTime()) / (coucher.getTime() - lever.getTime())));
  const jour = p > 0 && p < 1;
  const a = Math.PI * (1 - p);
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex items-center justify-between"><Titre>Soleil</Titre>{taille !== "petit" && <span className="texte-2 text-[17px]">{dureeTexte(Math.round((coucher.getTime() - lever.getTime()) / 60000))} de jour</span>}</div>
      <svg viewBox="0 0 220 116" className="mx-auto min-h-0 w-full max-w-[300px] grow" aria-hidden>
        <path d="M10 108 A100 100 0 0 1 210 108" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
        <path d="M10 108 A100 100 0 0 1 210 108" fill="none" stroke="#FFC93C" strokeWidth="4" pathLength={1} strokeDasharray={`${p} 1`} />
        {jour && <circle cx={110 + 100 * Math.cos(a)} cy={108 - 100 * Math.sin(a)} r="9" fill="#FFC93C" />}
      </svg>
      <div className="flex justify-between text-[20px] font-semibold tabular-nums">
        <span className="flex items-center gap-2"><Sunrise size={22} strokeWidth={1.75} />{heure(lever)}</span>
        <span className="flex items-center gap-2"><Sunset size={22} strokeWidth={1.75} />{heure(coucher)}</span>
      </div>
    </div>
  );
}
