import { AudioFX } from '../audio/engine';
import type { IGameScene } from '../core/contracts';
import { MODE } from '../core/state';
import { endIntro, updateIntro } from '../ui/intro';
import { drawGameOverlay } from '../ui/overlayRenderer';

export const introScene: IGameScene = {
  mode: MODE.INTRO,
  update(dt) {
    updateIntro(dt);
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
      endIntro();
      return true;
    }
    return false;
  },
};
