import { useEffect, useState } from "react";

interface Entree<T> {
  data?: T;
  erreur?: string;
  quand: number;
  enCours?: Promise<void>;
  abonnes: Set<() => void>;
}

const cache = new Map<string, Entree<unknown>>();

/**
 * Charge une donnée asynchrone, la met en cache `ttlMs`, et la partage entre
 * tous les widgets qui demandent la même clé.
 */
export function useRessource<T>(cle: string | null, charger: () => Promise<T>, ttlMs = 10 * 60000) {
  const [, rafraichir] = useState(0);

  useEffect(() => {
    if (!cle) return;
    let e = cache.get(cle) as Entree<T> | undefined;
    if (!e) {
      e = { quand: 0, abonnes: new Set() };
      cache.set(cle, e as Entree<unknown>);
    }
    const notifier = () => rafraichir((n) => n + 1);
    e.abonnes.add(notifier);
    const lancer = () => {
      const entree = e!;
      if (entree.enCours || Date.now() - entree.quand < ttlMs) return;
      entree.enCours = charger()
        .then((d) => {
          entree.data = d;
          entree.erreur = undefined;
        })
        .catch((err) => {
          entree.erreur = err instanceof Error ? err.message : String(err);
        })
        .finally(() => {
          entree.quand = Date.now();
          entree.enCours = undefined;
          entree.abonnes.forEach((a) => a());
        });
    };
    lancer();
    const t = setInterval(lancer, Math.min(ttlMs, 60000));
    return () => {
      clearInterval(t);
      e!.abonnes.delete(notifier);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle, ttlMs]);

  const e = cle ? (cache.get(cle) as Entree<T> | undefined) : undefined;
  return {
    data: e?.data,
    erreur: e?.erreur,
    chargement: !!cle && !e?.data && !e?.erreur,
  };
}

export function invaliderRessource(prefixe: string) {
  for (const [k, e] of cache) if (k.startsWith(prefixe)) {
    e.quand = 0;
    e.abonnes.forEach((a) => a());
  }
}
