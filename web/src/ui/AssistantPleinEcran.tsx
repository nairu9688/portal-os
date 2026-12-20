import { useEffect, useRef, useState } from "react";
import { BellRing, Check, SendHorizontal, Timer, X } from "lucide-react";
import { assistant, ecrireAssistant, fermerAssistant, minuteurs, type Carte, type Phase } from "../lib/assistantLive";
import { reglages } from "../lib/etat";
import { memoire } from "../lib/store";
import { useMaintenant } from "../lib/horloge";
import { BoutonRond, cx } from "./base";

const LIBELLE: Record<Phase, string> = {
  repos: "En pause",
  connexion: "Connexion…",
  ecoute: "Je t'écoute",
  parle: "Je réponds",
  "fin-proche": "La session va se terminer",
};

const CHEMIN_ETOILE = "M50 0 C53 27 73 47 100 50 C73 53 53 73 50 100 C47 73 27 53 0 50 C27 47 47 27 50 0 Z";

/** Petite étoile de Gemini (bouton de la barre du haut). */
export function EtoileMini({ taille = 22 }: { taille?: number }) {
  return (
    <svg viewBox="0 0 100 100" width={taille} height={taille} aria-hidden>
      <defs>
        <linearGradient id="degrade-gemini-mini" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4285F4" />
          <stop offset="45%" stopColor="#9B72CB" />
          <stop offset="100%" stopColor="#D96570" />
        </linearGradient>
      </defs>
      <path d={CHEMIN_ETOILE} fill="url(#degrade-gemini-mini)" />
    </svg>
  );
}

/** Étoile à quatre branches de Gemini, animée : elle tourne à la connexion, respire avec la voix de Naïm, pulse quand elle répond. */
function Etoile({ phase, niveau }: { phase: Phase; niveau: number }) {
  const echelle = phase === "ecoute" ? 1 + Math.min(0.3, niveau * 4) : phase === "repos" ? 0.9 : 1;
  // Branches concaves : la forme de l'étoile de Gemini.
  const chemin = CHEMIN_ETOILE;
  return (
    <div className="relative flex h-[120px] w-[120px] flex-none items-center justify-center" aria-hidden data-testid="etoile-assistant">
      <div
        className={cx("absolute inset-2 rounded-full bg-gradient-to-br from-[#4285F4] via-[#9B72CB] to-[#D96570] blur-2xl", phase === "parle" || phase === "ecoute" ? "etoile-halo" : "opacity-30")}
      />
      <div className="relative h-[96px] w-[96px] transition-transform duration-150" style={{ transform: `scale(${echelle})` }}>
        <svg viewBox="0 0 100 100" className={cx("h-full w-full drop-shadow-[0_6px_18px_rgba(66,133,244,0.45)]", phase === "connexion" && "etoile-connexion", phase === "parle" && "etoile-parle")}>
          <defs>
            <linearGradient id="degrade-gemini" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#4285F4" />
              <stop offset="45%" stopColor="#9B72CB" />
              <stop offset="100%" stopColor="#D96570" />
            </linearGradient>
            <clipPath id="forme-gemini">
              <path d={chemin} />
            </clipPath>
          </defs>
          <g clipPath="url(#forme-gemini)">
            {/* Le dégradé tourne à l'intérieur de l'étoile quand elle parle ou écoute. */}
            <rect x="-25" y="-25" width="150" height="150" fill="url(#degrade-gemini)" className={phase === "parle" || phase === "ecoute" ? "etoile-degrade-tourne" : ""} />
          </g>
        </svg>
      </div>
    </div>
  );
}

