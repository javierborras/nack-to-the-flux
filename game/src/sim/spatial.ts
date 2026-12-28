import { U, V3 } from '../core/math';
import { G } from '../core/state';
import { viewport } from '../render/renderer';
import { _a, _c, _o, pointFromNDC, S1, toScreen } from './camera';
import { car } from './drivetrain';

const _wpBest = V3();

export const currentLevel = (): number => 1 + Math.floor(G.catches / 3);
export const activeHazardCount = (): number =>
  G.drones.length + G.inverters.length + G.almanacs.length + G.vortexes.length + G.surges.length;
export const activeCollectibleCount = (): number => G.powerups.length + G.newspaperEntities.length;
export const maxAllowedHazards = (): number => (G.catches < 3 ? 0 : G.catches < 8 ? 1 : G.catches < 16 ? 2 : 3);
export const maxAllowedExtras = (): number => (G.catches < 4 ? 1 : G.catches < 10 ? 2 : 3);

export function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-4) return Math.hypot(px - ax, py - ay);
  const t = U.clamp(((px - ax) * vx + (py - ay) * vy) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

export function newWaypoint(evade: boolean): void {
  let bestScore = -Infinity;
  const tries = evade ? 7 : 1;
  for (let i = 0; i < tries; i++) {
    pointFromNDC(U.rand(-0.55, 0.55), U.rand(-0.3, 0.5), U.rand(20, 46), _c);
    let score = 0;
    if (evade) {
      toScreen(_c, 1, S1);
      score = Math.hypot(S1.x - G.ret.x, S1.y - G.ret.y);
    }
    if (score > bestScore) {
      bestScore = score;
      _wpBest.copy(_c);
    }
  }
  car.wp.copy(_wpBest);
  car.wpT = U.rand(1.5, 2.7) / Math.sqrt(Math.max(1, car.speedMult));
}

export function relocateReticleOpposite(refX: number, refY: number, color = '#7fe0ff'): void {
  const W = viewport.W;
  const H = viewport.H;
  const targetX = refX >= W * 0.5 ? U.rand(W * 0.08, W * 0.40) : U.rand(W * 0.60, W * 0.92);
  const targetY = refY >= H * 0.5 ? U.rand(H * 0.14, H * 0.42) : U.rand(H * 0.58, H * 0.86);
  const inv = G.inversion > 0;
  const mappedX = inv ? W - G.pointer.x : G.pointer.x;
  const mappedY = inv ? H - G.pointer.y : G.pointer.y;

  G.retJumpFx.fromX = G.ret.x;
  G.retJumpFx.fromY = G.ret.y;
  G.retJumpFx.toX = targetX;
  G.retJumpFx.toY = targetY;
  G.retJumpFx.t = 0.38;
  G.retJumpFx.color = color;

  if (G.inputMode === 'touch') {
    G.pointer.x = inv ? W - targetX : targetX;
    G.pointer.y = inv ? H - targetY : targetY;
    G.retOffset.x = 0;
    G.retOffset.y = 0;
  } else {
    G.retOffset.x = targetX - mappedX;
    G.retOffset.y = targetY - mappedY;
  }
  G.ret.x = targetX;
  G.ret.y = targetY;
  G.retPrev.x = targetX;
  G.retPrev.y = targetY;
}

export function orientCar(dt: number, instant: boolean): void {
  if (car.vel.lengthSq() < 1e-4) return;
  const yaw = Math.atan2(car.vel.x, car.vel.z);
  const dy = U.wrap(yaw - car.prevYaw);
  car.prevYaw = yaw;
  if (!instant) car.yawRate = U.damp(car.yawRate, dy / Math.max(dt, 1e-4), 6, dt);
  car.bank = instant ? 0 : U.damp(car.bank, U.clamp(-car.yawRate * 0.32, -0.7, 0.7), 5, dt);
  _o.position.copy(car.pos);
  _o.up.set(0, 1, 0);
  _a.copy(car.pos).add(car.vel);
  _o.lookAt(_a);
  _o.rotateZ(car.bank);
  if (instant) car.q.copy(_o.quaternion);
  else car.q.slerp(_o.quaternion, 1 - Math.exp(-10 * dt));
}
