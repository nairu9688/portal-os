import { bridge, on, type AppInfo } from "./bridge";
import { memoire } from "./store";
import { resoudre, type AppConnue } from "../data/apps";

const apps = memoire<AppInfo[]>(bridge.listApps());
// Le natif prévient quand une app est installée ou désinstallée.
on("apps", () => apps.set(bridge.listApps()));

export function useApps(): AppInfo[] {
  return apps.use();
}

export function appsInstallees(): AppInfo[] {
  return apps.get();
}

const icones = new Map<string, string>();
export function icone(pkg: string): string {
  if (!icones.has(pkg)) icones.set(pkg, bridge.appIcon(pkg));
  return icones.get(pkg)!;
}

/** Ouvre une app connue ; à défaut, son adresse web. Renvoie false si rien n'a marché. */
export function ouvrir(app: AppConnue): boolean {
  const pkg = resoudre(app, apps.get());
  if (pkg && bridge.launchApp(pkg)) return true;
  if (app.url) return bridge.openUrl(app.url);
  return false;
}
