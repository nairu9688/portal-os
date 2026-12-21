import type { CSSProperties, ReactNode } from "react";

/**
 * Tuiles de l'écran Watch, façon écran d'accueil de l'Apple TV : chaque app a son fond plein et son logo au centre,
 * redessinés en SVG (nets à toutes les tailles). Usage personnel, sur le Portal de Naïm.
 */

interface Tuile {
  fond: string;
  logo: ReactNode;
}

const texte = (style: CSSProperties): CSSProperties => ({ fontFamily: "Inter, system-ui, sans-serif", lineHeight: 1, ...style });

const TUILES: Record<string, Tuile> = {
  netflix: {
    fond: "#000000",
    logo: (
      <span style={texte({ color: "#E50914", fontWeight: 900, fontSize: 38, letterSpacing: "0.02em", transform: "scaleY(1.35)", display: "inline-block" })}>NETFLIX</span>
    ),
  },
  youtube: {
    fond: "linear-gradient(160deg, #1f1f1f 0%, #0b0b0b 100%)",
    logo: (
      <span className="flex items-center gap-2">
        <svg viewBox="0 0 68 48" width="56" height="40" aria-hidden>
          <path d="M66.5 7.5c-.8-2.9-3-5.2-5.9-6C55.3 0 34 0 34 0S12.7 0 7.4 1.5c-2.9.8-5.1 3.1-5.9 6C0 12.8 0 24 0 24s0 11.2 1.5 16.5c.8 2.9 3 5.2 5.9 6C12.7 48 34 48 34 48s21.3 0 26.6-1.5c2.9-.8 5.1-3.1 5.9-6C68 35.2 68 24 68 24s0-11.2-1.5-16.5z" fill="#FF0000" />
          <path d="M27 34.3 45 24 27 13.7z" fill="#fff" />
        </svg>
        <span style={texte({ color: "#fff", fontWeight: 700, fontSize: 28, letterSpacing: "-0.03em" })}>YouTube</span>
      </span>
    ),
  },
  appletv: {
    fond: "linear-gradient(160deg, #2b2b2e 0%, #000 100%)",
    logo: (
      <span className="flex items-end gap-1">
        <svg viewBox="0 0 170 170" width="46" height="46" aria-hidden>
          <path
            fill="#fff"
            d="M150.4 130.3c-2.4 5.6-5.3 10.7-8.6 15.4-4.5 6.5-8.3 10.9-11.1 13.4-4.4 4-9.1 6.1-14.1 6.2-3.6 0-8-1-13.1-3.1-5.1-2.1-9.8-3.1-14.1-3.1-4.5 0-9.3 1-14.5 3.1-5.2 2.1-9.3 3.2-12.5 3.3-4.8.2-9.6-1.9-14.4-6.4-3-2.7-6.9-7.2-11.4-13.7-4.9-7-8.9-15.1-12.1-24.4-3.4-10-5.1-19.7-5.1-29.1 0-10.8 2.3-20.1 7-27.9 3.7-6.3 8.6-11.2 14.7-14.9 6.1-3.6 12.8-5.5 19.9-5.6 3.9 0 9 1.2 15.4 3.6 6.3 2.4 10.4 3.6 12.2 3.6 1.3 0 5.9-1.4 13.6-4.3 7.3-2.6 13.5-3.7 18.5-3.3 13.6 1.1 23.9 6.5 30.7 16.2-12.2 7.4-18.2 17.7-18.1 31 .1 10.3 3.9 18.9 11.2 25.7 3.3 3.2 7.1 5.6 11.2 7.3-.9 2.6-1.9 5.1-2.9 7.5zM119.1 7.2c0 8.1-3 15.7-8.9 22.7-7.1 8.4-15.8 13.2-25.2 12.4-.1-1-.2-2-.2-3.1 0-7.8 3.4-16.2 9.4-23 3-3.4 6.8-6.3 11.4-8.6 4.6-2.2 9-3.5 13.1-3.7.1 1.1.2 2.2.2 3.3z"
          />
        </svg>
        <span style={texte({ color: "#fff", fontWeight: 600, fontSize: 46, letterSpacing: "-0.04em" })}>tv</span>
      </span>
    ),
  },
  rtve: {
    fond: "linear-gradient(150deg, #FF6A13 0%, #E8541A 45%, #B8240F 100%)",
    logo: <span style={texte({ color: "#fff", fontWeight: 800, fontSize: 56, letterSpacing: "-0.05em" })}>rtve</span>,
  },
  freetv: {
    fond: "linear-gradient(160deg, #1a1a1a 0%, #000 100%)",
    logo: (
      <span className="flex items-baseline gap-2">
        <span style={texte({ color: "#CD1E25", fontWeight: 800, fontStyle: "italic", fontSize: 54, letterSpacing: "-0.04em" })}>free</span>
        <span style={texte({ color: "#fff", fontWeight: 800, fontSize: 30 })}>TV</span>
      </span>
    ),
  },
  tiktok: {
    fond: "#000000",
    logo: (
      <span className="flex items-center gap-3">
        <svg viewBox="0 0 48 48" width="50" height="50" aria-hidden>
          {/* La note de TikTok : la même forme trois fois, décalée (cyan, rouge, blanc). */}
          {[
            ["#25F4EE", -1.6, -1.6],
            ["#FE2C55", 1.6, 1.6],
            ["#fff", 0, 0],
          ].map(([c, dx, dy]) => (
            <path
              key={String(c)}
              transform={`translate(${dx} ${dy})`}
              fill={String(c)}
              d="M33.5 6c.6 4.9 3.4 8.3 8.5 8.6v5.6c-3 .3-5.6-.7-8.5-2.5v10.7c0 13.6-14.8 17.8-20.8 8.1-3.8-6.3-1.5-17.3 10.8-17.7v5.9c-.9.1-1.9.4-2.8.7-2.7.9-4.3 2.7-3.9 5.9.8 6.1 12 7.9 11.1-4V6h5.6z"
            />
          ))}
        </svg>
        <span style={texte({ color: "#fff", fontWeight: 800, fontSize: 34, letterSpacing: "-0.02em" })}>TikTok</span>
      </span>
    ),
  },
  podcasts: {
    fond: "linear-gradient(160deg, #F452FF 0%, #832BC1 100%)",
    logo: (
      <svg viewBox="0 0 64 64" width="72" height="72" aria-hidden fill="none" stroke="#fff" strokeLinecap="round">
        <circle cx="32" cy="26" r="6" fill="#fff" stroke="none" />
        <path d="M28 38h8l-1.5 16h-5z" fill="#fff" stroke="none" />
        <path d="M21 36a15 15 0 1 1 22 0" strokeWidth="4" />
        <path d="M14 43a24 24 0 1 1 36 0" strokeWidth="4" />
      </svg>
    ),
  },
  arte: {
    fond: "linear-gradient(150deg, #FA481C 0%, #E8411B 100%)",
    logo: <span style={texte({ color: "#000", fontWeight: 800, fontSize: 60, letterSpacing: "-0.06em" })}>arte</span>,
  },
  france24: {
    fond: "linear-gradient(150deg, #24418F 0%, #10275F 100%)",
    logo: (
      <span className="flex flex-col items-center">
        <span style={texte({ color: "#fff", fontWeight: 800, fontSize: 30, letterSpacing: "0.02em" })}>FRANCE</span>
        <span style={texte({ color: "#fff", fontWeight: 900, fontSize: 46 })}>24</span>
      </span>
    ),
  },
};

/** Tuile Apple TV d'une app ; null si on n'a pas de dessin pour elle. */
export function TuileWatch({ id, nom }: { id: string; nom: string }) {
  const t = TUILES[id];
  return (
    <span
      className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-[24px] shadow-[0_14px_34px_rgba(0,0,0,0.45)] ring-1 ring-white/10"
      style={{ background: t?.fond ?? "#222" }}
    >
      {t?.logo ?? <span style={texte({ color: "#fff", fontWeight: 700, fontSize: 30 })}>{nom}</span>}
      {/* Reflet en haut, comme les icônes de l'Apple TV. */}
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/15 via-transparent to-transparent" />
    </span>
  );
}
