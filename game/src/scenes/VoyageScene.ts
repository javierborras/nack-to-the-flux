import type { IGameScene } from '../core/contracts';
import { MODE } from '../core/state';
import {
  drawVoyageOverlay,
  handleVoyageBlur,
  handleVoyageKeyDown,
  handleVoyageKeyUp,
  handleVoyagePointerDown,
  handleVoyagePointerMove,
  handleVoyagePointerUp,
  updateVoyage,
} from '../voyage/voyageController';

export const voyageScene: IGameScene = {
  mode: MODE.VOYAGE,
  isolatesWorld: true,
  update(dt) {
    updateVoyage(dt);
  },
  renderOverlay(ctx) {
    drawVoyageOverlay(ctx);
  },
  onPointerDown(e) {
    return handleVoyagePointerDown(e);
  },
  onPointerMove(e) {
    return handleVoyagePointerMove(e);
  },
  onPointerUp(e) {
    handleVoyagePointerUp(e);
  },
  onKeyDown(e) {
    return handleVoyageKeyDown(e);
  },
  onKeyUp(e) {
    handleVoyageKeyUp(e);
  },
  onBlur() {
    handleVoyageBlur();
  },
};
