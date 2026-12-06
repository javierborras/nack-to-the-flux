import { AudioFX } from '../audio/engine';
import type { IGameScene } from '../core/contracts';
import { G, MODE } from '../core/state';
import { startGame } from '../sim/gameCycle';
import { updateTitle } from '../ui/intro';
import { drawGameOverlay } from '../ui/overlayRenderer';

export const gameOverScene: IGameScene = {
  mode: MODE.OVER,
  syncsHud: true,
  update(dt) {
    updateTitle(dt);
  },
  renderOverlay(ctx) {
    drawGameOverlay(ctx);
  },
  onKeyDown(e) {
    if (e.code === 'KeyM') {
      AudioFX.toggleMute();
      return true;
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      startGame(G.homeEra);
      return true;
    }
    return false;
  },
};
