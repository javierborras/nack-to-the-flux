import type { IGameScene } from '../core/contracts';
import { eventBus } from '../core/eventBus';
import { G, type GameMode } from '../core/state';

/** Coordinates scene registration and lifecycle hooks on mode transitions. */
export class SceneManager {
  private readonly scenes = new Map<GameMode, IGameScene>();

  constructor() {
    eventBus.on('mode:changed', ({ prev, next }) => {
      if (prev === next) return;
      this.scenes.get(prev)?.onExit?.(next);
      this.scenes.get(next)?.onEnter?.(prev);
    });
  }

  register(scene: IGameScene): void {
    this.scenes.set(scene.mode, scene);
  }

  get(mode: GameMode): IGameScene | undefined {
    return this.scenes.get(mode);
  }

  getActive(): IGameScene | undefined {
    return this.scenes.get(G.mode);
  }
}

export const sceneManager = new SceneManager();
