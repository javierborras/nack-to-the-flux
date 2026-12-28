import {
  drawCafeArcadeOverlay,
  handleArcadeKeyDown,
  handleArcadePointerDown,
  handleArcadePointerMove,
  handleArcadePointerUp,
  pauseArcadeOnBlur,
  updateCafeArcade,
} from '../arcade/cafeArcadeController';
import type { IGameScene } from '../core/contracts';
import { MODE } from '../core/state';

export const arcadeScene: IGameScene = {
  mode: MODE.ARCADE,
  isolatesWorld: true,
  update(dt) {
    updateCafeArcade(dt);
  },
  renderOverlay(ctx) {
    drawCafeArcadeOverlay(ctx);
  },
  onPointerDown(e) {
    handleArcadePointerDown(e);
    return true;
  },
  onPointerMove(e) {
    handleArcadePointerMove(e);
    return true;
  },
  onPointerUp(e) {
    handleArcadePointerUp(e);
  },
  onKeyDown(e) {
    handleArcadeKeyDown(e);
    return true;
  },
  onBlur() {
    pauseArcadeOnBlur();
  },
};
