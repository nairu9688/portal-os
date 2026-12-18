import { useSyncExternalStore } from "react";
import { bridge } from "./bridge";

/**
 * Petit store persistant : la valeur vit en mémoire, et chaque écriture est
 * recopiée dans le stockage natif (SharedPreferences sur le Portal,
 * localStorage dans le navigateur).
 */
export interface Persisted<T> {
  get(): T;
  set(next: T | ((prev: T) => T)): void;
  subscribe(cb: () => void): () => void;
  use(): T;
  reset(): void;
}

export function persisted<T>(key: string, initial: T, migrate?: (stored: any) => T): Persisted<T> {
  let value: T = initial;
  try {
    const raw = bridge.storageGet(key);
    if (raw != null) {
      const parsed = JSON.parse(raw);
      value = migrate ? migrate(parsed) : isPlainObject(initial) && isPlainObject(parsed) ? { ...initial, ...parsed } : parsed;
    }
  } catch {
    value = initial;
  }
  const subs = new Set<() => void>();

  const store: Persisted<T> = {
    get: () => value,
    set(next) {
      value = typeof next === "function" ? (next as (p: T) => T)(value) : next;
      bridge.storageSet(key, JSON.stringify(value));
      subs.forEach((s) => s());
    },
    subscribe(cb) {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    use() {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      return useSyncExternalStore(store.subscribe, store.get);
    },
    reset() {
      store.set(initial);
    },
  };
  return store;
}

/** Store en mémoire seulement (état d'interface). */
export function memoire<T>(initial: T) {
  let value = initial;
  const subs = new Set<() => void>();
  const store = {
    get: () => value,
    set(next: T | ((p: T) => T)) {
      value = typeof next === "function" ? (next as (p: T) => T)(value) : next;
      subs.forEach((s) => s());
    },
    subscribe(cb: () => void) {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
    use(): T {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      return useSyncExternalStore(store.subscribe, store.get);
    },
  };
  return store;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
