import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { ImagePlus, Pipette, Plus, Trash2 } from "lucide-react";
import { bridge, estSurAppareil } from "../lib/bridge";
import { activerNuit, aller, disposition, LAYOUT_PAR_DEFAUT, reglages, souvenirs, type Reglages as R } from "../lib/etat";
import { invaliderRessource } from "../lib/ressource";
import { useMaintenant } from "../lib/horloge";
import { INFOS_HORLOGE, STYLES_HORLOGE, STYLES_RONDS, styleValide } from "../lib/horloges";
import { Cadran } from "../ui/Cadran";
import { ONGLETS_POSSIBLES } from "../ui/Chrome";
import { uid } from "../lib/store";
import type { IA } from "../lib/types";
import { Bouton, BoutonRond, cx, EnTete, Interrupteur, Panneau, Segments } from "../ui/base";
import { COULEURS, DEGRADES, IMAGES, importerPhoto, MAX_PHOTOS, photosFond, styleFond, supprimerPhoto } from "../lib/fonds";

type Section = "apparence" | "accueil" | "sources" | "assistant" | "memoire" | "ecran" | "appareil";

const SECTIONS: { id: Section; nom: string }[] = [
  { id: "apparence", nom: "Thème et fond" },
  { id: "accueil", nom: "Accueil et routines" },
  { id: "sources", nom: "Comptes et sources" },
  { id: "assistant", nom: "Assistant" },
  { id: "memoire", nom: "Ce dont je me souviens" },
  { id: "ecran", nom: "Luminosité et nuit" },
  { id: "appareil", nom: "Appareil" },
];

function maj(p: Partial<R>) {
  reglages.set((r) => ({ ...r, ...p }));
}

function Ligne({ titre, texte, children }: { titre: string; texte?: string; children?: ReactNode }) {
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

function ChampSource({ titre, texte, cle, placeholder }: { titre: string; texte: string; cle: keyof R["sources"]; placeholder: string }) {
  const r = reglages.use();
  const [valeur, setValeur] = useState(r.sources[cle]);
  const modifie = valeur !== r.sources[cle];
  return (
    <div className="flex flex-col gap-2 border-b border-white/10 py-4">
      <span className="text-[21px] font-semibold">{titre}</span>
      <span className="texte-2 text-[18px] leading-[24px]">{texte}</span>
      <div className="flex gap-3">
        <input className="champ" value={valeur} placeholder={placeholder} onChange={(e) => setValeur(e.target.value)} spellCheck={false} />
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
              {r.fond === "photos" && (
                <Ligne titre="Changer de photo toutes les">
                  <Segments
                    options={[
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
            </>
          )}
          {photos.length > 0 && <span className="texte-3 text-[17px]">En portrait, le cadre photo fait défiler ces photos.</span>}
        </>
      )}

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
        <Bouton onClick={() => disposition.set(LAYOUT_PAR_DEFAUT)}>Rétablir</Bouton>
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
        texte="Dans Google Agenda sur ordinateur : Paramètres, ton agenda, « Adresse secrète au format iCal ». Pas besoin de services Google sur le Portal."
        cle="icalUrl"
        placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
      />
      <ChampSource titre="Daily Brief" texte="Adresse d'un fichier JSON au format décrit dans docs/sources.md." cle="briefUrl" placeholder="https://…/brief.json" />
      <ChampSource titre="AnkiConnect" texte="Anki ouvert sur le PC, avec le module AnkiConnect, sur le même Wi-Fi." cle="ankiConnect" placeholder="http://192.168.1.20:8765" />
      <ChampSource titre="Planning Plus" texte="Adresse de l'API ou du serveur MCP, à confirmer." cle="planningPlus" placeholder="https://…" />
      <ChampSource titre="Prise connectée : allumer" texte="Adresse appelée en POST (webhook Home Assistant, Shelly…)." cle="priseUrlOn" placeholder="http://…/on" />
      <ChampSource titre="Prise connectée : éteindre" texte="Adresse appelée en POST." cle="priseUrlOff" placeholder="http://…/off" />
      <Ligne titre="Google Tasks" texte="Connexion OAuth à faire en phase 3 (voir docs/sources.md)." />
    </>
  );
}

function Assistant() {
  const r = reglages.use();
  const ias: IA[] = ["claude", "gemini", "muse"];
  return (
    <>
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
        Mode actuel : la demande est ouverte dans l'app ou le site de l'IA, préremplie, et tu l'envoies toi-même. Aucune API payante. Le mot de réveil
        arrive en phase 6.
      </p>
    </>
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
  const contenu = { apparence: <Apparence />, accueil: <Accueil />, sources: <Sources />, assistant: <Assistant />, memoire: <Memoire />, ecran: <Ecran />, appareil: <Appareil /> }[section];
  return (
    <div className="flex h-full flex-col gap-5">
      <EnTete titre="Réglages" />
      <div className="flex min-h-0 grow gap-5 portrait:flex-col">
        <Panneau className="flex w-[340px] flex-none flex-col gap-1 p-3 portrait:w-full portrait:flex-row portrait:flex-wrap">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSection(s.id)}
              data-testid={`section-${s.id}`}
              className={cx("appui min-h-[60px] rounded-[20px] px-5 text-left text-[20px] font-semibold portrait:min-h-[56px] portrait:px-4 portrait:text-[18px]", section === s.id ? "bg-white text-encre" : "")}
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
