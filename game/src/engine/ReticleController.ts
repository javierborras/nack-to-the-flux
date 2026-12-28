import { noise1, U } from '../core/math';
import { G, MODE } from '../core/state';
import { viewport } from '../render/renderer';

const DELAY_CAP = 32;
const delayX = new Float32Array(DELAY_CAP);
const delayY = new Float32Array(DELAY_CAP);
let delayHead = 0;
let delayInit = false;
let delayAcc = 0;

/** Updates subjective reticle offset, temporal inversion, paradox delay, and interference jitter. */
export function updateReticle(dt: number): void {
  const inv = G.mode === MODE.PLAYING && G.inversion > 0;
  const mx = inv ? viewport.W - G.pointer.x : G.pointer.x;
  const my = inv ? viewport.H - G.pointer.y : G.pointer.y;

  const edge = 10;
  const slide = 1150 * dt;
  if (G.inputMode !== 'touch') {
    if (mx <= edge && G.retOffset.x > 0) G.retOffset.x = Math.max(0, G.retOffset.x - slide);
    else if (mx >= viewport.W - edge && G.retOffset.x < 0) G.retOffset.x = Math.min(0, G.retOffset.x + slide);
    if (my <= edge && G.retOffset.y > 0) G.retOffset.y = Math.max(0, G.retOffset.y - slide);
    else if (my >= viewport.H - edge && G.retOffset.y < 0) G.retOffset.y = Math.min(0, G.retOffset.y + slide);
  }

  G.retOffset.x = U.clamp(G.retOffset.x, -mx, viewport.W - mx);
  G.retOffset.y = U.clamp(G.retOffset.y, -my, viewport.H - my);
  const tx = mx + G.retOffset.x;
  const ty = my + G.retOffset.y;
  G.retGhost.x = tx;
  G.retGhost.y = ty;

  if (!delayInit || G.mode !== MODE.PLAYING) {
    for (let i = 0; i < DELAY_CAP; i++) {
      delayX[i] = tx;
      delayY[i] = ty;
    }
    delayHead = 0;
    delayAcc = 0;
    delayInit = true;
  } else {
    delayAcc += dt;
    while (delayAcc >= 1 / 60) {
      delayAcc -= 1 / 60;
      delayHead = (delayHead + 1) % DELAY_CAP;
      delayX[delayHead] = tx;
      delayY[delayHead] = ty;
    }
  }

  const paradoxActive = G.mode === MODE.PLAYING && G.paradoxDelay > 0;
  const lagIdx = (delayHead - 14 + DELAY_CAP) % DELAY_CAP;
  const gravityActive = G.mode === MODE.PLAYING && G.gravityPull > 0;
  const targetX = paradoxActive ? delayX[lagIdx] : tx;
  const targetY = paradoxActive ? delayY[lagIdx] : ty;
  const k = 1 - Math.exp(-(paradoxActive ? 8.5 : gravityActive ? 11.5 : 22) * dt);
  G.retPrev.x = G.ret.x;
  G.retPrev.y = G.ret.y;
  G.ret.x += (targetX - G.ret.x) * k;
  G.ret.y += (targetY - G.ret.y) * k;
  if (gravityActive) {
    const gx = G.gravityAnchor.x - G.ret.x;
    const gy = G.gravityAnchor.y - G.ret.y;
    const gd = Math.hypot(gx, gy) || 1;
    const pull = Math.min(260, 145 + gd * 0.35) * dt;
    G.ret.x += (gx / gd) * pull;
    G.ret.y += (gy / gd) * pull;
  }
  if (G.interference > 0) {
    const a = 34 * Math.min(1, G.interference);
    G.ret.x += noise1(G.t * 7) * a * dt * 9;
    G.ret.y += noise1(G.t * 8 + 4) * a * dt * 9;
  }
  G.ret.x = U.clamp(G.ret.x, 0, viewport.W);
  G.ret.y = U.clamp(G.ret.y, 0, viewport.H);
  if (G.retJumpFx.t > 0) G.retJumpFx.t = Math.max(0, G.retJumpFx.t - dt);
}
