import { AudioFX } from '../audio/engine';
import { LORE_CONFIG } from '../config/lore.config';
import { U } from '../core/math';
import { PARAMS } from '../core/params';
import { G, type LockTarget } from '../core/state';
import { camera, viewport } from '../render/renderer';
import { flares, glow, rifts } from '../render/vfx';
import { updateHUD } from '../ui/hud';
import { fmt } from '../ui/hudStore';
import { _a, popup, S1, toScreen } from './camera';
import { car } from './drivetrain';
import {
  capture,
  collectNewspaper,
  collectPowerup,
  hitAlmanac,
  hitDrone,
  hitInverter,
} from './interceptor';

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq <= 1e-4) return Math.hypot(px - ax, py - ay);
  const t = U.clamp(((px - ax) * vx + (py - ay) * vy) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

export function updateLock(dt: number): void {
  if (G.trainBonus.active) return;
  const r = G.ret;
  const rp = G.retPrev;
  const vpScale = U.clamp(Math.min(viewport.W, viewport.H) / 800, 0.55, 1.0);
  const canEngage = G.inputMode !== 'touch' || G.touchActive;
  let over: LockTarget = null;

  for (const d of G.drones) {
    toScreen(d.pos, 1.1, S1);
    if (S1.on && distToSegment(S1.x, S1.y, rp.x, rp.y, r.x, r.y) < S1.r + 8 * vpScale) {
      hitDrone(d);
      break;
    }
  }
  for (const inv of G.inverters) {
    toScreen(inv.pos, 1.1, S1);
    if (S1.on && distToSegment(S1.x, S1.y, rp.x, rp.y, r.x, r.y) < S1.r + 10 * vpScale) {
      hitInverter(inv);
      break;
    }
  }
  for (const alm of G.almanacs) {
    toScreen(alm.pos, 1.05, S1);
    if (S1.on && distToSegment(S1.x, S1.y, rp.x, rp.y, r.x, r.y) < S1.r + 10 * vpScale) {
      hitAlmanac(alm);
      break;
    }
  }
  if (canEngage && car.active && car.phase === 'run') {
    toScreen(car.pos, 2.6, S1);
    if (S1.on && Math.hypot(S1.x - r.x, S1.y - r.y) < Math.max(S1.r, 18 * vpScale) + 14 * vpScale) {
      over = 'car';
    }
  }
  if (canEngage && !over) {
    for (const p of G.powerups) {
      toScreen(p.pos, 0.9, S1);
      if (S1.on && Math.hypot(S1.x - r.x, S1.y - r.y) < Math.max(S1.r, 14 * vpScale) + 14 * vpScale) {
        over = p;
        break;
      }
    }
  }
  if (canEngage && !over) {
    for (const np of G.newspaperEntities) {
      toScreen(np.pos, 1.0, S1);
      if (S1.on && Math.hypot(S1.x - r.x, S1.y - r.y) < Math.max(S1.r, 16 * vpScale) + 14 * vpScale) {
        over = np;
        break;
      }
    }
  }
  // Continuous rift absorption
  if (canEngage) {
    for (const rf of rifts.list) {
      if (!rf.alive) continue;
      toScreen(rf.p, 3.2, S1);
      if (S1.on && Math.hypot(S1.x - r.x, S1.y - r.y) < S1.r + 12 * vpScale) {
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
  }

  const L = G.lock;
  if (
    L.target &&
    typeof L.target === 'object' &&
    (L.target.type === 'newspaper'
      ? !G.newspaperEntities.includes(L.target)
      : !G.powerups.includes(L.target))
  ) {
    L.target = null;
    L.p = 0;
  }
  if (over) {
    const lt =
      over === 'car'
        ? PARAMS.lockTime
        : typeof over === 'object' && over.type === 'newspaper'
          ? 0.22
          : 0.2;
    if (L.target !== over) {
      L.target = over;
      L.p *= 0.25;
    }
    const boilerMult = G.superBoiler.timeLeft > 0 && G.superBoiler.tier >= 1 ? 1.85 : 1;
    L.p += (dt / lt) * (G.interference > 0 ? 0.45 : 1) * boilerMult;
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
      else if (t && typeof t === 'object' && t.type === 'newspaper') collectNewspaper(t);
      else if (t && typeof t === 'object') collectPowerup(t);
    }
  } else {
    L.p -= dt * 2.4;
    if (L.p <= 0) {
      L.p = 0;
      L.target = null;
    }
  }
}
