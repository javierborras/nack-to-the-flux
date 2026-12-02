import { AudioFX } from '../audio/engine';
import { LORE_CONFIG } from '../config/lore.config';
import { U } from '../core/math';
import { PARAMS } from '../core/params';
import { G, type LockTarget } from '../core/state';
import { camera } from '../render/renderer';
import { flares, glow, rifts } from '../render/vfx';
import { updateHUD } from '../ui/hud';
import { fmt } from '../ui/hudStore';
import { _a, popup, S1, toScreen } from './camera';
import { car } from './drivetrain';
import {
  capture,
  collectPowerup,
  hitDrone,
  hitInverter,
  trainCenter,
  trainCaptured,
} from './interceptor';

export function updateLock(dt: number): void {
  const r = G.ret;
  for (const d of G.drones) {
    toScreen(d.pos, 1.1, S1);
    if (S1.on && Math.hypot(S1.x - r.x, S1.y - r.y) < S1.r + 8) {
      hitDrone(d);
      break;
    }
  }
  for (const inv of G.inverters) {
    toScreen(inv.pos, 1.1, S1);
    if (S1.on && Math.hypot(S1.x - r.x, S1.y - r.y) < S1.r + 10) {
      hitInverter(inv);
      break;
    }
  }
  let over: LockTarget = null;
  if (car.active && car.phase === 'run') {
    toScreen(car.pos, 2.6, S1);
    if (S1.on && Math.hypot(S1.x - r.x, S1.y - r.y) < Math.max(S1.r, 18) + 14) over = 'car';
  }
  if (!over && G.train && !G.train.done) {
    toScreen(trainCenter, 6, S1);
    if (S1.on && Math.hypot(S1.x - r.x, S1.y - r.y) < S1.r + 12) over = 'train';
  }
  if (!over) {
    for (const p of G.powerups) {
      toScreen(p.pos, 0.9, S1);
      if (S1.on && Math.hypot(S1.x - r.x, S1.y - r.y) < Math.max(S1.r, 14) + 14) {
        over = p;
        break;
      }
    }
  }
  // Continuous rift absorption
  for (const rf of rifts.list) {
    if (!rf.alive) continue;
    toScreen(rf.p, 3.2, S1);
    if (S1.on && Math.hypot(S1.x - r.x, S1.y - r.y) < S1.r + 12) {
      G.riftCharge += dt * 0.5 * PARAMS.riftRate;
      if (Math.random() < 0.6) {
        _a.copy(camera.position).sub(rf.p).normalize().multiplyScalar(U.rand(3, 7));
        glow.spawn(
          rf.p.x + U.rand(-1.5, 1.5),
          rf.p.y + U.rand(-1.5, 1.5),
          rf.p.z + U.rand(-1, 1),
          _a.x,
          _a.y,
          _a.z,
          0.45,
          U.rand(0.2, 0.4),
          2.6,
          1.6,
          3.6,
          0,
          0.5
        );
      }
      G.absorbSfx -= dt;
      if (G.absorbSfx <= 0) {
        G.absorbSfx = 0.09;
        AudioFX.absorb();
      }
      if (G.riftCharge >= 1) {
        G.riftCharge = 0;
        if (G.lives < G.maxLives) {
          G.lives++;
          popup(rf.p, LORE_CONFIG.popups.riftAbsorbedFuel, '#e2b8ff', 14, -26);
        } else {
          const b = 350 * G.combo;
          G.score += b;
          popup(rf.p, fmt(LORE_CONFIG.popups.riftAbsorbedScore, { bonus: b }), '#e2b8ff', 14, -26);
        }
        flares.fire(rf.p, { width: 30, life: 0.6, intensity: 3, color: 0xc89bff });
        AudioFX.powerup();
        rifts.kill(rf);
        updateHUD();
      }
    }
  }

  const L = G.lock;
  if (L.target && typeof L.target === 'object' && !G.powerups.includes(L.target)) {
    L.target = null;
    L.p = 0;
  }
  if (over) {
    const lt = over === 'car' ? PARAMS.lockTime : over === 'train' ? 0.8 : 0.2;
    if (L.target !== over) {
      L.target = over;
      L.p *= 0.25;
    }
    L.p += (dt / lt) * (G.interference > 0 ? 0.45 : 1);
    L.tick -= dt;
    if (L.tick <= 0) {
      L.tick = 0.07;
      AudioFX.lockTick(L.p);
    }
    if (L.p >= 1) {
      const t = L.target;
      L.p = 0;
      L.target = null;
      AudioFX.locked();
      if (t === 'car') capture();
      else if (t === 'train') trainCaptured();
      else if (t) collectPowerup(t);
    }
  } else {
    L.p -= dt * 2.4;
    if (L.p <= 0) {
      L.p = 0;
      L.target = null;
    }
  }
}
