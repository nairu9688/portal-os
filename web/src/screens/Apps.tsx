import { useRef, useState } from "react";
import { Search, Star } from "lucide-react";
import { bridge, type AppInfo } from "../lib/bridge";
import { reglages } from "../lib/etat";
import { icone, useApps } from "../lib/apps";
import { cx, EnTete, Panneau } from "../ui/base";

function IconeApp({ app, taille = 80 }: { app: AppInfo; taille?: number }) {
  const src = icone(app.package);
  if (src) return <img src={src} alt="" style={{ width: taille, height: taille }} className="rounded-[22px]" />;
  // Pas d'icône (navigateur) : pastille avec l'initiale.
  const teinte = [...app.package].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <span
      style={{ width: taille, height: taille, background: `hsl(${teinte} 45% 42%)` }}
      className="flex items-center justify-center rounded-[22px] text-[34px] font-semibold text-white"
    >
      {app.label.charAt(0)}
    </span>
  );
}

function TuileApp({ app, favori, onFavori }: { app: AppInfo; favori: boolean; onFavori: () => void }) {
  const minuterie = useRef<ReturnType<typeof setTimeout>>();
  const longAppui = useRef(false);
  return (
    <button
      data-testid={`app-${app.package}`}
      className="appui relative flex min-h-[150px] flex-col items-center gap-3 rounded-[28px] px-2 py-4 active:bg-white/10"
      onPointerDown={() => {
        longAppui.current = false;
        minuterie.current = setTimeout(() => {
          longAppui.current = true;
          onFavori();
        }, 550);
      }}
      onPointerUp={() => clearTimeout(minuterie.current)}
      onPointerLeave={() => clearTimeout(minuterie.current)}
      onClick={() => !longAppui.current && bridge.launchApp(app.package)}
    >
      <IconeApp app={app} />
      <span className="line-clamp-2 text-center text-[18px] font-medium leading-[22px]">{app.label}</span>
      {favori && <Star size={22} fill="#FFD25A" stroke="#FFD25A" className="absolute right-4 top-3" />}
    </button>
  );
}

export function Apps() {
  const apps = useApps();
  const { favoris } = reglages.use();
  const [recherche, setRecherche] = useState("");
  const basculer = (pkg: string) =>
    reglages.set((r) => ({ ...r, favoris: r.favoris.includes(pkg) ? r.favoris.filter((f) => f !== pkg) : [...r.favoris, pkg] }));
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const visibles = apps.filter((a) => norm(a.label).includes(norm(recherche)));
  const fav = favoris.map((f) => apps.find((a) => a.package === f)).filter((a): a is AppInfo => !!a);

  return (
    <div className="flex h-full flex-col gap-5">
      <EnTete
        titre="Apps"
        sousTitre="Appui long sur une app pour l'épingler en favori"
        actions={
          <label className="capsule flex h-[56px] w-[380px] items-center gap-3 px-5">
            <Search size={22} className="texte-2" />
            <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher une app" className="min-w-0 grow bg-transparent text-[19px] outline-none placeholder:text-white/60" />
          </label>
        }
      />
      {fav.length > 0 && !recherche && (
        <Panneau className="flex-none px-6 py-1">
          <div className="grid grid-cols-8 gap-2">
            {fav.slice(0, 8).map((a) => (
              <TuileApp key={a.package} app={a} favori onFavori={() => basculer(a.package)} />
            ))}
          </div>
        </Panneau>
      )}
      <Panneau className="defile min-h-0 grow px-6 py-3">
        <div className={cx("grid grid-cols-8 gap-2")}>
          {visibles.map((a) => (
            <TuileApp key={a.package} app={a} favori={favoris.includes(a.package)} onFavori={() => basculer(a.package)} />
          ))}
        </div>
        {!visibles.length && <p className="texte-2 p-8 text-center text-[20px]">Aucune app ne correspond.</p>}
      </Panneau>
    </div>
  );
}
