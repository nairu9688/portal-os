import { useEffect, useState, type ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { bridge, estSurAppareil } from "../lib/bridge";
import { activerNuit, aller, disposition, LAYOUT_PAR_DEFAUT, reglages, souvenirs, type Reglages as R } from "../lib/etat";
import { invaliderRessource } from "../lib/ressource";
import { uid } from "../lib/store";
import type { IA } from "../lib/types";
import { Bouton, BoutonRond, cx, EnTete, Interrupteur, Panneau, Segments } from "../ui/base";
import { fondPour } from "../ui/Fond";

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

function Apparence() {
  const r = reglages.use();
  const fonds: { id: R["fond"]; nom: string }[] = [
    { id: "auto", nom: "Selon le thème" },
    { id: "verre-graphite", nom: "Graphite" },
    { id: "aube-lac", nom: "Lac à l'aube" },
  ];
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
      <div className="flex flex-col gap-3 border-b border-white/10 py-4">
        <span className="text-[21px] font-semibold">Fond d'écran</span>
        <div className="flex gap-4">
          {fonds.map((f) => (
            <button key={f.id} onClick={() => maj({ fond: f.id })} className="appui flex flex-col gap-2 text-left">
              <span
                className={cx("h-[130px] w-[208px] rounded-[20px] bg-cover bg-center", r.fond === f.id ? "ring-4 ring-white" : "ring-1 ring-white/20")}
                style={{ backgroundImage: `url(${fondPour(f.id, r.theme)})` }}
              />
              <span className="text-[18px] font-medium">{f.nom}</span>
            </button>
          ))}
        </div>
      </div>
      <Ligne titre="Prénom" texte="Pour la salutation de l'horloge">
        <input className="champ !w-[260px]" value={r.prenom} onChange={(e) => maj({ prenom: e.target.value })} />
      </Ligne>
      <Ligne titre="Effets allégés" texte="Coupe les flous si l'interface rame sur le Portal">
        <Interrupteur label="Effets allégés" actif={r.effetsAlleges} onChange={(v) => maj({ effetsAlleges: v })} />
      </Ligne>
    </>
  );
}

function Accueil() {
  const r = reglages.use();
  return (
    <>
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
          ]}
          valeur={r.orientation}
          onChange={(orientation) => {
            maj({ orientation });
            bridge.setOrientation(orientation);
          }}
        />
      </Ligne>
      <Ligne titre="En portrait" texte="Lecture du Brief ou cadre photo">
        <Segments
          options={[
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
      <div className="flex min-h-0 grow gap-5">
        <Panneau className="flex w-[340px] flex-none flex-col gap-1 p-3">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSection(s.id)}
              data-testid={`section-${s.id}`}
              className={cx("appui min-h-[60px] rounded-[20px] px-5 text-left text-[20px] font-semibold", section === s.id ? "bg-white text-encre" : "")}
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
