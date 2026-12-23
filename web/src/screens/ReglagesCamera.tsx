import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { bridge, on } from "../lib/bridge";
import { camera, type EtatCameraComplet } from "../lib/camera";
import { presenceReglages, type ReglagesPresence } from "../lib/presence";
import { Interrupteur, Segments } from "../ui/base";
import { Ligne } from "./Reglages";

/** « 06:00 » → « 6 h », « 10:30 » → « 10 h 30 ». */
const hDe = (s: string) => `${Number(s.split(":")[0])} h${s.endsWith(":00") ? "" : " " + s.split(":")[1]}`;
const heure = (ms: number) => new Date(ms).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
const jourHeure = (ms: number) =>
  new Date(ms).toDateString() === new Date().toDateString()
    ? `Aujourd'hui, ${heure(ms)}`
    : `${new Date(ms).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })}, ${heure(ms)}`;
const duree = (ms: number) => (ms < 60_000 ? `${Math.max(1, Math.round(ms / 1000))} s` : `${Math.round(ms / 60_000)} min`);

/** Tout ce qui touche à la caméra : interrupteur général, présence, historique. */
export function ReglagesCamera() {
  const c = camera.use();
  const p = presenceReglages.use();
  const [complet, setComplet] = useState<EtatCameraComplet | null>(() => bridge.cameraEtat());
  useEffect(() => {
    const relire = () => setComplet(bridge.cameraEtat());
    const offs = [on("camera", relire), on("presence", relire)];
    const t = setInterval(relire, 15_000);
    return () => {
      offs.forEach((f) => f());
      clearInterval(t);
    };
  }, []);
  if (!complet) return <p className="texte-2 py-4 text-[20px]">La caméra demande la dernière version de Portal OS.</p>;
  const majP = (x: Partial<ReglagesPresence>) => presenceReglages.set((r) => ({ ...r, ...x }));
  const vu = complet.presence.dernier;
  return (
    <>
      <Ligne titre="Caméra autorisée" texte={c.autorisee ? "Coupe ici d'un geste la vidéo de Gemini et la présence" : "Tout est coupé dans Portal OS"}>
        <Interrupteur label="Caméra autorisée" actif={c.autorisee} onChange={(v) => bridge.cameraAutoriser(v)} />
      </Ligne>
      <div className="flex gap-4 border-b border-white/10 py-4">
        <ShieldAlert size={26} strokeWidth={1.75} className="mt-0.5 flex-none" />
        <p className="texte-2 text-[18px] leading-[25px]">
          Cet interrupteur ne concerne que Portal OS : le service de présence de Meta garde sa propre caméra allumée. Pour une coupure totale, utilise le cache et l'interrupteur physiques du Portal.
        </p>
      </div>

      <h2 className="pt-6 text-[24px] font-semibold">Présence</h2>
      <p className="texte-2 pb-2 text-[18px] leading-[25px]">
        {!complet.presence.permise
          ? "À autoriser une fois depuis le Mac (lecture du journal du système)."
          : !complet.presence.active
            ? "Arrêtée."
            : vu
              ? `Quelqu'un vu à ${heure(vu)}. Aucune image n'est lue par Portal OS.`
              : "En attente d'un premier signal. Aucune image n'est lue par Portal OS."}
      </p>
      <Ligne titre="Écran noir quand il n'y a personne" texte="Se rallume tout seul à ton retour, ou d'un toucher">
        <Interrupteur label="Écran noir quand il n'y a personne" actif={p.ecranNoir} onChange={(ecranNoir) => majP({ ecranNoir })} />
      </Ligne>
      {p.ecranNoir && (
        <Ligne titre="Après">
          <Segments
            options={[2, 5, 10, 20].map((n) => ({ valeur: String(n), libelle: `${n} min` }))}
            valeur={String(p.delai)}
            onChange={(v) => majP({ delai: Number(v) })}
          />
        </Ligne>
      )}
      <Ligne titre="Daily Brief à ton arrivée" texte={`La première fois du matin, entre ${hDe(p.briefDebut)} et ${hDe(p.briefFin)}`}>
        <Interrupteur label="Daily Brief à ton arrivée" actif={p.brief} onChange={(brief) => majP({ brief })} />
      </Ligne>
      <Ligne titre="Luminosité selon la pièce" texte="Avec le capteur de lumière, sans la caméra">
        <Interrupteur label="Luminosité selon la pièce" actif={p.lumiere} onChange={(lumiere) => majP({ lumiere })} />
      </Ligne>

      <h2 className="pb-1 pt-7 text-[24px] font-semibold">Quand la caméra a servi</h2>
      {complet.historique.length ? (
        complet.historique
          .slice(0, 12)
          .map((h) => <Ligne key={h.debut} titre="Gemini" texte={`${jourHeure(h.debut)} · ${duree(h.fin - h.debut)}`} />)
      ) : (
        <p className="texte-2 py-3 text-[19px]">Jamais utilisée par Portal OS.</p>
      )}
    </>
  );
}
