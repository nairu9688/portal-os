import { useEffect, useRef, useState, type PointerEvent as PE, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft, Bell, BookOpen, CalendarDays, Camera, CameraOff, FastForward, GraduationCap, Grid2x2, Home, Keyboard, Languages, LayoutGrid, Moon, MousePointer2, Music, Newspaper,
  Pause, Play, Rewind, Settings, Sparkles, StickyNote, Sun, Timer, Tv, Volume2, X, Clock, Image as ImageIcone, Radio, SendHorizontal, Share,
} from "lucide-react";
import verre from "../../../design/wallpapers/verre-graphite.jpg";
import aube from "../../../design/wallpapers/aube-lac.jpg";
import logoGemini from "../assets/gemini.svg";
import { WATCH, resoudre } from "../data/apps";
import { TuileWatch } from "../ui/LogosWatch";
import { agir, annoncer, associer, couperCameraPortal, envoyer, fermerCamera, nouvelId, ouvrirCamera, regler, useEtat, type Etat } from "./connexion";
import { ECRANS_TELECOMMANDE, type MediaDistant } from "./protocole";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

type Onglet = "pave" | "musique" | "portal" | "apps";
const ONGLETS: { id: Onglet; nom: string; Icone: typeof Home }[] = [
  { id: "pave", nom: "Pavé", Icone: MousePointer2 },
  { id: "musique", nom: "Musique", Icone: Music },
  { id: "portal", nom: "Portal", Icone: LayoutGrid },
  { id: "apps", nom: "Apps", Icone: Grid2x2 },
];

