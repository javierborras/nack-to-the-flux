import { LORE_CONFIG } from '../config/lore.config';
import type { IStoragePort } from './contracts';

/** Creates a prefixed LocalStorage adapter conforming to IStoragePort (DIP). */
export function createLocalStorageAdapter(prefix: string): IStoragePort {
  return {
    get<T>(k: string, d: T): T {
      try {
        const v = localStorage.getItem(prefix + k);
        return v === null ? d : (JSON.parse(v) as T);
      } catch {
        return d;
      }
    },
    set(k: string, v: unknown): void {
      try {
        localStorage.setItem(prefix + k, JSON.stringify(v));
      } catch {
        /* private mode */
      }
    },
  };
}

/** LocalStorage persistence wrapper using the configured storage prefix. */
export const Store: IStoragePort = createLocalStorageAdapter(LORE_CONFIG.storagePrefix);