function CarteVisuelle({ c }: { c: Carte }) {
  return (
    <div className="apparition panneau flex flex-col gap-3 p-6" data-testid="carte-assistant">
      <div className="flex flex-col">
        <span className="text-[26px] font-semibold leading-[32px]">{c.titre}</span>
        {c.sousTitre && <span className="texte-2 text-[18px]">{c.sousTitre}</span>}
      </div>
      {c.texte && (c.type === "citation" ? <p className="border-l-[3px] border-[#A9BCFF] pl-4 text-[22px] italic leading-[32px]">« {c.texte} »</p> : <p className="text-[21px] leading-[31px]">{c.texte}</p>)}
      {c.elements && c.type === "chiffres" && (
        <div className="grid grid-cols-2 gap-3">
          {c.elements.map((e, i) => (
            <div key={i} className="creux flex flex-col rounded-[20px] p-4">
              <span className="text-[30px] font-semibold leading-[36px]">{e.valeur ?? e.titre}</span>
              <span className="texte-2 text-[18px] leading-[24px]">{e.valeur ? e.titre : e.detail}</span>
            </div>
          ))}
        </div>
      )}
      {c.elements && c.type !== "chiffres" && (
        <ol className="flex flex-col gap-3">
          {c.elements.map((e, i) => (
            <li key={i} className="flex gap-4">
              <span className={cx("flex-none text-[19px] font-semibold leading-[28px] text-[#A9BCFF]", c.type === "etapes" ? "w-[30px]" : "w-[14px]")}>
                {c.type === "etapes" ? String(i + 1).padStart(2, "0") : "·"}
              </span>
              <span className="flex flex-col">
                <span className="text-[21px] font-semibold leading-[28px]">
                  {e.titre}
                  {e.valeur && <span className="texte-2 font-normal"> · {e.valeur}</span>}
                </span>
                {e.detail && <span className="texte-2 text-[19px] leading-[27px]">{e.detail}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
      {c.colonnes && c.lignes && (
        <table className="w-full border-collapse text-left text-[18px]">
          <thead>
            <tr>
              {c.colonnes.map((col) => (
                <th key={col} className="texte-2 border-b border-white/20 pb-2 pr-3 font-semibold">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {c.lignes.map((l, i) => (
              <tr key={i}>
                {l.map((v, j) => (
                  <td key={j} className={cx("border-b border-white/10 py-2 pr-3 leading-[25px]", j === 0 && "font-semibold")}>
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/** L'assistant vocal en quasi plein écran : sphère, transcription, réponse, cartes visuelles. */
export function AssistantPleinEcran() {
  const a = assistant.use();
  const { nom } = reglages.use().assistant;
  const [texte, setTexte] = useState("");
  const reponse = useRef<HTMLDivElement>(null);
  useEffect(() => {
    reponse.current?.scrollTo({ top: reponse.current.scrollHeight, behavior: "smooth" });
  }, [a.reponse]);
  if (!a.ouvert) return null;
  const avecCartes = a.cartes.length > 0;

  return (
    <div className="absolute inset-0 z-40 flex flex-col gap-6 bg-black/60 p-10 text-white backdrop-blur-2xl" data-testid="assistant-vocal">
      <div className="flex items-center gap-6">
        <Etoile phase={a.phase} niveau={a.niveau} />
        <div className="flex min-w-0 grow flex-col">
          <span className="text-[34px] font-semibold leading-[40px]">{nom}</span>
          <span className="text-[20px] text-white/70" role="status">
            {a.erreur ?? LIBELLE[a.phase]}
            {a.cle === "secours" && !a.erreur && " · clé payante"}
          </span>
        </div>
        {a.action && (
          <span className="apparition flex items-center gap-2 rounded-full bg-white/15 px-5 py-3 text-[19px] font-semibold">
            <Check size={22} /> {a.action}
          </span>
        )}
        <BoutonRond label="Fermer l'assistant" onClick={fermerAssistant} taille={64}>
          <X size={30} strokeWidth={1.75} />
        </BoutonRond>
      </div>

      <div className="flex min-h-0 grow gap-8">
        <div className="flex min-w-0 grow flex-col gap-5">
          {a.entendu && <p className="text-[24px] italic leading-[32px] text-white/65">« {a.entendu.trim()} »</p>}
          <div ref={reponse} className="defile min-h-0 grow">
            <p className={cx("font-medium", avecCartes ? "text-[30px] leading-[42px]" : "text-[38px] leading-[52px]")}>
              {a.reponse.trim() || (a.phase === "ecoute" && !a.entendu ? `Parle, ${nom} t'écoute.` : "")}
            </p>
          </div>
        </div>
        {avecCartes && (
          <div className="defile flex w-[520px] flex-none flex-col gap-4 pr-1">
            {[...a.cartes].reverse().map((c) => (
              <CarteVisuelle key={c.id} c={c} />
            ))}
          </div>
        )}
      </div>

      <form
        className="flex items-center gap-3 rounded-full border border-white/25 bg-white/10 py-2 pl-7 pr-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (texte.trim()) ecrireAssistant(texte.trim());
          setTexte("");
        }}
      >
        <input
          className="min-w-0 grow bg-transparent text-[21px] outline-none placeholder:text-white/55"
          placeholder="Ou écris ta demande…"
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
        />
        <button type="submit" aria-label="Envoyer" className="appui flex h-[56px] w-[56px] items-center justify-center rounded-full bg-white text-encre">
          <SendHorizontal size={24} strokeWidth={1.75} />
        </button>
      </form>
    </div>
  );
}

/** Bip de fin de minuteur (Web Audio, sans fichier son). */
function sonner() {
  try {
    const ctx = new AudioContext();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.4, ctx.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.28);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.3);
    });
  } catch {
    /* pas de son disponible */
  }
}

const reste = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s >= 3600 ? `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Minuteurs terminés, en attente d'être vus. */
export const minuteursFinis = memoire<string[]>([]);
const finis = minuteursFinis;

/** Surveille les minuteurs (partout dans Portal OS) et sonne à la fin. */
export function SonnerieMinuteurs() {
  const liste = minuteurs.use();
  const maintenant = useMaintenant("seconde");
  useEffect(() => {
    const termines = liste.filter((m) => m.fin <= maintenant.getTime());
    if (!termines.length) return;
    sonner();
    finis.set((f) => [...f, ...termines.map((m) => m.nom)]);
    minuteurs.set((l) => l.filter((m) => m.fin > maintenant.getTime()));
  }, [maintenant, liste]);
  return null;
}

/** Minuteurs en cours et terminés : pastilles affichées à la place de la date, dans la barre du haut. */
export function MinuteursActifs() {
  const liste = minuteurs.use();
  const termines = finis.use();
  const maintenant = useMaintenant("seconde");
  if (!liste.length && !termines.length) return null;
  return (
    <div className="flex min-w-0 items-center gap-3" data-testid="minuteurs">
      {liste.map((m) => (
        <button
          key={m.id}
          onClick={() => minuteurs.set((l) => l.filter((x) => x.id !== m.id))}
          className="capsule appui flex h-[52px] flex-none items-center gap-3 rounded-full px-5 text-[19px] font-semibold tabular-nums"
          aria-label={`Annuler le minuteur ${m.nom}`}
        >
          <Timer size={22} strokeWidth={1.75} /> {m.nom} · {reste(m.fin - maintenant.getTime())}
        </button>
      ))}
      {termines.map((n, i) => (
        <button
          key={n + i}
          onClick={() => finis.set((f) => f.filter((_, j) => j !== i))}
          className="flex h-[52px] flex-none animate-pulse items-center gap-3 rounded-full bg-[#E5484D] px-5 text-[19px] font-semibold text-white"
        >
          <BellRing size={22} /> {n} terminé
        </button>
      ))}
    </div>
  );
}

