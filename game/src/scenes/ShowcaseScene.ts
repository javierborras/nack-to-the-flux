import { AudioFX } from '../audio/engine';
import type { IGameScene } from '../core/contracts';
import { MODE } from '../core/state';
import { drawGameOverlay } from '../ui/overlayRenderer';
import { exitShowcase, resetShowcaseCamera, updateShowcase } from '../ui/showcase';

export const showcaseScene: IGameScene = {
  mode: MODE.SHOWCASE,
  isolatesWorld: true,
  update(dt) {
    updateShowcase(dt);
  },
  renderOverlay(ctx) {
    drawGameOverlay(ctx);
  },
  onPointerDown() {
    return true;
  },
  onPointerMove() {
    return true;
  },
  onKeyDown(e, inField) {
    if (e.code === 'Escape') {
      exitShowcase();
      return true;
    }
    if (e.code === 'KeyR' && !inField) {
      resetShowcaseCamera();
      return true;
    }
    if (e.code === 'KeyM' && !inField) {
      AudioFX.toggleMute();
      return true;
    }
    return true;
  },
};
