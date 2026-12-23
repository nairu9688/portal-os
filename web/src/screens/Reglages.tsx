import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import qrcode from "qrcode-generator";
import { ImagePlus, Pipette, Plus, Trash2 } from "lucide-react";
import { bridge, estSurAppareil, on } from "../lib/bridge";
import { appliquerMotReveil, reveil, type EtatReveil } from "../lib/assistantLive";
import { parcourir, raccourcisMusique, retenirPlaylist, type ElementBibliotheque, type RaccourciMusique } from "../lib/musique";
import { activerNuit, aller, disposition, LAYOUT_PAR_DEFAUT, pagesAccueil, reglages, souvenirs, type Reglages as R } from "../lib/etat";
import { invaliderRessource } from "../lib/ressource";
import { useMaintenant } from "../lib/horloge";
import { INFOS_HORLOGE, STYLES_HORLOGE, STYLES_RONDS, styleValide } from "../lib/horloges";
import { etatSync, lancerVeille, MODES_VEILLE, photosAlbum, STYLES_ALTERNES, synchroniserAlbum, veilleReglages } from "../lib/veille";
import { Cadran } from "../ui/Cadran";
import { ONGLETS_POSSIBLES } from "../ui/Chrome";
import { uid } from "../lib/store";
import type { IA } from "../lib/types";
import { ReglagesCamera } from "./ReglagesCamera";
import { Bouton, BoutonRond, cx, EnTete, Interrupteur, Panneau, Segments } from "../ui/base";
import { COULEURS, DEGRADES, IMAGES, importerPhoto, MAX_PHOTOS, photosFond, styleFond, supprimerPhoto } from "../lib/fonds";

type Section = "apparence" | "veille" | "accueil" | "telecommande" | "camera" | "sources" | "assistant" | "memoire" | "ecran" | "appareil";

const SECTIONS: { id: Section; nom: string }[] = [
  { id: "apparence", nom: "Thème et fond" },
  { id: "veille", nom: "Écran de veille" },
  { id: "accueil", nom: "Accueil et routines" },
  { id: "telecommande", nom: "Télécommande" },
  { id: "camera", nom: "Caméra et présence" },
  { id: "sources", nom: "Comptes et sources" },
  { id: "assistant", nom: "Assistant" },
  { id: "memoire", nom: "Ce dont je me souviens" },
  { id: "ecran", nom: "Luminosité et nuit" },
  { id: "appareil", nom: "Appareil" },
];

function maj(p: Partial<R>) {
  reglages.set((r) => ({ ...r, ...p }));
}

export function Ligne({ titre, texte, children }: { titre: string; texte?: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-[72px] items-center gap-6 border-b border-white/10 py-3">
      <div className="flex min-w-0 grow flex-col">
        <span className="text-[21px] font-semibold leading-[28px]">{titre}</span>
        {texte && <span className="texte-2 text-[18px] leading-[24px]">{texte}</span>}
      </div>
      {children}
    </div>
  );
}

function ChampSource({ titre, texte, cle, placeholder, secret }: { titre: string; texte: string; cle: keyof R["sources"]; placeholder: string; secret?: boolean }) {
  const r = reglages.use();
  const [valeur, setValeur] = useState(r.sources[cle]);
  const modifie = valeur !== r.sources[cle];
  return (
    <div className="flex flex-col gap-2 border-b border-white/10 py-4">
      <span className="text-[21px] font-semibold">{titre}</span>
      <span className="texte-2 text-[18px] leading-[24px]">{texte}</span>
      <div className="flex gap-3">
        <input className="champ" type={secret ? "password" : "text"} value={valeur} placeholder={placeholder} onChange={(e) => setValeur(e.target.value)} spellCheck={false} />
        <Bouton
          variante={modifie ? "plein" : "creux"}
          disabled={!modifie}
          onClick={() => {
            maj({ sources: { ...r.sources, [cle]: valeur.trim() } });
            invaliderRessource("");
          }}
        >
          Enregistrer
        </Bouton>
      </div>
      <span className="texte-3 text-[17px]">{r.sources[cle] ? "Réglé" : "Non réglé : données d'exemple"}</span>
    </div>
  );
}

type OngletFond = "images" | "couleurs" | "photos";

function Vignette({ actif, onClick, style, nom, testId, children }: { actif: boolean; onClick: () => void; style: CSSProperties; nom: string; testId?: string; children?: ReactNode }) {
  return (
    <button onClick={onClick} className="appui flex flex-col gap-2 text-left" data-testid={testId} aria-pressed={actif}>
      <span className={cx("relative block h-[110px] w-[176px] rounded-[18px] bg-cover bg-center", actif ? "ring-4 ring-white" : "ring-1 ring-white/20")} style={style}>
        {children}
      </span>
      <span className="text-[18px] font-medium">{nom}</span>
    </button>
  );
}

