import { AudioFX } from '../audio/engine';
import type { IGameScene } from '../core/contracts';
import { G, MODE } from '../core/state';
import { startGame } from '../sim/gameCycle';
import { updateTitle } from '../ui/intro';
import { closeProfileModal, isProfileModalOpen } from '../ui/menuHub';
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
  onKeyDown(e, inField) {
    if (isProfileModalOpen()) {
      if (e.code === 'Escape') {
        e.preventDefault();
        closeProfileModal();
        return true;
      }
      return false;
    }
    if (inField) return false;
    if (e.code === 'KeyM') {
      AudioFX.toggleMute();
      return true;
    }
    const onInteractiveControl =
      e.target instanceof HTMLButtonElement ||
      e.target instanceof HTMLAnchorElement ||
      (e.target instanceof HTMLElement && e.target.getAttribute('role') === 'button');
    if ((e.code === 'Space' || e.code === 'Enter') && !onInteractiveControl) {
      e.preventDefault();
      startGame(G.homeEra);
      return true;
    }
    return false;
  },
};
