import { AudioFX } from '../audio/engine';
import type { IGameScene } from '../core/contracts';
import { MODE } from '../core/state';
import { pauseGame, updatePlaying } from '../sim/gameCycle';
import { drawGameOverlay } from '../ui/overlayRenderer';

export const playingScene: IGameScene = {
  mode: MODE.PLAYING,
  syncsHud: true,
  update(dt) {
    return updatePlaying(dt);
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
      pauseGame();
      return true;
    }
    return false;
  },
  onBlur() {
    pauseGame();
  },
};
