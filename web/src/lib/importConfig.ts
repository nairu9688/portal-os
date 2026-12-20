import { bridge } from "./bridge";
import { reglages } from "./etat";
import { veilleReglages } from "./veille";

/**
 * Intègre la configuration déposée par le Mac (outil tools/portal-config.sh) :
 * { "sources": {…}, "veille": {…}, … } fusionné dans les réglages existants.
 */
export function appliquerConfigImportee(): boolean {
  const brut = bridge.configImportee();
  if (!brut) return false;
  try {
    const c = JSON.parse(brut) as Record<string, unknown>;
    const { veille, ...reste } = c as { veille?: object } & Record<string, unknown>;
    reglages.set((r) => {
      const fusion: Record<string, unknown> = { ...r };
      for (const [k, v] of Object.entries(reste)) {
        const actuel = (r as unknown as Record<string, unknown>)[k];
        fusion[k] = v && typeof v === "object" && !Array.isArray(v) && actuel && typeof actuel === "object" ? { ...(actuel as object), ...(v as object) } : v;
      }
      return fusion as unknown as typeof r;
    });
    if (veille) veilleReglages.set((v) => ({ ...v, ...veille }));
    return true;
  } catch {
    return false;
  }
}
