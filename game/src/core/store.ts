import { LORE_CONFIG } from '../config/lore.config';

/** LocalStorage persistence wrapper using the configured storage prefix. */
export const Store = {
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem(LORE_CONFIG.storagePrefix + k);
      return v === null ? d : (JSON.parse(v) as T);
    } catch {
      return d;
    }
  },
  set(k: string, v: unknown): void {
    try {
      localStorage.setItem(LORE_CONFIG.storagePrefix + k, JSON.stringify(v));
    } catch {
      /* private mode */
    }
  },
};
