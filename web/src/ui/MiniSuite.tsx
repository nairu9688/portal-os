import { Pause, Play, SkipForward, X } from "lucide-react";
import { arreterSuite, audioBrief, basculerAudio, nomEtape, suite, suivant } from "../lib/enchainement";
import { minSec } from "../lib/temps";
import { BoutonRond, cx } from "./base";

/** Ce qui se lit en ce moment (briefs audio, suite d'une routine), dans la barre du bas. */
export function MiniSuite({ portrait }: { portrait: boolean }) {
  const s = suite.use();
  const a = audioBrief.use();
  if (!s) return null;
  const nu = "!bg-transparent !border-0 !shadow-none";
  return (
    <div className="capsule apparition flex items-center gap-1 py-1.5 pl-5 pr-2" data-testid="mini-suite">
      <span className={cx("flex min-w-0 flex-col", portrait ? "max-w-[150px]" : "max-w-[230px]")}>
        <span className="truncate text-[18px] font-semibold leading-[22px]">{nomEtape(s.etapes[s.index])}</span>
        <span className="texte-2 truncate text-[17px] leading-[20px] tabular-nums">
          {s.message ?? [s.etapes.length > 1 && `${s.index + 1} sur ${s.etapes.length}`, a && a.duree > 0 && `${minSec(a.position * 1000)} / ${minSec(a.duree * 1000)}`].filter(Boolean).join(" · ") ?? ""}
        </span>
      </span>
      {a && (
        <BoutonRond label={a.enLecture ? "Pause" : "Lecture"} className={nu} onClick={basculerAudio}>
          {a.enLecture ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" />}
        </BoutonRond>
      )}
      {s.index + 1 < s.etapes.length && (
        <BoutonRond label="Élément suivant" className={nu} onClick={suivant}>
          <SkipForward size={24} fill="currentColor" />
        </BoutonRond>
      )}
      <BoutonRond label="Arrêter la lecture" className={nu} onClick={arreterSuite}>
        <X size={24} strokeWidth={1.75} />
      </BoutonRond>
    </div>
  );
}
