import { AudioFX } from '../audio/engine';
import type { IGameScene } from '../core/contracts';
import { MODE } from '../core/state';
import { resumeGame } from '../sim/gameCycle';
import { drawGameOverlay } from '../ui/overlayRenderer';

export const pausedScene: IGameScene = {
  mode: MODE.PAUSED,
  syncsHud: true,
  update() {
    /* World simulation paused */
  },
  renderOverlay(ctx) {
    drawGameOverlay(ctx);
  },
  onKeyDown(e) {
    if (e.code === 'KeyM') {
      AudioFX.toggleMute();
      return true;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      resumeGame();
      return true;
    }
    return false;
  },
};
