import type { GameModeId, ScoreRunMetaDto } from '@shared/contracts';
import type { GameMode } from './state';

export interface RunFinishedPayload {
  gameMode: GameModeId;
  score: number;
  durationMs: number;
  meta: ScoreRunMetaDto;
}

export interface GameEventMap {
  'mode:changed': { prev: GameMode; next: GameMode };
  'hud:dirty': void;
  'logbook:dirty': void;
  'toast:show': { year: string; title: string; sub: string; warn?: boolean; top?: boolean };
  'menu:render': { kind: 'title' | 'over' };
  'bonus:requestStart': { isRandom: boolean };
  'run:finished': RunFinishedPayload;
  'online:updated': void;
}

type Listener<T> = (payload: T) => void;

/** Lightweight typed event bus decoupling simulation systems from UI/presentation. */
export class EventBus<TMap extends object> {
  private readonly listeners = new Map<keyof TMap, Set<Listener<never>>>();

  on<K extends keyof TMap>(event: K, fn: Listener<TMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn as Listener<never>);
    return () => this.off(event, fn);
  }

  off<K extends keyof TMap>(event: K, fn: Listener<TMap[K]>): void {
    this.listeners.get(event)?.delete(fn as Listener<never>);
  }

  emit<K extends keyof TMap>(event: K, payload: TMap[K]): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return;
    for (const fn of set) {
      (fn as Listener<TMap[K]>)(payload);
    }
  }
}

export const eventBus = new EventBus<GameEventMap>();
