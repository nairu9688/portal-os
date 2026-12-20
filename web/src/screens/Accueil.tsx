import { useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Check, ChevronLeft, ChevronRight, Minus, Plus, Search, Trash2, X } from "lucide-react";
import { disposition, navigation, pagesAccueil, scene } from "../lib/etat";
import { memoire } from "../lib/store";
import { ajouter, deplacer, deposer, envoyerVersPage, pagesSuivantes, recaler, redimensionner, retirer, sansPagesVides, sortesPresentes, SPANS, versPortrait } from "../lib/layout";
import type { Categorie, Placement, Taille, WidgetKind } from "../lib/types";
import { DIMENSIONS, Widget } from "../widgets/Widget";
import { CATEGORIES, LIBELLE_TAILLE, REGISTRE, WIDGETS } from "../widgets/registry";
import { Bouton, BoutonRond, cx, Segments } from "../ui/base";

const PAS_X = 289 + 20;
const PAS_Y = 290 + 20;
export const GRILLE_L = 1216;
export const GRILLE_H = 600;

function rect(p: Pick<Placement, "taille" | "col" | "row">) {
  const [w, h] = DIMENSIONS[p.taille];
  return { left: p.col * PAS_X, top: p.row * PAS_Y, width: w, height: h };
}

/* ------------------------------------------------------------------ */
/* Accueil normal                                                      */
/* ------------------------------------------------------------------ */

/** Taille d'un widget sur les pages suivantes : moyen s'il le peut, sinon sa première taille. */
const tailleParDefaut = (k: WidgetKind): Taille => (REGISTRE[k].tailles.includes("moyen") ? "moyen" : REGISTRE[k].tailles[0]);

/** Pages d'origine : la page 1 choisie, puis tous les autres widgets rangés automatiquement. */
function pagesDOrigine(page1: Placement[]): Placement[][] {
  // Anki et les Daily Brief en anglais et en espagnol ne sont pas ajoutés d'office (ils restent dans la bibliothèque).
  const exclus: WidgetKind[] = ["anki", "daily-brief-en", "daily-brief-es"];
  return [page1, ...pagesSuivantes(page1, WIDGETS.map((w) => w.kind).filter((k) => !exclus.includes(k)), tailleParDefaut)];
}

/** Les pages de l'accueil : celles réglées dans « Modifier », sinon celles d'origine. */
function usePages(): Placement[][] {
  const pages = pagesAccueil.use();
  const page1 = disposition.use();
  return useMemo(() => pages ?? pagesDOrigine(page1), [pages, page1]);
}

export const pageAccueil = memoire(0);

export function Accueil() {
  const { modifier } = navigation.use();
  const { portrait } = scene.use();
  if (modifier && !portrait) return <Editeur />;
  return <Pages portrait={portrait} />;
}

