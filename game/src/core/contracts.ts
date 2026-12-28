import type * as THREE from 'three';
import type { GameMode } from './state';

/** Persistence port abstracting browser storage or in-memory adapters (DIP). */
export interface IStoragePort {
  get<T>(key: string, fallback: T): T;
  set(key: string, value: unknown): void;
}

/** Scene contract implemented by every top-level game mode (OCP/ISP). */
export interface IGameScene {
  readonly mode: GameMode;
  readonly isolatesWorld?: boolean;
  readonly syncsHud?: boolean;
  onEnter?(prevMode: GameMode): void;
  onExit?(nextMode: GameMode): void;
  update(dt: number): number | void;
  renderOverlay?(ctx: CanvasRenderingContext2D): void;
  onPointerDown?(e: PointerEvent): boolean | void;
  onPointerMove?(e: PointerEvent): boolean | void;
  onPointerUp?(e: PointerEvent): void;
  onKeyDown?(e: KeyboardEvent, inField: boolean): boolean | void;
  onKeyUp?(e: KeyboardEvent): void;
  onBlur?(): void;
}

/** Hazard strategy contract for extensible obstacle types (OCP). */
export interface IHazardStrategy {
  readonly kind: 'drone' | 'almanac' | 'inverter' | 'vortex' | 'surge';
  isEligible(): boolean;
  spawn(): void;
  update(dt: number, timeScale: number): void;
  checkHit(prevX: number, prevY: number, curX: number, curY: number, vpScale: number): boolean;
  clear(): void;
}

/** Era landscape module contract for Open/Closed era scenery registration. */
export interface ILandscapeModule {
  group: THREE.Group;
  update?(dt: number, t: number): void;
}
