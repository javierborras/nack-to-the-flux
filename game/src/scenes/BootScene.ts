import type { IGameScene } from '../core/contracts';
import { G, MODE } from '../core/state';
import { updateTitle } from '../ui/intro';
import { drawGameOverlay } from '../ui/overlayRenderer';

export function createBootScene(beginFromBoot: () => void): IGameScene {
  return {
    mode: MODE.BOOT,
    update(dt) {
      updateTitle(dt);
    },
    renderOverlay(ctx) {
      drawGameOverlay(ctx);
    },
    onKeyDown(e) {
      if ((e.code === 'Space' || e.code === 'Enter') && G.bootReady) {
        e.preventDefault();
        beginFromBoot();
        return true;
      }
      return false;
    },
  };
}