function Page({ placements, portrait }: { placements: Placement[]; portrait: boolean }) {
  if (portrait) {
    const layout = versPortrait(placements);
    return (
      <div className="grid h-full w-full flex-none grid-cols-2 grid-rows-4 gap-5" data-orientation="portrait">
        {layout.map((p) => {
          const [w, h] = SPANS[p.taille];
          return (
            <div key={p.id} className="min-h-0" style={{ gridColumn: `${p.col + 1} / span ${w}`, gridRow: `${p.row + 1} / span ${h}` }}>
              <Widget kind={p.kind} taille={p.taille} />
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <div className="relative flex-none" style={{ width: GRILLE_L, height: GRILLE_H }}>
      {placements.map((p) => (
        <div key={p.id} className="absolute" style={rect(p)}>
          <Widget kind={p.kind} taille={p.taille} />
        </div>
      ))}
    </div>
  );
}

/** Les pages de l'accueil, côte à côte : on glisse de droite à gauche pour voir la suite. */
function Pages({ portrait }: { portrait: boolean }) {
  const pages = usePages();
  const page = Math.min(pageAccueil.use(), pages.length - 1);
  const cadre = useRef<HTMLDivElement>(null);
  const [glisse, setGlisse] = useState(0);
  const depart = useRef<{ x: number; y: number } | null>(null);
  const aGlisse = useRef(false);
  const ecart = 20;
  const largeur = () => cadre.current?.clientWidth ?? GRILLE_L;

  return (
    <div className="relative -mt-2 flex min-h-0 grow flex-col portrait:mb-3" data-testid="grille" data-page={page}>
      <div
        ref={cadre}
        className={cx("relative min-h-0 grow touch-pan-y [overflow-x:clip] [overflow-clip-margin:24px]", portrait ? "" : "flex-none")}
        style={portrait ? undefined : { width: GRILLE_L, height: GRILLE_H }}
        onPointerDown={(e) => {
          depart.current = { x: e.clientX, y: e.clientY };
          aGlisse.current = false;
        }}
        onPointerMove={(e) => {
          const d = depart.current;
          if (!d) return;
          const dx = e.clientX - d.x;
          if (!aGlisse.current && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(e.clientY - d.y)) aGlisse.current = true;
          if (aGlisse.current) {
            // Résistance aux bords : pas de page avant la 1re ni après la dernière.
            const bord = (page === 0 && dx > 0) || (page === pages.length - 1 && dx < 0);
            setGlisse(bord ? dx / 4 : dx);
          }
        }}
        onPointerUp={(e) => {
          const d = depart.current;
          depart.current = null;
          setGlisse(0);
          if (!d || !aGlisse.current) return;
          const dx = e.clientX - d.x;
          const seuil = largeur() / 5;
          if (dx < -seuil && page < pages.length - 1) pageAccueil.set(page + 1);
          if (dx > seuil && page > 0) pageAccueil.set(page - 1);
        }}
        onPointerCancel={() => {
          depart.current = null;
          setGlisse(0);
        }}
        onClickCapture={(e) => {
          // Après un glissé, le relâchement n'ouvre pas le widget sous le doigt.
          if (aGlisse.current) {
            e.stopPropagation();
            e.preventDefault();
            aGlisse.current = false;
          }
        }}
      >
        <div className="absolute inset-y-0 left-0 overflow-visible" style={{ width: "100%" }}>
          <div
            className="flex h-full"
            style={{
              gap: ecart,
              transform: `translateX(calc(${-page} * (100% + ${ecart}px) + ${glisse}px))`,
              transition: glisse ? "none" : "transform 380ms cubic-bezier(0.2, 0.8, 0.2, 1)",
            }}
          >
            {pages.map((pl, k) => (
              <div key={k} className="h-full w-full flex-none" aria-hidden={k !== page} data-testid={`page-${k + 1}`}>
                <Page placements={pl} portrait={portrait} />
              </div>
            ))}
          </div>
        </div>
      </div>
      {pages.length > 1 && (
        <div className="absolute -bottom-[28px] portrait:-bottom-[38px] left-1/2 flex -translate-x-1/2" data-testid="points-pages">
          {pages.map((_, k) => (
            <button
              key={k}
              aria-label={`Page ${k + 1}`}
              onClick={() => pageAccueil.set(k)}
              className="flex h-[44px] w-[44px] items-center justify-center"
            >
              <span className={cx("h-[8px] rounded-full transition-all", k === page ? "w-[22px] bg-white" : "w-[8px] bg-white/40")} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Mode « Modifier l'accueil »                                         */
/* ------------------------------------------------------------------ */

const ECHELLE = 0.675;

type Glisse =
  | { type: "deplacer"; id: string; dx: number; dy: number; x: number; y: number; demarre: boolean; depart: { x: number; y: number } }
  | { type: "nouveau"; kind: WidgetKind; taille: Taille; x: number; y: number; demarre: boolean; depart: { x: number; y: number } };

function Editeur() {
  const pages = usePages();
  const [numPage, setNumPage] = useState(() => Math.min(pageAccueil.get(), pages.length - 1));
  const page = Math.min(numPage, pages.length - 1);
  const layout = pages[page];
  /** Remplace la disposition de la page en cours (et fige toutes les pages dans le réglage). */
  const ecrire = (l: Placement[]) => pagesAccueil.set(pages.map((pl, i) => (i === page ? l : pl)));
  const [selection, setSelection] = useState<string | null>(layout[0]?.id ?? null);
  const [glisse, setGlisse] = useState<Glisse | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [apercu, setApercu] = useState<WidgetKind | null>(null);
  const grilleRef = useRef<HTMLDivElement>(null);
  const depotRef = useRef<HTMLDivElement>(null);

  const appliquer = (l: Placement[] | null, echec: string) => {
    if (l) {
      ecrire(l);
      setMessage(null);
      return true;
    }
    setMessage(echec);
    return false;
  };

  /** Position du doigt en coordonnées de grille (non mises à l'échelle). */
  const versGrille = (clientX: number, clientY: number) => {
    const r = grilleRef.current!.getBoundingClientRect();
    return { x: (clientX - r.left) / ECHELLE, y: (clientY - r.top) / ECHELLE };
  };

  const surGrille = (clientX: number, clientY: number) => {
    const r = grilleRef.current!.getBoundingClientRect();
    return clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
  };

  const surDepot = (clientX: number, clientY: number) => {
    const r = depotRef.current?.getBoundingClientRect();
    return !!r && clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
  };

  /** Case visée pour un doigt en (x, y) pendant le glisser `g`. */
  const calculerCible = (g: Glisse | null, x: number, y: number) => {
    if (!g?.demarre || !grilleRef.current) return null;
    if (g.type === "deplacer") {
      const p = layout.find((w) => w.id === g.id);
      if (!p) return null;
      const pos = versGrille(x, y);
      return { taille: p.taille, ...recaler(p.taille, Math.round((pos.x - g.dx) / PAS_X), Math.round((pos.y - g.dy) / PAS_Y)) };
    }
    if (!surGrille(x, y)) return null;
    const pos = versGrille(x, y);
    const [w, h] = SPANS[g.taille];
    return { taille: g.taille, ...recaler(g.taille, Math.floor(pos.x / PAS_X - (w - 1) / 2), Math.floor(pos.y / PAS_Y - (h - 1) / 2)) };
  };

  const cible = glisse ? calculerCible(glisse, glisse.x, glisse.y) : null;

  const debutGlisse = (e: RPointerEvent, g: Glisse) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    setGlisse(g);
  };

  const bouger = (e: RPointerEvent) => {
    if (!glisse) return;
    const demarre = glisse.demarre || Math.hypot(e.clientX - glisse.depart.x, e.clientY - glisse.depart.y) > 10;
    setGlisse({ ...glisse, x: e.clientX, y: e.clientY, demarre });
  };

  const lacher = (e: RPointerEvent) => {
    if (!glisse) return;
    // Recalcul à partir du point de lâcher : le dernier rendu peut avoir un mouvement de retard.
    const demarre = glisse.demarre || Math.hypot(e.clientX - glisse.depart.x, e.clientY - glisse.depart.y) > 10;
    const g = { ...glisse, demarre };
    const cible = calculerCible(g, e.clientX, e.clientY);
    setGlisse(null);
    if (!g.demarre) {
      if (g.type === "deplacer") setSelection(g.id);
      // Un simple toucher dans la bibliothèque ouvre l'aperçu du widget.
      if (g.type === "nouveau") setApercu(g.kind);
      return;
    }
    if (g.type === "deplacer" && cible) appliquer(deplacer(layout, g.id, cible.col, cible.row), "Pas de place à cet endroit.");
    if (g.type === "nouveau") {
      if (cible) {
        const l = deposer(layout, g.kind, g.taille, cible.col, cible.row);
        if (appliquer(l, "Pas de place : retire ou réduis un widget.") && l) setSelection(l.find((p) => p.kind === g.kind)!.id);
      } else if (surDepot(e.clientX, e.clientY)) ajouterWidget(g.kind);
    }
  };

  /** Ajoute un widget : dans la taille demandée si elle tient, sinon moyen, petit puis grand. */
  const ajouterWidget = (kind: WidgetKind, taille?: Taille): boolean => {
    const def = REGISTRE[kind];
    const ordre = [taille, "moyen", "petit", "grand"].filter((t, i, a) => t && def.tailles.includes(t as Taille) && a.indexOf(t) === i) as Taille[];
    for (const t of ordre) {
      const l = ajouter(layout, kind, t);
      if (l) {
        ecrire(l);
        setSelection(l[l.length - 1].id);
        setMessage(t === taille || !taille ? null : `Pas de place en ${LIBELLE_TAILLE[taille]} : ajouté en ${LIBELLE_TAILLE[t]}.`);
        return true;
      }
    }
    setMessage("Plus de place : retire ou réduis un widget.");
    return false;
  };

  const terminer = () => {
    // Les pages vidées disparaissent ; l'accueil s'ouvre sur la page qu'on modifiait.
    const restantes = sansPagesVides(pages);
    if (restantes.length !== pages.length) pagesAccueil.set(restantes);
    pageAccueil.set(Math.min(page, restantes.length - 1));
    navigation.set((n) => ({ ...n, modifier: false }));
  };

  const changerPage = (i: number) => {
    setNumPage(i);
    setSelection(pages[i]?.[0]?.id ?? null);
    setMessage(null);
  };
  const nouvellePage = () => {
    pagesAccueil.set([...pages, []]);
    changerPage(pages.length);
  };
  const supprimerPage = () => {
    if (pages.length < 2) return;
    pagesAccueil.set(pages.filter((_, i) => i !== page));
    changerPage(Math.max(0, page - 1));
  };
  const envoyer = (vers: number) => {
    if (!selection) return;
    const p = layout.find((x) => x.id === selection);
    if (!p) return;
    const r = envoyerVersPage(pages, page, selection, vers, REGISTRE[p.kind].tailles);
    if (r) {
      pagesAccueil.set(r);
      setSelection(null);
      setMessage(`${REGISTRE[p.kind].nom} est maintenant sur la page ${vers + 1}.`);
    } else setMessage(`Pas de place sur la page ${vers + 1}.`);
  };
  const selectionnee = layout.find((x) => x.id === selection);

  return (
    <div className="absolute inset-0 flex" onPointerMove={bouger} onPointerUp={lacher} onPointerCancel={() => setGlisse(null)} data-testid="editeur">
      <div className="flex w-[840px] flex-none flex-col px-5 pt-5">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-[28px] font-bold leading-[34px]">Modifier l'accueil</h1>
            <p className="texte-2 text-[18px] leading-[24px]">{message ?? "Touche un widget pour changer sa taille, glisse-le pour le déplacer"}</p>
          </div>
          <Bouton variante="plein" onClick={terminer} testId="termine" className="px-7">
            Terminé
          </Bouton>
        </div>

        <div className="mt-3 flex flex-none items-center gap-2" data-testid="barre-pages">
          {pages.map((pl, i) => (
            <button
              key={i}
              onClick={() => changerPage(i)}
              className={cx("appui min-h-[56px] rounded-full px-5 text-[17px] font-semibold", i === page ? "bg-white text-encre" : "creux")}
              aria-pressed={i === page}
            >
              Page {i + 1}
              {pl.length === 0 && <span className="ml-1 opacity-60">(vide)</span>}
            </button>
          ))}
          <button onClick={nouvellePage} className="appui creux flex min-h-[56px] items-center gap-1 rounded-full px-4 text-[17px] font-semibold" data-testid="nouvelle-page">
            <Plus size={20} /> Page
          </button>
          {pages.length > 1 && (
            <button onClick={supprimerPage} aria-label={`Supprimer la page ${page + 1}`} className="appui creux ml-auto flex h-[56px] w-[56px] items-center justify-center rounded-full">
              <Trash2 size={20} strokeWidth={1.75} />
            </button>
          )}
        </div>

        <div ref={grilleRef} className="relative mt-3 flex-none" style={{ width: GRILLE_L * ECHELLE, height: GRILLE_H * ECHELLE }}>
          <div className="absolute left-0 top-0 origin-top-left" style={{ width: GRILLE_L, height: GRILLE_H, transform: `scale(${ECHELLE})` }}>
            {/* cases vides */}
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="absolute rounded-[32px] border-2 border-dashed border-white/15" style={rect({ taille: "petit", col: i % 4, row: Math.floor(i / 4) })} />
            ))}
            {cible && <div className="absolute rounded-[40px] border-[3px] border-dashed border-white/80 bg-white/10" style={rect(cible)} />}
            {layout.map((p) => {
              const selectionne = selection === p.id;
              const enGlisse = glisse?.type === "deplacer" && glisse.id === p.id && glisse.demarre;
              const r = rect(p);
              const decalage = enGlisse ? (() => {
                const g = versGrille(glisse.x, glisse.y);
                return { left: g.x - glisse.dx, top: g.y - glisse.dy, zIndex: 20, opacity: 0.9 };
              })() : {};
              const def = REGISTRE[p.kind];
              return (
                <div
                  key={p.id}
                  className={cx("absolute touch-none", !enGlisse && "transition-all duration-200")}
                  style={{ ...r, ...decalage }}
                  data-testid={`edition-${p.kind}`}
                  onPointerDown={(e) => {
                    const g = versGrille(e.clientX, e.clientY);
                    debutGlisse(e, { type: "deplacer", id: p.id, dx: g.x - r.left, dy: g.y - r.top, x: e.clientX, y: e.clientY, demarre: false, depart: { x: e.clientX, y: e.clientY } });
                  }}
                >
                  <Widget kind={p.kind} taille={p.taille} apercu className={cx(selectionne && "!border-[4px] !border-white")} />
                  <button
                    aria-label={`Retirer ${def.nom}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => {
                      ecrire(retirer(layout, p.id));
                      if (selectionne) setSelection(null);
                    }}
                    // 83 px dans la grille réduite = 56 px à l'écran (cible tactile minimale).
                    className="absolute -left-[38px] -top-[38px] flex h-[83px] w-[83px] items-center justify-center"
                  >
                    <span className={cx("flex h-[56px] w-[56px] items-center justify-center rounded-full text-white shadow-lg", selectionne ? "bg-[#E5484D]" : "bg-[#5B6170]")}>
                      <Minus size={34} strokeWidth={3} />
                    </span>
                  </button>
                  {selectionne && def.tailles.length > 1 && (
                    <div className="absolute bottom-6 left-6" onPointerDown={(e) => e.stopPropagation()}>
                      <Segments
                        options={def.tailles.map((t) => ({ valeur: t, libelle: LIBELLE_TAILLE[t] }))}
                        valeur={p.taille}
                        onChange={(t) => appliquer(redimensionner(layout, p.id, t), `Pas assez de place pour la taille ${LIBELLE_TAILLE[t]}.`)}
                        className="!bg-black/45 scale-[1.4815] origin-bottom-left"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {selectionnee && pages.length > 1 && (
          <div className="mt-3 flex min-h-[56px] flex-none items-center gap-3" data-testid="envoyer-vers">
            <span className="texte-2 truncate text-[18px]">Envoyer {REGISTRE[selectionnee.kind].nom} sur la</span>
            {pages.map((_, i) =>
              i === page ? null : (
                <button key={i} onClick={() => envoyer(i)} className="appui min-h-[56px] flex-none rounded-full bg-white px-5 text-[17px] font-semibold text-encre">
                  page {i + 1}
                </button>
              ),
            )}
          </div>
        )}

        <div
          ref={depotRef}
          className={cx(
            "mt-3 flex h-[76px] flex-none items-center justify-center gap-3 rounded-[28px] border-2 border-dashed text-[20px] font-semibold",
            glisse?.type === "nouveau" && glisse.demarre ? "border-white bg-white/10" : "border-white/35 texte-2",
          )}
        >
          <Plus size={24} /> Dépose un widget ici
        </div>
      </div>

      <Bibliotheque
        presents={sortesPresentes(pages)}
        onAjouter={(k) => ajouterWidget(k)}
        onApercu={setApercu}
        onGlisser={(e, kind) => {
          const def = REGISTRE[kind];
          const taille: Taille = def.tailles.includes("moyen") ? "moyen" : def.tailles[0];
          debutGlisse(e, { type: "nouveau", kind, taille, x: e.clientX, y: e.clientY, demarre: false, depart: { x: e.clientX, y: e.clientY } });
        }}
      />

      {apercu && (
        <ApercuWidget
          kind={apercu}
          present={sortesPresentes(pages).has(apercu)}
          message={message}
          onChanger={(k) => {
            setMessage(null);
            setApercu(k);
          }}
          onFermer={() => {
            setMessage(null);
            setApercu(null);
          }}
          onAjouter={(t) => ajouterWidget(apercu, t) && setApercu(null)}
        />
      )}

      {glisse?.type === "nouveau" && glisse.demarre && (
        <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white px-5 py-3 text-[18px] font-semibold text-encre shadow-xl" style={{ left: glisse.x, top: glisse.y }}>
          {REGISTRE[glisse.kind].nom}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Bibliothèque                                                        */
/* ------------------------------------------------------------------ */

function Bibliotheque({
  presents,
  onAjouter,
  onApercu,
  onGlisser,
}: {
  presents: Set<WidgetKind>;
  onAjouter: (k: WidgetKind) => void;
  onApercu: (k: WidgetKind) => void;
  onGlisser: (e: RPointerEvent, k: WidgetKind) => void;
}) {
  const [recherche, setRecherche] = useState("");
  // Où le doigt s'est posé, et si le widget était déjà présent à ce moment-là.
  const appui = useRef<{ x: number; y: number; deja: boolean } | null>(null);
  const [categorie, setCategorie] = useState<Categorie | "Tout">("Tout");
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const liste = WIDGETS.filter((w) => (categorie === "Tout" || w.categorie === categorie) && norm(w.nom + " " + w.categorie).includes(norm(recherche)));

  return (
    <aside className="panneau my-5 mr-5 flex min-w-0 grow flex-col gap-4 p-5" data-testid="bibliotheque">
      <div className="flex flex-col">
        <h2 className="text-[28px] font-bold leading-[34px]">Widgets</h2>
        <span className="texte-2 text-[17px] leading-[22px]">Touche un widget pour l'aperçu, glisse-le pour l'ajouter</span>
      </div>
      <label className="creux flex min-h-[56px] items-center gap-3 rounded-full px-5">
        <Search size={22} className="texte-2" />
        <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher un widget" className="min-w-0 grow bg-transparent text-[19px] outline-none placeholder:text-white/55" />
      </label>
      <div className="flex flex-wrap gap-2">
        {(["Tout", ...CATEGORIES] as const).map((c) => (
          <button
            key={c}
            onClick={() => setCategorie(c)}
            className={cx("appui min-h-[44px] rounded-full px-4 text-[17px] font-semibold", categorie === c ? "bg-white text-encre" : "creux")}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="defile -mx-1 flex min-h-0 grow flex-col gap-2 px-1 pb-2">
        {liste.map((w) => {
          const deja = presents.has(w.kind);
          return (
            <div
              key={w.kind}
              // touch-pan-y : un glissé vertical fait défiler la liste ; un glissé horizontal emmène le widget vers la grille.
              className="creux flex touch-pan-y flex-col gap-3 rounded-[22px] p-3"
              onPointerDown={(e) => {
                appui.current = { x: e.clientX, y: e.clientY, deja };
                if (!deja) onGlisser(e, w.kind);
              }}
              onClick={(e) => {
                const a = appui.current;
                if (a?.deja && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 10) onApercu(w.kind);
              }}
              data-testid={`biblio-${w.kind}`}
            >
              <MiniApercu kind={w.kind} />
              <div className="flex items-center gap-3 px-1">
                <div className="flex min-w-0 grow flex-col">
                  <span className="truncate text-[20px] font-semibold leading-[26px]">{w.nom}</span>
                  <span className="texte-2 text-[17px] leading-[22px]">{w.tailles.map((t) => LIBELLE_TAILLE[t]).join(" · ")}</span>
                </div>
                <button
                  aria-label={deja ? `${w.nom} est déjà sur l'accueil` : `Ajouter ${w.nom}`}
                  disabled={deja}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => onAjouter(w.kind)}
                  className={cx("appui flex h-[56px] w-[56px] flex-none items-center justify-center rounded-full", deja ? "bg-white/15" : "bg-white text-encre")}
                >
                  {deja ? <Check size={22} /> : <Plus size={26} strokeWidth={2.25} />}
                </button>
              </div>
            </div>
          );
        })}
        {!liste.length && <p className="texte-2 p-4 text-[19px]">Aucun widget ne correspond.</p>}
      </div>
    </aside>
  );
}

/** Miniature du vrai widget (taille Moyen s'il l'a, sinon la sienne), dans la liste de la bibliothèque. */
function MiniApercu({ kind }: { kind: WidgetKind }) {
  const def = REGISTRE[kind];
  const taille: Taille = def.tailles.includes("moyen") ? "moyen" : def.tailles[0];
  const [l, h] = DIMENSIONS[taille];
  const e = 0.52;
  return (
    <div className="pointer-events-none flex h-[156px] items-center justify-center overflow-hidden rounded-[18px] bg-black/15" aria-hidden>
      <div style={{ width: l * e, height: h * e }}>
        <div className="origin-top-left" style={{ width: l, height: h, transform: `scale(${e})` }}>
          <Widget kind={kind} taille={taille} apercu />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Aperçu d'un widget avant de l'ajouter                               */
/* ------------------------------------------------------------------ */

function ApercuWidget({
  kind,
  present,
  message,
  onChanger,
  onFermer,
  onAjouter,
}: {
  kind: WidgetKind;
  present: boolean;
  message: string | null;
  onChanger: (k: WidgetKind) => void;
  onFermer: () => void;
  onAjouter: (t: Taille) => void;
}) {
  const def = REGISTRE[kind];
  const [taille, setTaille] = useState<Taille>(def.tailles.includes("moyen") ? "moyen" : def.tailles[0]);
  const i = WIDGETS.findIndex((w) => w.kind === kind);
  const voisin = (pas: number) => {
    const w = WIDGETS[(i + pas + WIDGETS.length) % WIDGETS.length];
    setTaille(w.tailles.includes("moyen") ? "moyen" : w.tailles[0]);
    onChanger(w.kind);
  };
  const [l, h] = DIMENSIONS[taille];
  // La zone d'aperçu fait 640 × 560 : le Grand (598 × 600) est légèrement réduit.
  const echelle = Math.min(1, 600 / l, 540 / h);

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-xl"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onFermer}
      data-testid="apercu-widget"
    >
      <div className="panneau flex h-[680px] w-[1180px] gap-8 p-8" onClick={(e) => e.stopPropagation()}>
        <div className="creux flex w-[660px] flex-none items-center justify-center rounded-[32px]">
          <div style={{ width: l * echelle, height: h * echelle }}>
            <div className="origin-top-left" style={{ width: l, height: h, transform: `scale(${echelle})` }}>
              <Widget key={kind + taille} kind={kind} taille={taille} apercu />
            </div>
          </div>
        </div>
        <div className="flex min-w-0 grow flex-col gap-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-1">
              <span className="texte-2 text-[18px] font-semibold uppercase tracking-[0.08em]">{def.categorie}</span>
              <h2 className="text-[32px] font-bold leading-[38px]">{def.nom}</h2>
            </div>
            <BoutonRond label="Fermer l'aperçu" onClick={onFermer}>
              <X size={28} strokeWidth={1.75} />
            </BoutonRond>
          </div>
          <div className="flex flex-col gap-2">
            <span className="texte-2 text-[18px]">Taille</span>
            {def.tailles.length > 1 ? (
              <Segments options={def.tailles.map((t) => ({ valeur: t, libelle: LIBELLE_TAILLE[t] }))} valeur={taille} onChange={setTaille} className="self-start" />
            ) : (
              <span className="text-[20px] font-semibold">{LIBELLE_TAILLE[taille]} uniquement</span>
            )}
          </div>
          <p className="texte-2 text-[19px] leading-[27px]">
            {present
              ? "Ce widget est déjà sur ta page d'accueil. Touche-le dans la grille pour changer sa taille."
              : "L'aperçu montre le widget avec tes vraies données, tel qu'il apparaîtra sur l'accueil."}
          </p>
          {message && !present && (
            <p className="rounded-[20px] bg-[#E5484D]/25 px-5 py-4 text-[19px] leading-[27px]" role="alert">
              {message} Il reste visible sur les pages suivantes de l'accueil.
            </p>
          )}
          <div className="mt-auto flex flex-col gap-4">
            <Bouton variante="plein" disabled={present} onClick={() => onAjouter(taille)} icone={present ? <Check size={24} /> : <Plus size={24} />} className="h-[64px] text-[20px]" testId="apercu-ajouter">
              {present ? "Déjà sur l'accueil" : `Ajouter en ${LIBELLE_TAILLE[taille]}`}
            </Bouton>
            <div className="flex items-center justify-between">
              <BoutonRond label="Widget précédent" onClick={() => voisin(-1)}>
                <ChevronLeft size={28} strokeWidth={1.75} />
              </BoutonRond>
              <span className="texte-2 text-[18px]">
                {i + 1} sur {WIDGETS.length}
              </span>
              <BoutonRond label="Widget suivant" onClick={() => voisin(1)}>
                <ChevronRight size={28} strokeWidth={1.75} />
              </BoutonRond>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