export function TelecommandeApp() {
  const e = useEtat();
  const [onglet, setOnglet] = useState<Onglet>("pave");
  const theme = e.web?.theme ?? "verre";
  return (
    <div className="relative h-full w-full overflow-hidden" style={{ color: "var(--texte)" }}>
      <img src={theme === "aube" ? aube : verre} alt="" className="absolute inset-0 h-full w-full object-cover" />
      <div className={cx("absolute inset-0", theme === "aube" ? "bg-[#1E1C28]/50" : "bg-black/30")} />
      {e.phase === "association" ? (
        <Association />
      ) : (
        <div className="relative mx-auto flex h-full max-w-[560px] flex-col gap-4 px-4" style={{ paddingTop: "calc(var(--haut) + 12px)", paddingBottom: "calc(var(--bas) + 10px)" }}>
          <Entete e={e} />
          <main className={cx("flex min-h-0 grow flex-col transition-opacity", e.phase !== "connecte" && "pointer-events-none opacity-40")}>
            {onglet === "pave" && <Pave e={e} ouvrirMusique={() => setOnglet("musique")} />}
            {onglet === "musique" && <Musique e={e} />}
            {onglet === "portal" && <Portal e={e} />}
            {onglet === "apps" && <Apps e={e} />}
          </main>
          <nav className="capsule grid flex-none grid-cols-4 gap-1 p-1.5">
            {ONGLETS.map(({ id, nom, Icone }) => (
              <button
                key={id}
                onClick={() => setOnglet(id)}
                aria-current={onglet === id ? "page" : undefined}
                className={cx("appui flex h-[60px] flex-col items-center justify-center gap-0.5 rounded-full text-[17px] leading-[20px]", onglet === id ? "bg-white font-semibold text-encre" : "font-medium")}
              >
                <Icone size={22} strokeWidth={1.75} />
                {nom}
              </button>
            ))}
          </nav>
        </div>
      )}
      {e.annonce && (
        <div key={e.annonce.id} role="status" className="feuille pointer-events-none absolute inset-x-4 z-50 flex justify-center" style={{ bottom: "calc(var(--bas) + 96px)" }}>
          <span className={cx("rounded-[24px] px-5 py-3 text-center text-[18px] font-semibold leading-[24px] shadow-xl", e.annonce.ok ? "bg-white text-encre" : "bg-[#7A1F2B] text-white")}>{e.annonce.texte}</span>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Association                                                         */
/* ------------------------------------------------------------------ */

function Association() {
  const [code, setCode] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  async function valider(c: string) {
    setEnCours(true);
    setErreur(null);
    const r = await associer(c);
    setEnCours(false);
    if (r) {
      setErreur(r);
      setCode("");
    }
  }
  return (
    <div className="relative mx-auto flex h-full max-w-[460px] flex-col justify-center gap-6 px-6">
      <h1 className="text-[34px] font-semibold leading-[40px]">Associer ce téléphone</h1>
      <p className="texte-2 text-[20px] leading-[28px]">Sur le Portal, ouvre Réglages, Télécommande, puis touche « Associer ». Vise le QR code, ou tape ici le code affiché.</p>
      <input
        aria-label="Code à 6 chiffres"
        value={code}
        disabled={enCours}
        onChange={(ev) => {
          const c = ev.target.value.replace(/\D/g, "").slice(0, 6);
          setCode(c);
          if (c.length === 6) void valider(c);
        }}
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="000000"
        className="h-[84px] w-full rounded-[28px] border border-white/30 bg-black/30 text-center text-[42px] font-semibold tracking-[0.24em] text-white outline-none placeholder:text-white/25 focus:border-white"
      />
      <p role="alert" className="min-h-[52px] text-[18px] leading-[26px]">{enCours ? "Association…" : erreur}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Éléments communs                                                    */
/* ------------------------------------------------------------------ */

function Entete({ e }: { e: Etat }) {
  const ecran = e.web?.nuit ? "Mode nuit" : e.web?.veille ? "Écran de veille" : e.web?.tve ? "Vidéo RTVE" : ECRANS_TELECOMMANDE.find((x) => x.id === e.web?.ecran)?.nom;
  return (
    <header className="flex h-[56px] flex-none items-center justify-between gap-3">
      <div className="flex min-w-0 flex-col pl-1">
        <span className="text-[24px] font-semibold leading-[28px]">Portal</span>
        <span className="texte-2 truncate text-[17px] leading-[22px]">{e.phase === "connecte" ? ecran ?? "Connecté" : "Connexion au Portal…"}</span>
      </div>
      <div className="flex gap-2">
        <Rond label={e.web?.nuit ? "Sortir du mode nuit" : "Mode nuit"} actif={e.web?.nuit} onClick={() => agir("nuit", e.web?.nuit ? "0" : "1")}>
          {e.web?.nuit ? <Sun size={24} strokeWidth={1.75} /> : <Moon size={24} strokeWidth={1.75} />}
        </Rond>
        <button aria-label={e.web?.assistant ? "Fermer l'assistant" : `Parler à ${e.web?.nomAssistant ?? "Gemini"}`} onClick={() => agir("assistant", e.web?.assistant ? "fermer" : "gemini")} className={cx("appui capsule flex h-[56px] w-[56px] items-center justify-center", e.web?.assistant && "!bg-white")}>
          <img src={logoGemini} alt="" width={28} height={28} />
        </button>
      </div>
    </header>
  );
}

function Rond({ label, actif, taille = 56, onClick, children }: { label: string; actif?: boolean; taille?: number; onClick: () => void; children: ReactNode }) {
  return (
    <button aria-label={label} aria-pressed={actif} onClick={onClick} style={{ width: taille, height: taille }} className={cx("appui capsule flex flex-none items-center justify-center", actif && "!bg-white !text-encre")}>
      {children}
    </button>
  );
}

function Tuile({ nom, actif, onClick, children }: { nom: string; actif?: boolean; onClick: () => void; children?: ReactNode }) {
  return (
    <button onClick={onClick} aria-pressed={actif} className={cx("appui panneau flex min-h-[92px] flex-col items-start justify-between gap-2 p-4 text-left text-[18px] font-semibold leading-[22px]", actif && "!bg-white !text-encre")}>
      {children}
      <span>{nom}</span>
    </button>
  );
}

function Section({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="pl-1 text-[20px] font-semibold leading-[26px]">{titre}</h2>
      {children}
    </section>
  );
}

/** Glissière épaisse façon centre de contrôle, avec envois regroupés. */
function Glissiere({ label, valeur, max, pas = 1, onChange, icone }: { label: string; valeur: number; max: number; pas?: number; onChange: (v: number) => void; icone: ReactNode }) {
  const zone = useRef<HTMLDivElement>(null);
  const [locale, setLocale] = useState<number | null>(null);
  const dernier = useRef(0);
  const v = locale ?? valeur;
  const lire = (ev: PE) => {
    const r = zone.current!.getBoundingClientRect();
    const brut = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * max;
    return Math.round(brut / pas) * pas;
  };
  const bouger = (ev: PE, fin = false) => {
    const n = lire(ev);
    setLocale(n);
    if (fin || Date.now() - dernier.current > 80) {
      dernier.current = Date.now();
      onChange(n);
    }
  };
  return (
    <div
      ref={zone}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={v}
      onKeyDown={(ev) => {
        const s = ev.key === "ArrowRight" || ev.key === "ArrowUp" ? 1 : ev.key === "ArrowLeft" || ev.key === "ArrowDown" ? -1 : 0;
        if (s) onChange(Math.max(0, Math.min(max, valeur + s * Math.max(pas, max / 20))));
      }}
      onPointerDown={(ev) => {
        ev.currentTarget.setPointerCapture(ev.pointerId);
        bouger(ev);
      }}
      onPointerMove={(ev) => ev.currentTarget.hasPointerCapture(ev.pointerId) && bouger(ev)}
      onPointerUp={(ev) => {
        bouger(ev, true);
        setLocale(null);
      }}
      onPointerCancel={() => setLocale(null)}
      className="glissiere panneau relative h-[60px] flex-none overflow-hidden !rounded-full"
    >
      <div className="absolute inset-y-0 left-0 bg-white/85" style={{ width: `${max ? (v / max) * 100 : 0}%` }} />
      <span className="pointer-events-none absolute inset-y-0 left-5 flex items-center" style={{ color: max && v / max > 0.12 ? "#1B2230" : "white" }}>{icone}</span>
    </div>
  );
}

function Volume({ e }: { e: Etat }) {
  const c = e.controles;
  if (!c) return null;
  return <Glissiere label="Volume" valeur={c.volume} max={c.volumeMax} onChange={(v) => regler("volume", v)} icone={<Volume2 size={24} strokeWidth={1.75} />} />;
}

/** Feuille qui monte du bas. */
function Feuille({ titre, fermer, children }: { titre: string; fermer: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end bg-black/50" onClick={fermer}>
      <div role="dialog" aria-label={titre} onClick={(ev) => ev.stopPropagation()} className="feuille mx-auto flex w-full max-w-[560px] flex-col gap-4 rounded-t-[32px] border border-white/15 bg-[#1B2230] px-5 pt-4" style={{ paddingBottom: "calc(var(--bas) + 20px)" }}>
        <div className="flex items-center justify-between">
          <h2 className="text-[24px] font-semibold">{titre}</h2>
          <Rond label="Fermer" onClick={fermer}>
            <X size={24} strokeWidth={1.75} />
          </Rond>
        </div>
        {children}
      </div>
    </div>
  );
}

function Saisie({ placeholder, bouton, onEnvoyer, multiligne }: { placeholder: string; bouton: string; onEnvoyer: (t: string) => void; multiligne?: boolean }) {
  const [t, setT] = useState("");
  const valider = () => t.trim() && onEnvoyer(t.trim());
  const commun = {
    autoFocus: true, value: t, placeholder,
    className: "w-full rounded-[22px] border border-white/25 bg-black/25 px-5 py-4 text-[20px] leading-[28px] text-white outline-none placeholder:text-white/45 focus:border-white",
  };
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(ev) => {
        ev.preventDefault();
        valider();
      }}
    >
      {multiligne ? <textarea rows={3} {...commun} onChange={(ev) => setT(ev.target.value)} /> : <input {...commun} onChange={(ev) => setT(ev.target.value)} enterKeyHint="send" />}
      <button type="submit" disabled={!t.trim()} className="appui flex h-[60px] items-center justify-center gap-3 rounded-full bg-white text-[20px] font-semibold text-encre disabled:opacity-40">
        <SendHorizontal size={22} strokeWidth={1.75} />
        {bouton}
      </button>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Pavé tactile                                                        */
/* ------------------------------------------------------------------ */

function Pave({ e, ouvrirMusique }: { e: Etat; ouvrirMusique: () => void }) {
  const [clavier, setClavier] = useState(false);
  return (
    <div className="flex min-h-0 grow flex-col gap-4">
      {e.pointeur ? <ZonePave /> : (
        <div className="panneau flex min-h-0 grow flex-col items-center justify-center gap-3 p-6 text-center">
          <span className="text-[22px] font-semibold">Pavé indisponible</span>
          <span className="texte-2 text-[18px] leading-[26px]">Le service d'accessibilité de Portal OS n'est pas activé sur le Portal. La musique, les écrans et les apps restent disponibles.</span>
        </div>
      )}
      <div className="grid flex-none grid-cols-3 gap-3">
        <Touche nom="Retour" onClick={() => envoyer({ t: "retour" })}><ArrowLeft size={26} strokeWidth={1.75} /></Touche>
        <Touche nom="Accueil" onClick={() => envoyer({ t: "accueil" })}><Home size={26} strokeWidth={1.75} /></Touche>
        <Touche nom="Clavier" onClick={() => setClavier(true)}><Keyboard size={26} strokeWidth={1.75} /></Touche>
      </div>
      {e.media && <MiniLecteur e={e} m={e.media} ouvrir={ouvrirMusique} />}
      <Volume e={e} />
      {clavier && (
        <Feuille titre="Écrire sur le Portal" fermer={() => setClavier(false)}>
          <p className="texte-2 text-[18px] leading-[24px]">Touche d'abord un champ de texte sur le Portal avec le pavé. Le texte remplace son contenu.</p>
          <Saisie
            placeholder="Ton texte"
            bouton="Envoyer"
            onEnvoyer={(v) => {
              envoyer({ t: "texte", id: nouvelId(), v });
              setClavier(false);
            }}
          />
        </Feuille>
      )}
    </div>
  );
}

function Touche({ nom, onClick, children }: { nom: string; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className="appui panneau flex h-[76px] flex-col items-center justify-center gap-1 text-[17px] font-medium leading-[20px]">
      {children}
      {nom}
    </button>
  );
}

/**
 * Un doigt : le pointeur suit. Toucher : clic. Appui long : appui long. Deux doigts : défilement.
 * Les déplacements sont regroupés (30 envois par seconde au plus).
 */
function ZonePave() {
  const zone = useRef<HTMLDivElement>(null);
  const [appuye, setAppuye] = useState(false);
  useEffect(() => {
    const el = zone.current!;
    const doigts = new Map<number, { x: number; y: number }>();
    let chemin = 0, debut = 0, deux = false, longFait = false;
    let cumulX = 0, cumulY = 0, defX = 0, defY = 0;
    let attente = 0, minuterie = 0;
    const vider = () => {
      attente = 0;
      if (cumulX || cumulY) envoyer({ t: "curseur", dx: Math.round(cumulX * 10) / 10, dy: Math.round(cumulY * 10) / 10 });
      if (defX || defY) envoyer({ t: "defiler", dx: Math.round(defX), dy: Math.round(defY) });
      cumulX = cumulY = defX = defY = 0;
    };
    const bas = (ev: PointerEvent) => {
      ev.preventDefault();
      el.setPointerCapture(ev.pointerId);
      doigts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (doigts.size === 1) {
        chemin = 0;
        debut = Date.now();
        deux = longFait = false;
        setAppuye(true);
        minuterie = window.setTimeout(() => {
          if (doigts.size !== 1 || chemin > 8) return;
          longFait = true;
          envoyer({ t: "appui-long" });
        }, 550);
      } else {
        deux = true;
        clearTimeout(minuterie);
      }
    };
    const bouge = (ev: PointerEvent) => {
      const d = doigts.get(ev.pointerId);
      if (!d) return;
      const dx = ev.clientX - d.x, dy = ev.clientY - d.y;
      d.x = ev.clientX;
      d.y = ev.clientY;
      chemin += Math.hypot(dx, dy);
      if (deux) {
        // Les deux doigts bougent ensemble : chacun compte pour moitié.
        defX += dx * 1.2;
        defY += dy * 1.2;
      } else if (chemin > 6 && !longFait) {
        // Lent = précis, rapide = grands déplacements.
        const gain = 1.3 + Math.min(2.2, Math.hypot(dx, dy) / 9);
        cumulX += dx * gain;
        cumulY += dy * gain;
      }
      if (!attente) attente = window.setTimeout(vider, 33);
    };
    const haut = (ev: PointerEvent) => {
      if (!doigts.delete(ev.pointerId)) return;
      if (doigts.size) return;
      clearTimeout(minuterie);
      setAppuye(false);
      if (ev.type === "pointerup" && !deux && !longFait && chemin <= 8 && Date.now() - debut < 550) envoyer({ t: "toucher" });
    };
    el.addEventListener("pointerdown", bas);
    el.addEventListener("pointermove", bouge);
    el.addEventListener("pointerup", haut);
    el.addEventListener("pointercancel", haut);
    return () => {
      clearTimeout(minuterie);
      clearTimeout(attente);
      el.removeEventListener("pointerdown", bas);
      el.removeEventListener("pointermove", bouge);
      el.removeEventListener("pointerup", haut);
      el.removeEventListener("pointercancel", haut);
    };
  }, []);
  return (
    <div ref={zone} data-testid="pave" aria-label="Pavé tactile" className={cx("pave panneau flex min-h-0 grow items-end justify-center p-6 text-center transition-colors", appuye && "!bg-white/20")}>
      <span className="texte-2 pointer-events-none text-[17px] leading-[24px]">Glisse pour bouger le pointeur, touche pour valider, deux doigts pour défiler</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Musique                                                             */
/* ------------------------------------------------------------------ */

const position = (m: MediaDistant, ecart: number) => (m.enLecture ? Math.min(m.dureeMs || Infinity, m.positionMs + Math.max(0, Date.now() + ecart - m.horodatage)) : m.positionMs);
const mmss = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
const media = (v: string, pos = 0) => envoyer({ t: "media", v, pos });

function Image({ src, taille, rayon }: { src: string | null; taille: number | string; rayon: number }) {
  return src ? (
    <img src={src} alt="" style={{ width: taille, height: taille, borderRadius: rayon }} className="flex-none object-cover" />
  ) : (
    <span style={{ width: taille, height: taille, borderRadius: rayon }} className="flex aspect-square flex-none items-center justify-center bg-gradient-to-br from-[#3A4A7C] to-[#1B2A5C]">
      <Music size={typeof taille === "number" ? taille * 0.45 : 72} strokeWidth={1.5} />
    </span>
  );
}

function MiniLecteur({ e, m, ouvrir }: { e: Etat; m: MediaDistant; ouvrir: () => void }) {
  return (
    <div className="panneau flex flex-none items-center gap-3 p-2.5">
      <button onClick={ouvrir} className="flex min-w-0 grow items-center gap-3 text-left" aria-label={`Lecture en cours : ${m.titre}`}>
        <Image src={e.pochette} taille={56} rayon={16} />
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[19px] font-semibold leading-[24px]">{m.titre}</span>
          <span className="texte-2 truncate text-[17px] leading-[22px]">{m.artiste || m.source}</span>
        </span>
      </button>
      <Rond label={m.enLecture ? "Pause" : "Lecture"} onClick={() => media("toggle")}>
        {m.enLecture ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
      </Rond>
    </div>
  );
}

function Musique({ e }: { e: Etat }) {
  const m = e.media;
  return (
    <div className="zone-defile -mx-4 flex min-h-0 grow flex-col gap-6 px-4 pb-4">
      {m ? (
        <div className="flex flex-col items-center gap-4">
          <div className="w-[min(62vw,300px)]"><Image src={e.pochette} taille="100%" rayon={28} /></div>
          <div className="flex w-full flex-col items-center text-center">
            <span className="line-clamp-2 text-[26px] font-semibold leading-[32px]">{m.titre}</span>
            <span className="texte-2 truncate text-[20px] leading-[28px]">{[m.artiste, m.source].filter(Boolean).join(" · ")}</span>
          </div>
          {m.dureeMs > 0 && <Progression m={m} ecart={e.ecart} />}
          <div className="flex items-center gap-7">
            <Rond label="Précédent" taille={68} onClick={() => media("previous")}><Rewind size={30} fill="currentColor" /></Rond>
            <button aria-label={m.enLecture ? "Pause" : "Lecture"} onClick={() => media("toggle")} className="appui flex h-[88px] w-[88px] items-center justify-center rounded-full bg-white text-encre">
              {m.enLecture ? <Pause size={38} fill="currentColor" /> : <Play size={38} fill="currentColor" />}
            </button>
            <Rond label="Suivant" taille={68} onClick={() => media("next")}><FastForward size={30} fill="currentColor" /></Rond>
          </div>
        </div>
      ) : (
        <div className="panneau flex flex-col items-center gap-2 px-6 py-10 text-center">
          <Music size={40} strokeWidth={1.5} />
          <span className="text-[22px] font-semibold">Rien ne joue</span>
          <span className="texte-2 text-[18px] leading-[26px]">Lance une playlist, ou envoie ta musique au Portal en AirPlay.</span>
        </div>
      )}
      <Volume e={e} />
      {!!e.web?.playlists.length && (
        <Section titre="Mes playlists">
          <div className="grid grid-cols-2 gap-3">
            {e.web.playlists.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  annoncer(`Lancement de ${p.nom}…`);
                  agir("playlist", p.id, false);
                }}
                className="appui panneau flex items-center gap-3 p-2.5 text-left"
              >
                {p.image ? <Image src={p.image} taille={60} rayon={16} /> : <span className="h-[60px] w-[60px] flex-none rounded-[16px]" style={{ background: p.couleur }} />}
                <span className="line-clamp-2 min-w-0 text-[18px] font-semibold leading-[22px]">{p.nom}</span>
              </button>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function Progression({ m, ecart }: { m: MediaDistant; ecart: number }) {
  const [, avancer] = useState(0);
  const [vise, setVise] = useState<number | null>(null);
  const zone = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!m.enLecture) return;
    const t = setInterval(() => avancer((n) => n + 1), 500);
    return () => clearInterval(t);
  }, [m.enLecture]);
  const p = vise ?? position(m, ecart);
  const lire = (ev: PE) => {
    const r = zone.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)) * m.dureeMs;
  };
  return (
    <div className="w-full">
      <div
        ref={zone}
        role="slider"
        tabIndex={0}
        aria-label="Position dans le morceau"
        aria-valuemin={0}
        aria-valuemax={Math.round(m.dureeMs / 1000)}
        aria-valuenow={Math.round(p / 1000)}
        onKeyDown={(ev) => {
          if (ev.key === "ArrowRight") media("seek", Math.min(m.dureeMs, p + 10000));
          if (ev.key === "ArrowLeft") media("seek", Math.max(0, p - 10000));
        }}
        className="glissiere flex h-[56px] items-center"
        onPointerDown={(ev) => {
          ev.currentTarget.setPointerCapture(ev.pointerId);
          setVise(lire(ev));
        }}
        onPointerMove={(ev) => vise !== null && setVise(lire(ev))}
        onPointerUp={(ev) => {
          const v = lire(ev);
          media("seek", Math.round(v));
          setVise(v);
          // Le temps que le Portal confirme la nouvelle position.
          setTimeout(() => setVise(null), 600);
        }}
        onPointerCancel={() => setVise(null)}
      >
        <div className="h-[10px] w-full overflow-hidden rounded-full bg-white/25">
          <div className="h-full rounded-full bg-white" style={{ width: `${(p / m.dureeMs) * 100}%` }} />
        </div>
      </div>
      <div className="texte-2 -mt-2 flex justify-between text-[17px] tabular-nums">
        <span>{mmss(p)}</span>
        <span>-{mmss(Math.max(0, m.dureeMs - p))}</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Portal OS                                                           */
/* ------------------------------------------------------------------ */

const ICONES: Record<string, typeof Home> = {
  accueil: Home, agenda: CalendarDays, prepa: GraduationCap, brief: Newspaper, espanol: Languages, musique: Music, watch: Tv, tve: Radio, routines: Clock, apps: Grid2x2, reglages: Settings,
};

function Portal({ e }: { e: Etat }) {
  const [feuille, setFeuille] = useState<"post-it" | "devoir" | "minuteur" | null>(null);
  const w = e.web;
  const affiche = w && !w.nuit && !w.veille && !w.tve ? w.ecran : null;
  const ajouter = (action: "post-it" | "devoir", v: string) => {
    agir(action, v, false);
    setFeuille(null);
  };
  return (
    <div className="zone-defile -mx-4 flex min-h-0 grow flex-col gap-6 px-4 pb-4">
      <InviteEcranAccueil />
      {w?.minuteurs.map((m) => <LigneMinuteur key={m.fin} m={m} ecart={e.ecart} />)}
      <Section titre="Afficher sur le Portal">
        <div className="grid grid-cols-3 gap-3">
          {ECRANS_TELECOMMANDE.map((x) => {
            const Icone = ICONES[x.id];
            return (
              <Tuile key={x.id} nom={x.nom} actif={affiche === x.id} onClick={() => agir("ecran", x.id)}>
                <Icone size={26} strokeWidth={1.75} />
              </Tuile>
            );
          })}
          <Tuile nom="Veille" actif={w?.veille} onClick={() => agir("veille", w?.veille ? "0" : "1")}>
            <ImageIcone size={26} strokeWidth={1.75} />
          </Tuile>
        </div>
      </Section>
      <SectionCamera e={e} />
      <Section titre="Envoyer">
        <div className="grid grid-cols-3 gap-3">
          <Tuile nom="Post-it" onClick={() => setFeuille("post-it")}><StickyNote size={26} strokeWidth={1.75} /></Tuile>
          <Tuile nom="Devoir" onClick={() => setFeuille("devoir")}><BookOpen size={26} strokeWidth={1.75} /></Tuile>
          <Tuile nom="Minuteur" onClick={() => setFeuille("minuteur")}><Timer size={26} strokeWidth={1.75} /></Tuile>
        </div>
      </Section>
      <Section titre="Journaux espagnols">
        <div className="grid grid-cols-2 gap-3">
          <Tuile nom="Dernier journal" onClick={() => agir("journal", "dernier")}><Play size={26} strokeWidth={1.75} /></Tuile>
          <Tuile nom="24 Horas en direct" onClick={() => agir("journal", "24h")}><Radio size={26} strokeWidth={1.75} /></Tuile>
        </div>
      </Section>
      <Section titre="Assistants">
        <div className="grid grid-cols-3 gap-3">
          {([["gemini", w?.nomAssistant ?? "Gemini"], ["claude", "Claude"], ["muse", "Muse"]] as const).map(([id, nom]) => (
            <Tuile key={id} nom={nom} onClick={() => agir("assistant", id)}>
              {id === "gemini" ? <img src={logoGemini} alt="" width={28} height={28} /> : <IconeApp e={e} pkg={id === "claude" ? "com.anthropic.claude" : "com.facebook.aura"} taille={32} />}
            </Tuile>
          ))}
        </div>
      </Section>
      <Section titre="Écran">
        {e.controles && (
          <Glissiere label="Luminosité" valeur={e.controles.luminosite} max={1} pas={0.01} onChange={(v) => regler("luminosite", v)} icone={<Sun size={24} strokeWidth={1.75} />} />
        )}
        <div role="radiogroup" aria-label="Thème" className="capsule grid grid-cols-2 gap-1 p-1.5">
          {(["verre", "aube"] as const).map((t) => (
            <button key={t} role="radio" aria-checked={w?.theme === t} onClick={() => agir("theme", t, false)} className={cx("appui h-[56px] rounded-full text-[20px]", w?.theme === t ? "bg-white font-semibold text-encre" : "font-medium")}>
              {t === "verre" ? "Verre" : "Aube"}
            </button>
          ))}
        </div>
      </Section>
      {(feuille === "post-it" || feuille === "devoir") && (
        <Feuille titre={feuille === "post-it" ? "Nouveau post-it" : "Nouveau devoir"} fermer={() => setFeuille(null)}>
          <Saisie key={feuille} multiligne={feuille === "post-it"} placeholder={feuille === "post-it" ? "Ce que tu veux retenir" : "Exercice, chapitre à revoir…"} bouton="Ajouter" onEnvoyer={(t) => ajouter(feuille, t)} />
        </Feuille>
      )}
      {feuille === "minuteur" && (
        <Feuille titre="Lancer un minuteur" fermer={() => setFeuille(null)}>
          <div className="grid grid-cols-3 gap-3">
            {[3, 5, 10, 15, 25, 30, 45, 60, 90].map((n) => (
              <button
                key={n}
                onClick={() => {
                  agir("minuteur", String(n), false);
                  setFeuille(null);
                }}
                className="appui h-[72px] rounded-[22px] bg-white/10 text-[22px] font-semibold"
              >
                {n} min
              </button>
            ))}
          </div>
        </Feuille>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Caméra                                                              */
/* ------------------------------------------------------------------ */

function SectionCamera({ e }: { e: Etat }) {
  const [ouverte, setOuverte] = useState(false);
  const c = e.camera;
  if (!c) return null;
  const etatTexte = !c.autorisee
    ? "Coupée. Elle se réactive sur le Portal, dans le centre de contrôle."
    : !e.cle
      ? "Pour voir la pièce, associe de nouveau ce téléphone en visant le QR code du Portal."
      : !c.surveillance.activee
        ? "La surveillance est éteinte. Elle s'active sur le Portal : Réglages, Caméra et présence."
        : c.surveillance.bloquee
          ? "Bloquée après 5 codes faux. Débloque-la sur le Portal."
          : c.usage === "gemini"
            ? "Gemini utilise la caméra en ce moment."
            : null;
  return (
    <Section titre="Caméra">
      {etatTexte && <p className="texte-2 px-1 text-[18px] leading-[25px]">{etatTexte}</p>}
      <div className="grid grid-cols-2 gap-3">
        {!etatTexte && (
          <Tuile nom="Voir la pièce" onClick={() => setOuverte(true)}>
            <Camera size={26} strokeWidth={1.75} />
          </Tuile>
        )}
        {c.autorisee && (
          <Tuile nom="Couper la caméra" onClick={couperCameraPortal}>
            <CameraOff size={26} strokeWidth={1.75} />
          </Tuile>
        )}
      </div>
      {ouverte && (
        <VueSurveillance
          e={e}
          fermer={() => {
            fermerCamera();
            setOuverte(false);
          }}
        />
      )}
    </Section>
  );
}

function VueSurveillance({ e, fermer }: { e: Etat; fermer: () => void }) {
  const { vue } = e;
  const [code, setCode] = useState("");
  const [, avancer] = useState(0);
  useEffect(() => {
    const t = setInterval(() => avancer((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  // Le code est redemandé à chaque ouverture, et jamais gardé.
  useEffect(() => {
    if (vue.phase === "fermee") setCode("");
  }, [vue.phase]);
  return createPortal(
    <div role="dialog" aria-label="Voir la pièce" className="feuille fixed inset-0 z-40 flex flex-col bg-black text-white" style={{ paddingTop: "calc(var(--haut) + 12px)", paddingBottom: "calc(var(--bas) + 16px)" }}>
      <div className="flex flex-none items-center justify-between px-4">
        {vue.phase === "direct" ? (
          <span className="flex items-center gap-3 rounded-full bg-[#C4242B] px-5 py-2.5 text-[18px] font-semibold tabular-nums">
            <span className="h-3 w-3 animate-pulse rounded-full bg-white" /> En direct · {mmss(Math.max(0, vue.fin - Date.now()))}
          </span>
        ) : (
          <h2 className="text-[24px] font-semibold">Voir la pièce</h2>
        )}
        <Rond label="Fermer la caméra" onClick={fermer}>
          <X size={24} strokeWidth={1.75} />
        </Rond>
      </div>
      <div className="flex min-h-0 grow items-center justify-center">
        {vue.phase === "direct" && vue.image ? (
          <img src={vue.image} alt="La pièce, vue par le Portal" className="max-h-full w-full object-contain" />
        ) : vue.phase !== "fermee" ? (
          <p className="text-[20px] text-white/75">Ouverture de la caméra…</p>
        ) : (
          <div className="flex w-full max-w-[420px] flex-col gap-4 px-6">
            <label htmlFor="code-camera" className="text-center text-[20px] leading-[28px]">
              Ton code de surveillance
            </label>
            <input
              id="code-camera"
              autoFocus
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={code}
              onChange={(ev) => {
                const c = ev.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(c);
                if (c.length === 6) ouvrirCamera(c);
              }}
              className="h-[84px] w-full rounded-[28px] border border-white/30 bg-white/10 text-center text-[42px] font-semibold tracking-[0.24em] outline-none focus:border-white"
            />
            <p role="alert" className="min-h-[50px] text-center text-[18px] leading-[25px]">
              {vue.message}
            </p>
          </div>
        )}
      </div>
      <div className="flex flex-none flex-col gap-3 px-4">
        <p className="text-center text-[17px] leading-[23px] text-white/60">Sur le Portal, l'écran est encadré de rouge tant que tu regardes. Rien n'est enregistré.</p>
        {vue.phase !== "fermee" && (
          <button onClick={fermer} className="appui h-[64px] rounded-full bg-white text-[20px] font-semibold text-encre">
            Arrêter
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}

function LigneMinuteur({ m, ecart }: { m: { nom: string; fin: number }; ecart: number }) {
  const [, avancer] = useState(0);
  useEffect(() => {
    const t = setInterval(() => avancer((n) => n + 1), 500);
    return () => clearInterval(t);
  }, []);
  const reste = Math.max(0, m.fin - Date.now() - ecart);
  return (
    <div className="panneau flex flex-none items-center gap-4 py-2 pl-5 pr-2.5">
      <Bell size={24} strokeWidth={1.75} />
      <span className="min-w-0 grow truncate text-[20px] font-semibold">{m.nom}</span>
      <span className="text-[24px] font-semibold tabular-nums">{mmss(reste)}</span>
      <Rond label="Annuler les minuteurs" onClick={() => agir("minuteur", "0", false)}><X size={22} strokeWidth={1.75} /></Rond>
    </div>
  );
}

/** Sur iPhone, dans Safari : proposer d'ajouter la télécommande à l'écran d'accueil. */
function InviteEcranAccueil() {
  const [vue, setVue] = useState(() => {
    const seul = (navigator as { standalone?: boolean }).standalone;
    try {
      return seul === false && !localStorage.getItem("portal-invite");
    } catch {
      return false;
    }
  });
  if (!vue) return null;
  return (
    <div className="panneau flex flex-none items-center gap-4 py-3 pl-5 pr-2.5">
      <Share size={26} strokeWidth={1.75} className="flex-none" />
      <span className="grow text-[18px] leading-[24px]">Dans Safari, touche Partager, puis « Sur l'écran d'accueil » pour l'avoir comme une app.</span>
      <Rond
        label="Masquer ce conseil"
        onClick={() => {
          localStorage.setItem("portal-invite", "vu");
          setVue(false);
        }}
      >
        <X size={22} strokeWidth={1.75} />
      </Rond>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Apps                                                                */
/* ------------------------------------------------------------------ */

function IconeApp({ e, pkg, taille }: { e: Etat; pkg: string; taille: number }) {
  const src = e.icones[pkg];
  return src ? <img src={src} alt="" width={taille} height={taille} className="object-contain" /> : <Sparkles size={taille * 0.8} strokeWidth={1.5} />;
}

function Apps({ e }: { e: Etat }) {
  const apps = e.apps ?? [];
  const ouvrir = (pkg: string, nom: string) => envoyer({ t: "app", v: pkg }) && annoncer(`${nom} s'ouvre sur le Portal`);
  const watch = WATCH.map((a) => ({ ...a, pkg: resoudre(a, apps) })).filter((a) => a.pkg || a.id === "rtve");
  return (
    <div className="zone-defile -mx-4 flex min-h-0 grow flex-col gap-6 px-4 pb-4">
      <Section titre="Watch">
        <div className="grid grid-cols-2 gap-3">
          {watch.map((a) => (
            // RTVE : notre écran (journaux et directs), l'app officielle ne marche pas sans les services Google.
            <button key={a.id} aria-label={a.nom} className="appui" onClick={() => (a.id === "rtve" ? agir("ecran", "tve") : ouvrir(a.pkg!, a.nom))}>
              <TuileWatch id={a.id} nom={a.nom} />
            </button>
          ))}
        </div>
      </Section>
      <Section titre="Toutes les apps">
        {e.apps === null && <p className="texte-2 pl-1 text-[18px]">Chargement…</p>}
        <div className="grid grid-cols-3 gap-x-3 gap-y-5">
          {apps.map((a) => (
            <button key={a.package} onClick={() => ouvrir(a.package, a.label)} className="appui flex flex-col items-center gap-2 text-center">
              <span className="flex h-[68px] w-[68px] items-center justify-center overflow-hidden rounded-[18px]"><IconeApp e={e} pkg={a.package} taille={68} /></span>
              <span className="line-clamp-2 text-[17px] leading-[21px]">{a.label}</span>
            </button>
          ))}
        </div>
      </Section>
    </div>
  );
}
