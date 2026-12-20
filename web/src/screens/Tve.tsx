import { useState } from "react";
import { Check, Lock, Play, Radio, Settings2 } from "lucide-react";
import { CATALOGUE, DIRECTS, journauxChoisis, ouvrirDirect, ouvrirEpisode, useEpisodes, type Direct } from "../lib/rtve";
import { phase, vpn } from "../lib/vpn";
import { Bouton, cx, EnTete, Panneau, Vide } from "../ui/base";

const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

function quand(ms: number) {
  const d = new Date(ms);
  const auj = new Date();
  const hier = new Date(Date.now() - 86400000);
  const h = `${d.getHours()} h${d.getMinutes() ? String(d.getMinutes()).padStart(2, "0") : ""}`;
  if (d.toDateString() === auj.toDateString()) return `Aujourd'hui, ${h}`;
  if (d.toDateString() === hier.toDateString()) return `Hier, ${h}`;
  return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}, ${h}`;
}

const minutes = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${String(Math.round((s % 3600) / 60)).padStart(2, "0")}` : `${Math.round(s / 60)} min`);

/** Televisión española : rediffusions des journaux de RTVE et directs, sans l'app RTVE Play. */
export function Tve() {
  const choisis = journauxChoisis.use();
  const [selection, setSelection] = useState<string | null>(choisis[0] ?? null);
  const [gerer, setGerer] = useState(false);
  const { data: episodes, erreur, chargement } = useEpisodes(gerer ? null : selection);
  const etatVpn = vpn.use();
  const liste = CATALOGUE.filter((c) => choisis.includes(c.id));

  const basculer = (id: string) =>
    journauxChoisis.set((l) => (l.includes(id) ? l.filter((x) => x !== id) : CATALOGUE.map((c) => c.id).filter((x) => x === id || l.includes(x))));

  return (
    <div className="flex h-full flex-col gap-5" data-testid="tve">
      <EnTete
        titre="Televisión española"
        sousTitre="Rediffusions des journaux de RTVE et directs"
        actions={
          <Bouton variante={gerer ? "plein" : "capsule"} onClick={() => setGerer(!gerer)} icone={gerer ? <Check size={22} /> : <Settings2 size={22} strokeWidth={1.75} />}>
            {gerer ? "Terminé" : "Mes journaux"}
          </Bouton>
        }
      />
      <div className="flex min-h-0 grow gap-5 portrait:flex-col">
        <Panneau className="defile flex w-[380px] flex-none flex-col gap-1 p-4 portrait:h-[300px] portrait:w-full">
          <span className="texte-2 px-3 pb-1 pt-2 text-[17px] font-semibold uppercase tracking-[0.08em]">Journaux</span>
          {liste.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setGerer(false);
                setSelection(c.id);
              }}
              className={cx("appui flex flex-col rounded-[20px] px-4 py-3 text-left", !gerer && selection === c.id && "bg-white/20")}
            >
              <span className="text-[21px] font-semibold leading-[27px]">{c.nom}</span>
              <span className="texte-2 text-[17px] leading-[22px]">{c.description}</span>
            </button>
          ))}
          {!liste.length && <p className="texte-2 px-3 py-2 text-[19px]">Aucun journal choisi : touche « Mes journaux ».</p>}
          <span className="texte-2 mt-3 px-3 pb-1 pt-2 text-[17px] font-semibold uppercase tracking-[0.08em]">En direct</span>
          {(Object.keys(DIRECTS) as Direct[]).map((k) => (
            <button key={k} onClick={() => ouvrirDirect(k)} className="appui flex items-center gap-3 rounded-[20px] px-4 py-3 text-left">
              <Radio size={24} strokeWidth={1.75} className="flex-none text-[#FF6B6B]" />
              <span className="flex min-w-0 grow flex-col">
                <span className="text-[21px] font-semibold leading-[27px]">{DIRECTS[k].nom}</span>
                <span className="texte-2 text-[17px] leading-[22px]">
                  {DIRECTS[k].vpn ? (phase(etatVpn) === "indisponible" ? "Réservé à l'Espagne, VPN à installer" : "Réservé à l'Espagne, VPN automatique") : "Accessible depuis la France"}
                </span>
              </span>
              {DIRECTS[k].vpn && <Lock size={20} strokeWidth={1.75} className="texte-2 flex-none" />}
            </button>
          ))}
        </Panneau>

        <Panneau className="defile min-h-0 min-w-0 grow p-6">
          {gerer ? (
            <div className="flex flex-col gap-3" data-testid="tve-catalogue">
              <p className="texte-2 text-[19px] leading-[27px]">Choisis les journaux à afficher. Tous viennent de RTVE, en rediffusion complète.</p>
              {CATALOGUE.map((c) => {
                const actif = choisis.includes(c.id);
                return (
                  <button key={c.id} onClick={() => basculer(c.id)} className="appui creux flex min-h-[64px] items-center gap-4 rounded-[20px] px-5 text-left" aria-pressed={actif}>
                    <span className={cx("flex h-[32px] w-[32px] flex-none items-center justify-center rounded-full border-2", actif ? "border-white bg-white text-encre" : "border-white/40")}>
                      {actif && <Check size={20} strokeWidth={2.5} />}
                    </span>
                    <span className="flex flex-col">
                      <span className="text-[21px] font-semibold">{c.nom}</span>
                      <span className="texte-2 text-[17px]">{c.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : !selection ? (
            <Vide titre="Choisis un journal" />
          ) : chargement ? (
            <Vide titre="Chargement des épisodes…" />
          ) : erreur || !episodes?.length ? (
            <Vide titre="Aucun épisode pour le moment" texte={erreur} />
          ) : (
            <div className="grid grid-cols-2 gap-4 portrait:grid-cols-2" data-testid="tve-episodes">
              {episodes.map((e, i) => (
                <button key={e.id} onClick={() => ouvrirEpisode(selection, e)} className="appui group flex flex-col gap-2 rounded-[22px] text-left">
                  <div className="relative aspect-video w-full overflow-hidden rounded-[20px] bg-white/10">
                    {e.image && <img src={e.image} alt="" className="h-full w-full object-cover" onError={(ev) => (ev.currentTarget.style.display = "none")} />}
                    <span className="absolute bottom-3 right-3 rounded-full bg-black/65 px-3 py-[2px] text-[17px] font-semibold text-white">{minutes(e.duree)}</span>
                    <span className="absolute left-3 top-3 flex h-[52px] w-[52px] items-center justify-center rounded-full bg-white/90 text-encre opacity-90">
                      <Play size={24} fill="currentColor" />
                    </span>
                    {i === 0 && <span className="absolute right-3 top-3 rounded-full bg-[#C8102E] px-3 py-[2px] text-[17px] font-semibold text-white">Dernier</span>}
                  </div>
                  <span className="px-1 text-[20px] font-semibold leading-[26px]">{quand(e.date)}</span>
                  <span className="texte-2 line-clamp-1 px-1 text-[17px]">{e.titre}</span>
                </button>
              ))}
            </div>
          )}
        </Panneau>
      </div>
    </div>
  );
}