function ChoixFond() {
  const r = reglages.use();
  const photos = photosFond.use();
  const [onglet, setOnglet] = useState<OngletFond>(() =>
    r.fond.startsWith("photo") ? "photos" : r.fond.startsWith("couleur:") || r.fond.startsWith("degrade:") ? "couleurs" : "images",
  );
  const [message, setMessage] = useState("");
  const [enCours, setEnCours] = useState(false);

  async function ajouter(fichiers: FileList | null) {
    if (!fichiers?.length) return;
    setEnCours(true);
    setMessage("");
    let dernier = "";
    try {
      for (const f of Array.from(fichiers)) dernier = await importerPhoto(f);
      if (dernier) maj({ fond: "photo:" + dernier });
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 border-b border-white/10 py-4">
      <div className="flex items-center justify-between">
        <span className="text-[21px] font-semibold">Fond d'écran</span>
        <Segments
          options={[
            { valeur: "images", libelle: "Images" },
            { valeur: "couleurs", libelle: "Couleurs" },
            { valeur: "photos", libelle: "Mes photos" },
          ]}
          valeur={onglet}
          onChange={setOnglet}
        />
      </div>

      {onglet === "images" && (
        <div className="flex flex-wrap gap-4">
          {IMAGES.map((f) => (
            <Vignette key={f.id} actif={r.fond === f.id} onClick={() => maj({ fond: f.id })} style={styleFond(f.id, r.theme)} nom={f.nom} />
          ))}
        </div>
      )}

      {onglet === "couleurs" && (
        <>
          <span className="texte-2 text-[18px]">Dégradés</span>
          <div className="flex flex-wrap gap-4">
            {DEGRADES.map((d) => (
              <Vignette key={d.id} actif={r.fond === "degrade:" + d.id} onClick={() => maj({ fond: "degrade:" + d.id })} style={{ backgroundImage: d.css }} nom={d.nom} testId={`degrade-${d.id}`} />
            ))}
          </div>
          <span className="texte-2 text-[18px]">Couleurs unies</span>
          <div className="flex flex-wrap gap-3">
            {COULEURS.map((c) => (
              <button
                key={c.couleur}
                onClick={() => maj({ fond: "couleur:" + c.couleur })}
                className="appui flex w-[84px] flex-col items-center gap-2"
                aria-pressed={r.fond === "couleur:" + c.couleur}
                data-testid={`couleur-${c.nom}`}
              >
                <span className={cx("block h-[64px] w-[64px] rounded-full", r.fond === "couleur:" + c.couleur ? "ring-4 ring-white" : "ring-1 ring-white/25")} style={{ backgroundColor: c.couleur }} />
                <span className="text-[17px]">{c.nom}</span>
              </button>
            ))}
            <label className="appui relative flex w-[84px] cursor-pointer flex-col items-center gap-2" data-testid="couleur-perso">
              <span
                className={cx("flex h-[64px] w-[64px] items-center justify-center rounded-full", r.fond === "couleur:" + r.couleurPerso ? "ring-4 ring-white" : "ring-1 ring-white/25")}
                style={{ backgroundColor: r.couleurPerso }}
              >
                <Pipette size={26} strokeWidth={1.6} />
              </span>
              <span className="text-[17px]">Autre</span>
              <input
                type="color"
                aria-label="Choisir une autre couleur"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                value={r.couleurPerso}
                onChange={(e) => maj({ couleurPerso: e.target.value.toUpperCase(), fond: "couleur:" + e.target.value.toUpperCase() })}
              />
            </label>
          </div>
        </>
      )}

      {onglet === "photos" && (
        <>
          <Ligne titre="Album iCloud en diaporama" texte="Les photos de l'album de l'écran de veille, une toutes les quelques minutes">
            <Interrupteur label="Album iCloud en diaporama" actif={r.fond === "album"} onChange={(v) => maj({ fond: v ? "album" : "auto" })} />
          </Ligne>
          <div className="flex flex-wrap gap-4">
            {photos.map((id, i) => (
              <div key={id} className="relative">
                <Vignette actif={r.fond === "photo:" + id} onClick={() => maj({ fond: "photo:" + id })} style={styleFond("photo:" + id, r.theme)} nom={`Photo ${i + 1}`} testId="photo-fond" />
                <BoutonRond
                  label={`Supprimer la photo ${i + 1}`}
                  className="!absolute right-[-10px] top-[-10px] bg-black/60"
                  onClick={() => {
                    if (r.fond === "photo:" + id) maj({ fond: "auto" });
                    supprimerPhoto(id);
                  }}
                >
                  <Trash2 size={24} strokeWidth={1.6} />
                </BoutonRond>
              </div>
            ))}
            {photos.length < MAX_PHOTOS && (
              <label className="appui relative flex cursor-pointer flex-col gap-2" data-testid="ajouter-photo">
                <span className="creux flex h-[110px] w-[176px] flex-col items-center justify-center gap-1 rounded-[18px] border-2 border-dashed border-white/30">
                  <ImagePlus size={34} strokeWidth={1.5} />
                </span>
                <span className="text-[18px] font-medium">{enCours ? "Import…" : "Ajouter"}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  aria-label="Ajouter des photos"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  onChange={(e) => {
                    void ajouter(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
          {message && <span className="text-[18px] text-[#FFB4A8]">{message}</span>}
          {photos.length === 0 && (
            <span className="texte-2 text-[18px] leading-[24px]">
              Sur le Portal, le sélecteur d'Android s'ouvre. Pour y mettre des photos depuis l'ordinateur : adb push photo.jpg /sdcard/Download/
            </span>
          )}
          {photos.length >= 2 && (
            <>
              <Ligne titre="Faire défiler mes photos" texte="Une photo différente à intervalle régulier">
                <Interrupteur label="Faire défiler mes photos" actif={r.fond === "photos"} onChange={(v) => maj({ fond: v ? "photos" : "photo:" + photos[0] })} />
              </Ligne>

            </>
          )}
          {photos.length > 0 && <span className="texte-3 text-[17px]">En portrait, le cadre photo fait défiler ces photos.</span>}
        </>
      )}

      {(r.fond === "photos" || r.fond === "album") && (
        <Ligne titre="Changer de photo toutes les" texte="Mes photos et album iCloud en diaporama">
          <Segments
            taille="compact"
            options={[
              { valeur: "0.5", libelle: "30 s" },
              { valeur: "1", libelle: "1 min" },
              { valeur: "5", libelle: "5 min" },
              { valeur: "10", libelle: "10 min" },
              { valeur: "30", libelle: "30 min" },
              { valeur: "60", libelle: "1 h" },
            ]}
            valeur={String(r.diaporamaMinutes)}
            onChange={(v) => maj({ diaporamaMinutes: Number(v) })}
          />
        </Ligne>
      )}
      <Ligne titre="Flou du fond" texte="Adoucit la photo derrière les widgets">
        <Segments
          taille="compact"
          options={[
            { valeur: "aucun", libelle: "Aucun" },
            { valeur: "leger", libelle: "Léger" },
            { valeur: "moyen", libelle: "Moyen" },
            { valeur: "fort", libelle: "Fort" },
          ]}
          valeur={r.flouFond}
          onChange={(flouFond) => maj({ flouFond })}
        />
      </Ligne>
      <Ligne titre="Voile de lisibilité" texte="Assombrit le fond pour que le texte reste lisible">
        <Segments
          options={[
            { valeur: "auto", libelle: "Auto" },
            { valeur: "aucun", libelle: "Aucun" },
            { valeur: "leger", libelle: "Léger" },
            { valeur: "fort", libelle: "Fort" },
          ]}
          valeur={r.voileFond}
          onChange={(voileFond) => maj({ voileFond })}
        />
      </Ligne>
    </div>
  );
}

function Apparence() {
  const r = reglages.use();
  return (
    <>
      <Ligne titre="Thème" texte="Verre : panneaux de verre. Aube : panneaux sombres et horloge arrondie.">
        <Segments
          options={[
            { valeur: "verre", libelle: "Verre" },
            { valeur: "aube", libelle: "Aube" },
          ]}
          valeur={r.theme}
          onChange={(theme) => maj({ theme })}
        />
      </Ligne>
      <ChoixFond />
      <Ligne titre="Prénom" texte="Pour la salutation de l'horloge">
        <input className="champ !w-[260px]" value={r.prenom} onChange={(e) => maj({ prenom: e.target.value })} />
      </Ligne>
      <Ligne titre="Contour en verre des barres" texte="Capsules autour des barres du haut et du bas. Désactivé : les boutons flottent directement sur le fond">
        <Interrupteur label="Contour en verre des barres" actif={r.barresVerre} onChange={(v) => maj({ barresVerre: v })} />
      </Ligne>
      <Ligne titre="Effets allégés" texte="Coupe les flous si l'interface rame sur le Portal">
        <Interrupteur label="Effets allégés" actif={r.effetsAlleges} onChange={(v) => maj({ effetsAlleges: v })} />
      </Ligne>
    </>
  );
}

function ChoixHorloge() {
  const r = reglages.use();
  const maintenant = useMaintenant();
  return (
    <div className="flex flex-col gap-4 border-b border-white/10 py-4">
      <span className="text-[21px] font-semibold">Style de l'horloge</span>
      <div className="flex flex-wrap gap-3">
        {STYLES_HORLOGE.map((s) => (
          <button
            key={s.id}
            onClick={() => maj({ horloge: { ...r.horloge, style: s.id } })}
            aria-pressed={styleValide(r.horloge.style) === s.id}
            data-testid={`style-horloge-${s.id}`}
            className={cx("appui flex h-[150px] w-[176px] flex-col items-center justify-between rounded-[22px] p-3", styleValide(r.horloge.style) === s.id ? "bg-white/25 ring-4 ring-white" : "creux")}
          >
            <span className="flex h-[96px] w-full items-center justify-center overflow-hidden text-center">
              <Cadran date={maintenant} style={s.id} taille={STYLES_RONDS.includes(s.id) ? 92 : s.id === "flip" ? 36 : 54} />
            </span>
            <span className="text-[17px] font-medium">{s.nom}</span>
          </button>
        ))}
      </div>
      <Ligne titre="À côté de la salutation" texte="Ce qu'affiche le bas du widget horloge">
        <Segments
          options={INFOS_HORLOGE.map((i) => ({ valeur: i.id, libelle: i.nom }))}
          valeur={r.horloge.infos}
          onChange={(infos) => maj({ horloge: { ...r.horloge, infos } })}
          taille="compact"
        />
      </Ligne>
    </div>
  );
}

function ReglagesVeille() {
  const v = veilleReglages.use();
  const sync = etatSync.use();
  const album = photosAlbum.use();
  const [lien, setLien] = useState(v.albumIcloud);
  const majV = (p: Partial<typeof v>) => veilleReglages.set((x) => ({ ...x, ...p }));
  const tous = STYLES_ALTERNES.every((x) => v.styles.includes(x));
  const etat = sync?.erreur
    ? `Erreur : ${sync.erreur}`
    : sync && !sync.termine
      ? `Synchronisation… ${sync.fait ?? 0}${sync.total ? ` / ${sync.total}` : ""} photos`
      : album.length
        ? `${album.length} photos sur le Portal${v.derniereSync ? ` · mis à jour ${new Date(v.derniereSync).toLocaleString("fr-FR", { weekday: "long", hour: "2-digit", minute: "2-digit" })}` : ""}`
        : "Aucune photo pour l'instant";
  return (
    <>
      <div className="flex flex-col gap-3 border-b border-white/10 py-4">
        <span className="text-[21px] font-semibold">Styles</span>
        <span className="texte-2 text-[18px]">« Tout alterner », ou seulement ceux que tu coches (un seul : uniquement celui-là).</span>
        <div className="flex flex-wrap gap-2">
          <button
            aria-pressed={tous}
            onClick={() => majV({ mode: "alterner", styles: [...STYLES_ALTERNES] })}
            className={cx("appui min-h-[56px] rounded-full px-5 text-[18px] font-semibold", tous ? "bg-white text-encre" : "creux")}
            data-testid="mode-veille-alterner"
          >
            Tout alterner
          </button>
          {MODES_VEILLE.filter((m) => STYLES_ALTERNES.includes(m.id)).map((m) => {
            const actif = !tous && v.styles.includes(m.id);
            return (
              <button
                key={m.id}
                aria-pressed={actif}
                onClick={() => {
                  // Depuis « Tout alterner », un toucher ne garde que ce style ; ensuite on ajoute ou retire.
                  const base = tous ? [] : v.styles;
                  const styles = base.includes(m.id) ? base.filter((x) => x !== m.id) : [...base, m.id];
                  majV({ mode: "alterner", styles: styles.length ? styles : [...STYLES_ALTERNES] });
                }}
                className={cx("appui min-h-[56px] rounded-full px-5 text-[18px] font-semibold", actif ? "bg-white text-encre" : "creux")}
                data-testid={`mode-veille-${m.id}`}
              >
                {m.nom}
              </button>
            );
          })}
        </div>
        <span className="texte-2 text-[18px]">
          {tous ? "Tous les styles avec photos, l'un après l'autre." : `${v.styles.length} style${v.styles.length > 1 ? "s" : ""} choisi${v.styles.length > 1 ? "s" : ""}.`} « Sans photo » : la tuile Photos du centre de contrôle.
        </span>
        <div className="flex gap-3">
          <Bouton onClick={() => lancerVeille()} testId="lancer-veille">
            Lancer maintenant
          </Bouton>
        </div>
      </div>
      <Ligne titre="Se lance après" texte="Sans toucher l'écran, sur Portal OS">
        <Segments
          taille="compact"
          options={[
            { valeur: "0", libelle: "Jamais" },
            { valeur: "2", libelle: "2 min" },
            { valeur: "5", libelle: "5 min" },
            { valeur: "10", libelle: "10 min" },
            { valeur: "30", libelle: "30 min" },
          ]}
          valeur={String(v.delai)}
          onChange={(x) => majV({ delai: Number(x) })}
        />
      </Ligne>
      <Ligne titre="Durée de chaque style" texte="Avec « Tout alterner »">
        <Segments
          taille="compact"
          options={[
            { valeur: "15", libelle: "15 s" },
            { valeur: "30", libelle: "30 s" },
            { valeur: "60", libelle: "1 min" },
            { valeur: "180", libelle: "3 min" },
          ]}
          valeur={String(v.dureeStyle)}
          onChange={(x) => majV({ dureeStyle: Number(x) })}
        />
      </Ligne>
      <Ligne titre="Durée de chaque photo">
        <Segments
          taille="compact"
          options={[
            { valeur: "10", libelle: "10 s" },
            { valeur: "20", libelle: "20 s" },
            { valeur: "40", libelle: "40 s" },
          ]}
          valeur={String(v.duree)}
          onChange={(x) => majV({ duree: Number(x) })}
        />
      </Ligne>
      <Ligne titre="Nuit de 23 h à 6 h" texte="Fond noir, heure, météo et planning du jour">
        <Interrupteur label="Nuit automatique" actif={v.nuitAuto} onChange={(x) => majV({ nuitAuto: x })} />
      </Ligne>
      <Ligne titre="Musique quand ça joue" texte="Pour les styles autres que Galerie et Tout alterner">
        <Interrupteur label="Musique automatique" actif={v.musiqueAuto} onChange={(x) => majV({ musiqueAuto: x })} />
      </Ligne>
      <Ligne titre="Luminosité selon l'heure" texte="Pleine en journée, plus douce le soir, très basse la nuit">
        <Interrupteur label="Luminosité selon l'heure" actif={v.luminositeAuto} onChange={(x) => majV({ luminositeAuto: x })} />
      </Ligne>
      <Ligne titre="Post-it sur la veille" texte="Tes post-it Planning Plus sur la Galerie, la Grande horloge, le Magazine, le Tableau de bord et la Nuit">
        <Interrupteur label="Post-it sur la veille" actif={v.postIts} onChange={(x) => majV({ postIts: x })} />
      </Ligne>
      <Ligne titre="Photos masquées (invités)" texte="Aussi dans le centre de contrôle">
        <Interrupteur label="Photos masquées" actif={v.photosMasquees} onChange={(x) => majV({ photosMasquees: x })} />
      </Ligne>
      <div className="flex flex-col gap-2 py-4">
        <span className="text-[21px] font-semibold">Album partagé iCloud</span>
        <span className="texte-2 text-[18px] leading-[24px]">Lien public de l'album (Photos sur iPhone, album, Site web public). Le Portal télécharge les photos, les convertit et retire les données GPS.</span>
        <div className="flex gap-3">
          <input className="champ" type="password" value={lien} placeholder="https://photos.icloud.com/shared/album/…" onChange={(e) => setLien(e.target.value)} spellCheck={false} />
          <Bouton
            variante={lien !== v.albumIcloud ? "plein" : "creux"}
            onClick={() => {
              majV({ albumIcloud: lien.trim(), derniereSync: 0 });
              setTimeout(synchroniserAlbum, 0);
            }}
            testId="synchroniser-album"
          >
            Synchroniser
          </Bouton>
        </div>
        <span className="texte-3 text-[17px]">{etat}</span>
      </div>
    </>
  );
}

function ChoixOnglets() {
  const r = reglages.use();
  return (
    <div className="flex flex-col gap-3 border-b border-white/10 py-4">
      <span className="text-[21px] font-semibold">Barre du bas</span>
      <span className="texte-2 text-[18px]">Les écrans à garder sous la main. Accueil est toujours là ; Now Playing s'ouvre depuis le mini-lecteur.</span>
      <div className="flex flex-wrap gap-2">
        {ONGLETS_POSSIBLES.filter((o) => o.ecran !== "accueil").map((o) => {
          const actif = r.onglets.includes(o.ecran);
          return (
            <button
              key={o.ecran}
              aria-pressed={actif}
              data-testid={`onglet-${o.ecran}`}
              onClick={() => maj({ onglets: actif ? r.onglets.filter((e) => e !== o.ecran) : [...r.onglets, o.ecran] })}
              className={cx("appui min-h-[56px] rounded-full px-6 text-[19px] font-semibold", actif ? "bg-white text-encre" : "creux")}
            >
              {o.libelle}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Accueil() {
  const r = reglages.use();
  return (
    <>
      <ChoixOnglets />
      <ChoixHorloge />
      <Ligne titre="Disposition des widgets" texte="Ajoute, retire, déplace et redimensionne les widgets">
        <Bouton
          onClick={() => {
            aller("accueil");
            setTimeout(() => import("../lib/etat").then((m) => m.navigation.set((n) => ({ ...n, modifier: true }))), 0);
          }}
        >
          Modifier l'accueil
        </Bouton>
      </Ligne>
      <Ligne titre="Disposition d'origine" texte="Horloge, prochain DS, météo, agenda et assistant">
        <Bouton
          onClick={() => {
            disposition.set(LAYOUT_PAR_DEFAUT);
            pagesAccueil.set(null);
          }}
        >
          Rétablir
        </Bouton>
      </Ligne>
      <Ligne titre="Routines" texte="JT espagnol, podcast, Daily Brief, mode nuit, prise connectée">
        <Bouton onClick={() => aller("routines")}>Ouvrir</Bouton>
      </Ligne>
      <Ligne titre="Ville de la météo" texte={`${r.ville.nom} (${r.ville.lat.toFixed(2)}, ${r.ville.lon.toFixed(2)})`} />
      <Ligne titre="Décalage des paroles" texte="Réglable aussi depuis l'écran Now Playing">
        <span className="text-[21px] font-semibold tabular-nums">{(r.decalageParoles / 1000).toFixed(2).replace(".", ",")} s</span>
      </Ligne>
    </>
  );
}

function Sources() {
  return (
    <>
      <ChampSource
        titre="Google Agenda (adresse iCal secrète)"
        texte="Dans Google Agenda sur ordinateur : Paramètres, ton agenda, « Adresse secrète au format iCal ». Plusieurs agendas : sépare les adresses par un espace."
        cle="icalUrl"
        placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
        secret
      />
      <ChampSource titre="Daily Brief" texte="Adresse du site Daily Brief. Laisse vide pour ton site habituel." cle="briefUrl" placeholder="https://daily-brief-naim1.vercel.app" />
      <ChampSource titre="AnkiConnect" texte="Anki ouvert sur le PC, avec le module AnkiConnect, sur le même Wi-Fi." cle="ankiConnect" placeholder="http://192.168.1.20:8765" />
      <ChampSource titre="Planning Plus" texte="Adresse de ton Planning Plus : DS, khôlles et devoirs (synchronisés avec Google Tasks)." cle="planningPlus" placeholder="https://planning-plus….vercel.app" />
      <ChampSource titre="Jeton Planning Plus" texte="Planning Plus, Réglages, Tokens API (« pp_… »). Reste sur le Portal." cle="planningPlusJeton" placeholder="pp_…" secret />
      <ChampSource titre="Prise connectée : allumer" texte="Adresse appelée en POST (webhook Home Assistant, Shelly…)." cle="priseUrlOn" placeholder="http://…/on" />
      <ChampSource titre="Prise connectée : éteindre" texte="Adresse appelée en POST." cle="priseUrlOff" placeholder="http://…/off" />
      <Ligne titre="Google Tasks" texte="Connexion OAuth à faire en phase 3 (voir docs/sources.md)." />
    </>
  );
}

function Assistant() {
  const r = reglages.use();
  const ias: IA[] = ["claude", "gemini", "muse"];
  const va = r.assistant;
  const etatReveil = reveil.use();
  const raccourcis = raccourcisMusique.use();
  const [choixPour, setChoixPour] = useState<number | null>(null);
  const majRaccourci = (i: number, p: Partial<RaccourciMusique>) => raccourcisMusique.set((l) => l.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const majVa = (p: Partial<R["assistant"]>) => maj({ assistant: { ...va, ...p } });
  return (
    <>
      <p className="pb-2 pt-1 text-[22px] font-semibold">Assistant vocal</p>
      <p className="texte-2 pb-2 text-[18px] leading-[26px]">
        Conversation en temps réel avec Gemini Live : il répond à voix haute, agit sur le Portal (apps, musique, volume, minuteurs, journaux espagnols) et
        affiche des cartes. Il s'ouvre avec le bouton de la barre du haut ou le micro du widget Assistant.
      </p>
      <Ligne titre="Nom" texte="Le nom auquel il répond, et plus tard le mot de réveil">
        <input className="champ max-w-[260px]" value={va.nom} onChange={(e) => majVa({ nom: e.target.value })} spellCheck={false} />
      </Ligne>
      <Ligne titre="Mot de réveil" texte={libelleReveil(etatReveil)}>
        <Interrupteur
          label="Mot de réveil"
          actif={va.motReveil}
          onChange={(motReveil) => {
            majVa({ motReveil });
            setTimeout(appliquerMotReveil, 0);
          }}
        />
      </Ligne>
      <Ligne titre="Voix">
        <Segments
          options={["Aoede", "Kore", "Leda", "Puck", "Charon", "Orus"].map((v) => ({ valeur: v, libelle: v }))}
          valeur={va.voix}
          onChange={(voix) => majVa({ voix })}
          taille="compact"
        />
      </Ligne>
      <Ligne titre="Modèle" texte="gemini-4-live par défaut ; 3.1 Flash Live répond un peu plus vite">
        <Segments
          options={[
            { valeur: "gemini-4-live", libelle: "Gemini 4 Live" },
            { valeur: "gemini-3.8-live", libelle: "3.8 Live" },
            { valeur: "gemini-3.1-flash-live-preview", libelle: "3.1 Flash" },
          ]}
          valeur={va.modele}
          onChange={(modele) => majVa({ modele })}
          taille="compact"
        />
      </Ligne>
      <Ligne titre="Micro coupé pendant qu'il parle" texte="À activer s'il se coupe lui-même en s'entendant (écho)">
        <Interrupteur label="Micro coupé pendant qu'il parle" actif={va.semiDuplex} onChange={(semiDuplex) => majVa({ semiDuplex })} />
      </Ligne>
      <ChampSource titre="Clé Gemini gratuite" texte="Google AI Studio, projet sans facturation. Utilisée en premier. Reste sur le Portal." cle="geminiCleGratuite" placeholder="AQ.…" secret />
      <ChampSource titre="Clé Gemini payante (secours)" texte="Utilisée seulement si la gratuite est épuisée ou refusée." cle="geminiCle" placeholder="AQ.…" secret />
      <p className="pb-2 pt-6 text-[22px] font-semibold">Mes playlists</p>
      <p className="texte-2 pb-2 text-[18px] leading-[26px]">
        Lancées en aléatoire depuis la bibliothèque Apple Music (widget Playlists, ou à la voix). Le nom de la playlist doit être celui d'Apple Music ; les
        phrases, séparées par des virgules, sont ce que tu dis à l'assistant.
      </p>
      {raccourcis.map((m, i) => (
        <div key={m.id} className="flex gap-3 border-b border-white/10 py-3">
          <input className="champ max-w-[220px]" value={m.playlist} placeholder="Playlist Apple Music" onChange={(e) => majRaccourci(i, { playlist: e.target.value, nom: e.target.value })} spellCheck={false} />
          <input className="champ" value={m.phrases.join(", ")} placeholder="Phrases : mets ma musique, …" onChange={(e) => majRaccourci(i, { phrases: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} />
          <input className="champ max-w-[300px]" value={m.lien ?? ""} placeholder="Lien de partage (music.apple.com/…)" onChange={(e) => majRaccourci(i, { lien: e.target.value.trim() || undefined })} spellCheck={false} />
          <Bouton variante={choixPour === i ? "plein" : "creux"} onClick={() => setChoixPour(choixPour === i ? null : i)}>
            Choisir
          </Bouton>
        </div>
      ))}
      {choixPour !== null && (
        <ExplorateurMusique
          titre={`Choisis la playlist pour « ${raccourcis[choixPour].nom} »`}
          onChoisir={(e) => {
            retenirPlaylist(e.titre, e.id);
            majRaccourci(choixPour, { playlist: e.titre, nom: e.titre });
            setChoixPour(null);
          }}
        />
      )}
      <p className="pb-2 pt-6 text-[22px] font-semibold">Ouvrir une autre IA</p>
      <Ligne titre="IA par défaut">
        <Segments options={ias.map((i) => ({ valeur: i, libelle: r.ia[i].nom }))} valeur={r.iaParDefaut} onChange={(iaParDefaut) => maj({ iaParDefaut })} />
      </Ligne>
      <Ligne titre="Joindre la mémoire" texte="Ajoute « Ce dont je me souviens » au début de chaque demande">
        <Interrupteur label="Joindre la mémoire" actif={r.joindreMemoire} onChange={(joindreMemoire) => maj({ joindreMemoire })} />
      </Ligne>
      {ias.map((i) => (
        <div key={i} className="flex flex-col gap-2 border-b border-white/10 py-4">
          <span className="text-[21px] font-semibold">{r.ia[i].nom}</span>
          <div className="flex gap-3">
            <input className="champ" placeholder="Paquet de l'app Android" value={r.ia[i].paquet} onChange={(e) => maj({ ia: { ...r.ia, [i]: { ...r.ia[i], paquet: e.target.value } } })} spellCheck={false} />
            <input className="champ" placeholder="Adresse web (la demande est ajoutée à la fin)" value={r.ia[i].url} onChange={(e) => maj({ ia: { ...r.ia, [i]: { ...r.ia[i], url: e.target.value } } })} spellCheck={false} />
          </div>
        </div>
      ))}
      <p className="texte-2 py-4 text-[18px] leading-[26px]">
        La demande tapée dans le widget s'ouvre dans l'app ou le site de l'IA choisie, préremplie : tu l'envoies toi-même.
      </p>
    </>
  );
}

function libelleReveil(e: EtatReveil): string {
  switch (e.etat) {
    case "telechargement":
      return `Dis « hey Gemini » ou « hey Muse ». Téléchargement du modèle français : ${e.progression ?? 0} %`;
    case "ecoute":
    case "detecte":
      return "Dis « hey Gemini » ou « hey Muse ». À l'écoute, sur le Portal seulement : rien ne part sur Internet";
    case "erreur":
      return `Dis « hey Gemini » ou « hey Muse ». Indisponible : ${e.message ?? "erreur"}`;
    default:
      return "Dis « hey Gemini » ou « hey Muse », sans toucher l'écran";
  }
}

/** Parcourt la bibliothèque Apple Music (dossiers, playlists) pour choisir une playlist. */
function ExplorateurMusique({ titre, onChoisir }: { titre: string; onChoisir: (e: ElementBibliotheque) => void }) {
  const [chemin, setChemin] = useState<{ id: string; titre: string }[]>([{ id: "", titre: "Apple Music" }]);
  const [elements, setElements] = useState<ElementBibliotheque[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const courant = chemin[chemin.length - 1];
  useEffect(() => {
    setElements(null);
    setErreur(null);
    parcourir(courant.id)
      .then(setElements)
      .catch((e) => setErreur(e instanceof Error ? e.message : String(e)));
  }, [courant.id]);
  return (
    <div className="creux my-3 flex flex-col gap-2 rounded-[22px] p-4" data-testid="explorateur-musique">
      <span className="text-[20px] font-semibold">{titre}</span>
      <div className="flex flex-wrap items-center gap-2">
        {chemin.map((c, i) => (
          <button key={c.id + i} className="appui min-h-[48px] rounded-full px-4 text-[17px] font-semibold texte-2" onClick={() => setChemin(chemin.slice(0, i + 1))}>
            {c.titre} {i < chemin.length - 1 ? "›" : ""}
          </button>
        ))}
      </div>
      {erreur && <p className="text-[18px] text-[#FCA5A5]">{erreur}</p>}
      {!elements && !erreur && <p className="texte-2 text-[18px]">Chargement…</p>}
      {elements?.length === 0 && <p className="texte-2 text-[18px]">Dossier vide.</p>}
      <div className="flex max-h-[420px] flex-col gap-1 overflow-y-auto">
        {elements?.map((e) => (
          <div key={e.id} className="flex min-h-[56px] items-center gap-3 border-b border-white/10">
            <button
              disabled={!e.parcourable}
              className="appui flex min-h-[56px] min-w-0 grow flex-col justify-center text-left"
              onClick={() => setChemin([...chemin, { id: e.id, titre: e.titre }])}
            >
              <span className="truncate text-[19px] font-semibold">{e.titre || "(sans titre)"}</span>
              {e.sousTitre && <span className="texte-2 truncate text-[17px]">{e.sousTitre}</span>}
            </button>
            {e.parcourable && <span className="texte-2 text-[17px]">Ouvrir ›</span>}
            {e.jouable && (
              <Bouton variante="plein" onClick={() => onChoisir(e)}>
                Choisir
              </Bouton>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function Memoire() {
  const liste = souvenirs.use();
  const [nouveau, setNouveau] = useState("");
  return (
    <>
      <p className="texte-2 pb-4 text-[19px] leading-[26px]">Ces notes restent sur le Portal. Elles sont jointes à tes demandes si l'option est active.</p>
      <form
        className="flex gap-3 pb-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!nouveau.trim()) return;
          souvenirs.set((l) => [...l, { id: uid(), texte: nouveau.trim() }]);
          setNouveau("");
        }}
      >
        <input className="champ" placeholder="Ajouter un souvenir" value={nouveau} onChange={(e) => setNouveau(e.target.value)} />
        <BoutonRond label="Ajouter" plein>
          <Plus size={26} />
        </BoutonRond>
      </form>
      {liste.map((s) => (
        <div key={s.id} className="flex items-center gap-3 border-b border-white/10 py-2">
          <input className="champ !border-transparent !bg-transparent" value={s.texte} onChange={(e) => souvenirs.set((l) => l.map((x) => (x.id === s.id ? { ...x, texte: e.target.value } : x)))} />
          <BoutonRond label="Oublier" onClick={() => souvenirs.set((l) => l.filter((x) => x.id !== s.id))}>
            <Trash2 size={22} strokeWidth={1.75} />
          </BoutonRond>
        </div>
      ))}
    </>
  );
}

function Ecran() {
  const r = reglages.use();
  return (
    <>
      <Ligne titre="Luminosité" texte={r.luminosite < 0 ? "Automatique (réglage d'Android)" : `${Math.round(r.luminosite * 100)} %`}>
        <input
          type="range"
          min={-0.05}
          max={1}
          step={0.05}
          value={r.luminosite}
          className="w-[320px] accent-white"
          onChange={(e) => {
            const v = Number(e.target.value) < 0 ? -1 : Number(e.target.value);
            maj({ luminosite: v });
            bridge.setBrightness(v);
          }}
          aria-label="Luminosité"
        />
      </Ligne>
      <Ligne titre="Luminosité en mode nuit" texte={`${Math.round(r.nuit.luminosite * 100)} %`}>
        <input type="range" min={0} max={0.3} step={0.01} value={r.nuit.luminosite} className="w-[320px] accent-white" onChange={(e) => maj({ nuit: { ...r.nuit, luminosite: Number(e.target.value) } })} aria-label="Luminosité de nuit" />
      </Ligne>
      <Ligne titre="Mode nuit maintenant" texte="Fond noir, horloge seule. Touche l'écran pour en sortir.">
        <Bouton onClick={() => activerNuit(true)} testId="activer-nuit">
          Activer
        </Bouton>
      </Ligne>
      <Ligne titre="Orientation">
        <Segments
          options={[
            { valeur: "auto", libelle: "Auto" },
            { valeur: "paysage", libelle: "Paysage" },
            { valeur: "portrait", libelle: "Portrait" },
            { valeur: "verrouille", libelle: "Verrouillée" },
          ]}
          valeur={r.orientation}
          onChange={(orientation) => {
            maj({ orientation });
            bridge.setOrientation(orientation);
          }}
        />
      </Ligne>
      <Ligne titre="En portrait" texte="Toute l'interface, la lecture du Brief ou un cadre photo">
        <Segments
          options={[
            { valeur: "interface", libelle: "Interface" },
            { valeur: "lecture", libelle: "Lecture" },
            { valeur: "cadre", libelle: "Cadre photo" },
          ]}
          valeur={r.portrait}
          onChange={(portrait) => maj({ portrait })}
        />
      </Ligne>
    </>
  );
}

function useEme() {
  const [etat, setEtat] = useState("test en cours…");
  useEffect(() => {
    if (!navigator.requestMediaKeySystemAccess) return setEtat("EME indisponible");
    navigator
      .requestMediaKeySystemAccess("com.widevine.alpha", [
        { initDataTypes: ["cenc"], videoCapabilities: [{ contentType: 'video/mp4; codecs="avc1.42E01E"' }], audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"' }] },
      ])
      .then(() => setEtat("disponible"))
      .catch((e) => setEtat(`refusé (${e.name})`));
  }, []);
  return etat;
}

/** Sauvegarde de tous les réglages dans un fichier, et restauration. */
function Sauvegarde() {
  const [message, setMessage] = useState("");
  const exporter = () => {
    const contenu = JSON.stringify({ app: "Portal OS", version: 1, date: new Date().toISOString(), reglages: JSON.parse(bridge.exporterReglages()) }, null, 2);
    const jour = new Date().toISOString().slice(0, 10);
    setMessage(bridge.enregistrerTelechargement(`portal-os-sauvegarde-${jour}.json`, contenu) ? `Enregistré dans Téléchargements : portal-os-sauvegarde-${jour}.json` : "Échec de l'enregistrement.");
  };
  const importer = async (f: File | undefined) => {
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j.app !== "Portal OS" || typeof j.reglages !== "object") throw new Error();
      if (!bridge.importerReglages(JSON.stringify(j.reglages))) throw new Error();
      setMessage("Réglages restaurés. Redémarrage de l'interface…");
      setTimeout(() => location.reload(), 1200);
    } catch {
      setMessage("Ce fichier n'est pas une sauvegarde de Portal OS.");
    }
  };
  return (
    <>
      <Ligne titre="Sauvegarde" texte="Thème, fonds, disposition, horloge, veille, routines, sources, paroles… dans un fichier du dossier Téléchargements">
        <Bouton onClick={exporter} testId="exporter-reglages">
          Exporter
        </Bouton>
        <label className="capsule appui relative flex min-h-[56px] cursor-pointer items-center px-6 text-[18px] font-semibold">
          Restaurer
          <input
            type="file"
            accept="application/json,.json"
            aria-label="Restaurer une sauvegarde"
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(e) => {
              void importer(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </Ligne>
      {message && <p className="texte-2 py-2 text-[18px]">{message}</p>}
    </>
  );
}

/** Télécommande sur iPhone : association par QR code, téléphones connus. */
function ReglagesTelecommande() {
  const [infos, setInfos] = useState(() => bridge.telecommandeInfos());
  const [code, setCode] = useState("");
  const [oubli, setOubli] = useState<string | null>(null);
  useEffect(() => {
    const relire = () => {
      const i = bridge.telecommandeInfos();
      setInfos(i);
      // Code utilisé, expiré ou épuisé : on le retire de l'écran.
      if (!i?.codeValide) setCode("");
    };
    const off = on("telecommande-infos", relire);
    // L'adresse change si le Portal change de Wi-Fi.
    const t = setInterval(relire, 5000);
    return () => {
      off();
      clearInterval(t);
      // Hors de cette page, plus personne ne peut s'associer.
      bridge.telecommandeAssocier(false);
    };
  }, []);
  if (!infos) return <p className="texte-2 py-4 text-[20px]">La télécommande demande la dernière version de Portal OS.</p>;
  // La clé de la caméra n'existe que dans ce QR code : de l'écran à l'appareil photo, sans passer par le réseau.
  const cle = code ? bridge.telecommandeCle() : "";
  const lien = infos.adresse && code ? `${infos.adresse}/#code=${code}${cle ? `&cle=${cle}` : ""}` : "";
  return (
    <>
      <Ligne titre="Télécommande" texte="Pilote Portal OS depuis ton iPhone, dans Safari, sur le même Wi-Fi. Rien à installer.">
        <Interrupteur
          label="Télécommande"
          actif={infos.active}
          onChange={(v) => {
            bridge.telecommandeActiver(v);
            setInfos({ ...infos, active: v });
          }}
        />
      </Ligne>
      {infos.erreur && <p className="py-3 text-[20px]">{infos.erreur}. Redémarre le Portal, puis réessaie.</p>}
      {infos.active && !infos.adresse && <p className="py-3 text-[20px]">Le Portal n'est pas connecté au Wi-Fi.</p>}
      {infos.active && infos.adresse && (
        <div className="flex items-center gap-8 border-b border-white/10 py-5">
          {lien ? (
            <>
              <CodeQr texte={lien} />
              <div className="flex min-w-0 flex-col gap-3">
                <span className="text-[21px] font-semibold leading-[28px]">Vise ce code avec l'appareil photo de l'iPhone</span>
                <span className="texte-2 text-[18px] leading-[24px]">
                  Ou ouvre {infos.adresse} et tape le code :
                </span>
                <span className="text-[44px] font-semibold leading-[52px] tracking-[0.12em]" data-testid="code-telecommande">
                  {code.slice(0, 3)} {code.slice(3)}
                </span>
                <span className="texte-3 text-[17px]">Valable 5 minutes, pour un seul téléphone.</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex min-w-0 grow flex-col">
                <span className="text-[21px] font-semibold leading-[28px]">Associer un téléphone</span>
                <span className="texte-2 text-[18px] leading-[24px]">Affiche un QR code à viser avec l'iPhone</span>
              </div>
              <Bouton
                variante="plein"
                testId="associer"
                onClick={() => {
                  const c = bridge.telecommandeAssocier(true);
                  setInfos(bridge.telecommandeInfos());
                  setCode(c);
                }}
              >
                Associer
              </Bouton>
            </>
          )}
        </div>
      )}
      <Ligne
        titre="Pointeur et texte"
        texte={infos.pointeur ? "Actifs : l'iPhone peut toucher, faire défiler et écrire dans toutes les apps" : "Inactifs : le service d'accessibilité de Portal OS doit être activé. Le reste de la télécommande fonctionne."}
      />
      {infos.appareils.map((a) => (
        <Ligne key={a.id} titre={a.nom} texte={a.connecte ? "Connecté" : `Associé le ${new Date(a.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`}>
          <Bouton
            onClick={() => {
              if (oubli !== a.id) return setOubli(a.id);
              bridge.telecommandeOublier(a.id);
              setOubli(null);
            }}
          >
            {oubli === a.id ? "Confirmer" : "Oublier"}
          </Bouton>
        </Ligne>
      ))}
    </>
  );
}

function CodeQr({ texte }: { texte: string }) {
  const chemin = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(texte);
    qr.make();
    const n = qr.getModuleCount();
    let d = "";
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qr.isDark(y, x)) d += `M${x + 2} ${y + 2}h1v1h-1z`;
    return { d, n: n + 4 };
  }, [texte]);
  return (
    <svg viewBox={`0 0 ${chemin.n} ${chemin.n}`} width="260" height="260" shapeRendering="crispEdges" className="flex-none rounded-[20px] bg-white" role="img" aria-label="QR code de la télécommande">
      <path d={chemin.d} fill="#1B2230" />
    </svg>
  );
}

/** Aller-retour avec l'interface Portal de Meta. */
function InterfacePortal() {
  const accueils = bridge.autresAccueils();
  const [bulle, setBulle] = useState(() => bridge.bulleAutorisee());
  useEffect(() => {
    // Revient du réglage Android : on relit l'autorisation.
    const f = () => document.visibilityState === "visible" && setBulle(bridge.bulleAutorisee());
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);
  return (
    <>
      <Ligne
        titre="Interface Portal d'origine"
        texte={accueils.length ? `${accueils.map((a) => a.nom).join(", ")} · aussi depuis le bouton Portal en haut de l'écran` : "Introuvable sur cet appareil"}
      >
        <Bouton disabled={!accueils.length} onClick={() => bridge.ouvrirInterfacePortal()} testId="ouvrir-portal">
          Ouvrir
        </Bouton>
      </Ligne>
      <Ligne
        titre="Bulle de retour"
        texte={bulle ? "Autorisée : une bulle ramène à Portal OS depuis l'interface Portal" : "À autoriser : afficher par-dessus les autres apps"}
      >
        {!bulle && <Bouton onClick={() => bridge.ouvrirReglageBulle()}>Autoriser</Bouton>}
      </Ligne>
    </>
  );
}

function Appareil() {
  const i = bridge.deviceInfo();
  const eme = useEme();
  const lignes: [string, string][] = [
    ["Appareil", `${i.fabricant} ${i.modele}`],
    ["Android", `${i.android} (API ${i.sdk})`],
    ["Écran", `${i.ecran?.largeurPx} × ${i.ecran?.hauteurPx} · ${i.ecran?.densiteDpi} dpi`],
    ["WebView", `${i.webview?.paquet ?? "?"} ${i.webview?.version ?? ""} · ${navigator.userAgent.match(/Chrome\/[\d]+/)?.[0] ?? ""}`],
    ["Services Google", i.servicesGoogle?.gms ? `présents (${i.servicesGoogle.gms})` : "absents"],
    ["Widevine", i.widevine?.supporte ? i.widevine.securityLevel ?? "oui" : "non"],
    ["Widevine dans la WebView (EME)", eme],
    ["App d'accueil", i.estLauncherParDefaut ? "Portal OS" : i.launcherParDefaut ?? "aucune par défaut"],
    ["Métadonnées de lecture", i.accesNotifications ? "autorisées" : "à autoriser"],
  ];
  return (
    <>
      {!estSurAppareil && <p className="texte-2 pb-3 text-[18px]">Aperçu dans un navigateur : valeurs simulées.</p>}
      <InterfacePortal />
      <Sauvegarde />
      {lignes.map(([t, v]) => (
        <Ligne key={t} titre={t} texte={v} />
      ))}
      <div className="flex flex-wrap gap-3 pt-4">
        <Bouton onClick={() => bridge.openHomeSettings()}>Choisir l'app d'accueil</Bouton>
        <Bouton onClick={() => bridge.openNotificationAccess()}>Accès aux notifications</Bouton>
        <Bouton onClick={() => bridge.openSystemSettings()}>Paramètres Android</Bouton>
      </div>
    </>
  );
}

export function Reglages() {
  const [section, setSection] = useState<Section>("apparence");
  const contenu = { apparence: <Apparence />, veille: <ReglagesVeille />, accueil: <Accueil />, telecommande: <ReglagesTelecommande />, camera: <ReglagesCamera />, sources: <Sources />, assistant: <Assistant />, memoire: <Memoire />, ecran: <Ecran />, appareil: <Appareil /> }[section];
  return (
    <div className="flex h-full flex-col gap-5">
      <EnTete titre="Réglages" />
      <div className="flex min-h-0 grow gap-5 portrait:flex-col">
        <Panneau className="defile flex w-[340px] flex-none flex-col gap-1 p-3 portrait:w-full portrait:flex-row portrait:flex-wrap">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSection(s.id)}
              data-testid={`section-${s.id}`}
              className={cx("appui min-h-[56px] flex-none rounded-[20px] px-5 text-left text-[20px] font-semibold portrait:min-h-[56px] portrait:px-4 portrait:text-[18px]", section === s.id ? "bg-white text-encre" : "")}
            >
              {s.nom}
            </button>
          ))}
        </Panneau>
        <Panneau className="defile min-w-0 grow px-8 py-4">{contenu}</Panneau>
      </div>
    </div>
  );
}
