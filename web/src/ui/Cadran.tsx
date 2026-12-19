import type { StyleHorloge } from "../lib/horloges";
import { cx } from "./base";

const deux = (n: number) => String(n).padStart(2, "0");

/**
 * L'heure dans un des styles d'horloge. `taille` est la hauteur des chiffres en px
 * (pour les styles ronds : le diamètre).
 */
export function Cadran({ date, style, taille, className }: { date: Date; style: StyleHorloge; taille: number; className?: string }) {
  const h = deux(date.getHours());
  const m = deux(date.getMinutes());
  const base = { fontSize: taille, lineHeight: 1 } as const;

  switch (style) {
    case "anneau":
      return <Anneau date={date} diametre={taille} className={className} />;
    case "epuree":
      return <Epuree date={date} diametre={taille} className={className} />;

    case "fin":
      return (
        <span className={cx("font-thin tabular-nums tracking-[-0.03em]", className)} style={{ ...base, fontSize: taille * 1.04 }} data-testid="horloge">
          {h}:{m}
        </span>
      );

    case "editorial":
      return (
        <span className={cx("font-serif-ed tracking-[-0.02em]", className)} style={{ ...base, fontSize: taille * 1.12 }} data-testid="horloge">
          {h}
          <span className="italic opacity-70">:</span>
          <span className="italic">{m}</span>
        </span>
      );

    case "led":
      return (
        <span className={cx("font-led tracking-[0.02em]", className)} style={{ ...base, fontSize: taille * 1.05 }} data-testid="horloge">
          {h}:{m}
        </span>
      );

    case "contour":
      return (
        <span
          className={cx("font-extrabold tabular-nums tracking-[-0.05em]", className)}
          style={{ ...base, color: "transparent", WebkitTextStroke: `${Math.max(1.5, taille / 60)}px rgba(255,255,255,0.95)` }}
          data-testid="horloge"
        >
          {h}:{m}
        </span>
      );

    case "degrade":
      return (
        <span
          className={cx("font-bold tabular-nums tracking-[-0.05em]", className)}
          style={{
            ...base,
            backgroundImage: "linear-gradient(135deg, #FFFFFF 0%, #C9D6FF 45%, #7EA2FF 100%)",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
          }}
          data-testid="horloge"
        >
          {h}:{m}
        </span>
      );

    case "neon":
      return (
        <span
          className={cx("font-light tabular-nums tracking-[-0.02em]", className)}
          style={{ ...base, color: "#E8EEFF", textShadow: "0 0 6px rgba(126,162,255,0.95), 0 0 18px rgba(126,162,255,0.7), 0 0 42px rgba(74,108,247,0.55)" }}
          data-testid="horloge"
        >
          {h}:{m}
        </span>
      );

    case "flip":
      return (
        <span className={cx("inline-flex items-center", className)} style={{ gap: taille * 0.1 }} data-testid="horloge">
          <Palette texte={h} taille={taille} />
          <Palette texte={m} taille={taille} />
        </span>
      );

    default:
      return (
        <span className={cx("horloge tabular-nums", className)} style={base} data-testid="horloge">
          {h}:{m}
        </span>
      );
  }
}

/** Une palette d'horloge à volets : carte sombre coupée en deux par une fine ligne. */
function Palette({ texte, taille }: { texte: string; taille: number }) {
  return (
    <span
      className="relative inline-flex items-center justify-center overflow-hidden font-bold tabular-nums tracking-[-0.04em]"
      style={{ width: taille * 1.32, height: taille * 1.18, fontSize: taille * 0.95, lineHeight: 1, borderRadius: taille * 0.16, background: "linear-gradient(180deg, #2A2F3D 0%, #22262F 50%, #1A1D25 50%, #20232C 100%)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12), 0 6px 16px rgba(0,0,0,0.35)" }}
    >
      {texte}
      <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-black/55" />
    </span>
  );
}

/** Heure au centre, minutes de l'heure en cours dessinées comme un anneau qui se remplit. */
function Anneau({ date, diametre, className }: { date: Date; diametre: number; className?: string }) {
  const r = 44;
  const c = 2 * Math.PI * r;
  const part = (date.getMinutes() + date.getSeconds() / 60) / 60;
  return (
    <svg viewBox="0 0 100 100" width={diametre} height={diametre} className={className} role="img" aria-label={`${date.getHours()} h ${deux(date.getMinutes())}`} data-testid="horloge">
      <defs>
        <linearGradient id="anneau-degrade" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#7EA2FF" />
        </linearGradient>
      </defs>
      <circle cx={50} cy={50} r={r} fill="none" stroke="currentColor" strokeOpacity={0.18} strokeWidth={6} />
      <circle
        cx={50}
        cy={50}
        r={r}
        fill="none"
        stroke="url(#anneau-degrade)"
        strokeWidth={6}
        strokeLinecap="round"
        strokeDasharray={`${c * part} ${c}`}
        transform="rotate(-90 50 50)"
      />
      <text x={50} y={50} textAnchor="middle" dominantBaseline="central" fill="currentColor" style={{ fontSize: 26, fontWeight: 600, letterSpacing: "-0.04em", fontFamily: "Inter" }}>
        {deux(date.getHours())}:{deux(date.getMinutes())}
      </text>
    </svg>
  );
}

/** Cadran sans graduations : deux aiguilles franches et un point, rien d'autre. */
function Epuree({ date, diametre, className }: { date: Date; diametre: number; className?: string }) {
  const min = date.getMinutes() + date.getSeconds() / 60;
  const heu = (date.getHours() % 12) + min / 60;
  const aiguille = (angle: number, longueur: number, epaisseur: number, couleur: string) => {
    const a = ((angle - 90) * Math.PI) / 180;
    return <line x1={50} y1={50} x2={50 + Math.cos(a) * longueur} y2={50 + Math.sin(a) * longueur} stroke={couleur} strokeWidth={epaisseur} strokeLinecap="round" />;
  };
  return (
    <svg viewBox="0 0 100 100" width={diametre} height={diametre} className={className} role="img" aria-label={`${date.getHours()} h ${deux(date.getMinutes())}`} data-testid="horloge">
      <circle cx={50} cy={50} r={49} fill="rgba(255,255,255,0.08)" />
      {aiguille(heu * 30, 22, 7, "#FFFFFF")}
      {aiguille(min * 6, 36, 4, "#C9D6FF")}
      <circle cx={50} cy={50} r={4.5} fill="#7EA2FF" />
    </svg>
  );
}
