import * as THREE from 'three';
import { AudioFX } from '../../audio/engine';
import { LORE_CONFIG } from '../../config/lore.config';
import { eventBus } from '../../core/eventBus';
import { U, V3 } from '../../core/math';
import { G, type NewspaperEntity, type PowerupEntity } from '../../core/state';
import {
  aeroBoardPool,
  cellPool,
  magnetPool,
  newspaperPool,
  overclockPool,
  shieldPool,
  takeFree,
} from '../../models/items';
import { burstAt } from '../../render/vfx';
import { fmt } from '../../ui/hudStore';
import { panOf, pointFromNDC, popup } from '../camera';
import { activeCollectibleCount, activeHazardCount, maxAllowedExtras } from '../spatial';

export const NEWSPAPERS_REQUIRED = 3;
const _collectPos = V3();

export function spawnPowerup(): void {
  if (
    activeCollectibleCount() >= 1 ||
    activeHazardCount() + activeCollectibleCount() >= maxAllowedExtras()
  ) {
    return;
  }
  let type: PowerupEntity['type'];
  if (G.lives < G.maxLives && Math.random() < 0.4) {
    type = 'cell';
  } else {
    const r = Math.random();
    if (r < 0.25) type = 'aero';
    else if (r < 0.5) type = 'magnet';
    else if (r < 0.75) type = 'shield';
    else type = 'overclock';
  }
  const pool =
    type === 'cell'
      ? cellPool
      : type === 'aero'
        ? aeroBoardPool
        : type === 'magnet'
          ? magnetPool
          : type === 'shield'
            ? shieldPool
            : overclockPool;
  const mesh = takeFree(pool);
  if (!mesh) return;
  const pos = pointFromNDC(U.rand(-0.6, 0.6), U.rand(-0.3, 0.45), U.rand(15, 28), V3());
  mesh.visible = true;
  G.powerups.push({ type, pos, mesh, life: 7.5, phase: Math.random() * 6 });
}

export function removePowerup(p: PowerupEntity): void {
  p.mesh.visible = false;
  const idx = G.powerups.indexOf(p);
  if (idx >= 0) G.powerups.splice(idx, 1);
}

export function collectPowerup(p: PowerupEntity): void {
  if (!G.powerups.includes(p)) return;
  AudioFX.powerup();
  burstAt(p.pos, 30, {
    speed: [2, 6],
    life: [0.3, 0.5],
    size: [0.2, 0.45],
    colors:
      p.type === 'cell'
        ? [[3.5, 2.6, 0.8]]
        : p.type === 'magnet'
          ? [[1.2, 3.4, 2.2], [1.4, 2.8, 3.6]]
          : p.type === 'shield'
            ? [[1.4, 3.0, 3.8], [3.2, 3.4, 3.6]]
            : p.type === 'overclock'
              ? [[3.6, 3.0, 0.8], [1.4, 3.0, 3.8]]
              : [[3.4, 1.0, 2.2], [1.4, 3, 3.6]],
  });
  if (p.type === 'aero') {
    G.slowMo = 4.2;
    G.score += 250;
    popup(p.pos, LORE_CONFIG.popups.slowMoActive, '#9fe3ff', 13, -24);
  } else if (p.type === 'magnet') {
    G.fluxMagnet = 6.5;
    G.score += 200;
    popup(p.pos, LORE_CONFIG.popups.fluxMagnetActive, '#34d399', 13, -24);
  } else if (p.type === 'shield') {
    G.chronalShield = Math.min(2, G.chronalShield + 1);
    G.score += 200;
    popup(p.pos, LORE_CONFIG.popups.shieldActive, '#38bdf8', 13, -24);
  } else if (p.type === 'overclock') {
    G.scoreBoost = 8.0;
    G.combo = Math.min(8, G.combo + 1);
    G.score += 300;
    popup(p.pos, LORE_CONFIG.popups.overclockActive, '#fde047', 13, -24);
  } else if (G.lives < G.maxLives) {
    G.lives++;
    popup(p.pos, LORE_CONFIG.popups.fuelAdded, '#ffd08a', 13, -24);
  } else {
    G.score += 450;
    popup(p.pos, LORE_CONFIG.popups.fuelBonus, '#ffd08a', 13, -24);
  }
  removePowerup(p);
  eventBus.emit('hud:dirty', undefined);
}

export function updatePowerups(dt: number): void {
  for (let i = G.powerups.length - 1; i >= 0; i--) {
    const p = G.powerups[i];
    p.life -= dt;
    p.phase += dt * 2;
    if (p.life <= 0) {
      removePowerup(p);
      continue;
    }
    p.mesh.position.set(p.pos.x, p.pos.y + Math.sin(p.phase) * 0.25, p.pos.z);
    p.mesh.rotation.y += dt * 1.6;
    p.mesh.rotation.x = 0.35;
    if (p.mesh.userData.discs) {
      const discs = p.mesh.userData.discs as THREE.Mesh[];
      const pulse = 0.9 + Math.sin(G.t * 14 + p.phase) * 0.14;
      for (let d = 0; d < discs.length; d++) discs[d].scale.set(pulse, 1, pulse);
    }
    if (p.mesh.userData.rings) {
      const rings = p.mesh.userData.rings as THREE.Mesh[];
      for (let r = 0; r < rings.length; r++) rings[r].rotation.z += dt * (r % 2 === 0 ? 3.2 : -2.6);
    }
    if (p.mesh.userData.ring) (p.mesh.userData.ring as THREE.Mesh).rotation.z += dt * 3.4;
    if (p.mesh.userData.ringA) (p.mesh.userData.ringA as THREE.Mesh).rotation.z += dt * 4.2;
    if (p.mesh.userData.ringB) (p.mesh.userData.ringB as THREE.Mesh).rotation.x -= dt * 3.8;
    if (p.mesh.userData.core) (p.mesh.userData.core as THREE.Mesh).rotation.y += dt * 3.5;
    const blink = p.life < 2 ? (Math.sin(p.life * 20) > 0 ? 1 : 0.4) : 1;
    p.mesh.scale.setScalar(blink);
  }
}

export function spawnNewspaper(): void {
  if (
    activeCollectibleCount() >= 1 ||
    activeHazardCount() + activeCollectibleCount() >= maxAllowedExtras()
  ) {
    return;
  }
  const mesh = takeFree(newspaperPool);
  if (!mesh) return;
  const dir = Math.random() < 0.5 ? 1 : -1;
  const pos = pointFromNDC(dir < 0 ? 0.72 : -0.72, U.rand(-0.08, 0.42), U.rand(17, 27), V3());
  pos.x = U.clamp(pos.x, -18, 18);
  pos.y = U.clamp(pos.y, 4.2, 20);
  const vel = V3(dir * U.rand(4.2, 6.2), U.rand(-0.4, 0.6), U.rand(-0.5, 0.5));
  mesh.visible = true;
  mesh.position.copy(pos);
  mesh.scale.setScalar(1);
  G.newspaperEntities.push({
    type: 'newspaper',
    pos,
    vel,
    mesh,
    life: 10.5,
    maxLife: 10.5,
    phase: Math.random() * 6,
    dir,
  });
}

export function removeNewspaper(n: NewspaperEntity): void {
  n.mesh.visible = false;
  const idx = G.newspaperEntities.indexOf(n);
  if (idx >= 0) {
    const last = G.newspaperEntities.length - 1;
    if (idx !== last) G.newspaperEntities[idx] = G.newspaperEntities[last];
    G.newspaperEntities.pop();
  }
}

export function updateNewspapers(dt: number, ts: number): void {
  for (let i = G.newspaperEntities.length - 1; i >= 0; i--) {
    const n = G.newspaperEntities[i];
    n.life -= dt;
    n.phase += dt * 3.4;
    if (n.life <= 0 || Math.abs(n.pos.x) > 25) {
      removeNewspaper(n);
      continue;
    }
    const sdt = dt * ts;
    n.pos.x += n.vel.x * sdt;
    n.pos.y = U.clamp(n.pos.y + (n.vel.y + Math.sin(n.phase) * 1.45) * sdt, 3.6, 22);
    n.pos.z += n.vel.z * sdt;
    n.mesh.position.copy(n.pos);
    n.mesh.rotation.set(
      Math.sin(n.phase * 1.3) * 0.45,
      n.phase * 0.7 * n.dir,
      Math.cos(n.phase * 1.1) * 0.38
    );
    const blink = n.life < 2 ? (Math.sin(n.life * 20) > 0 ? 1 : 0.4) : 1;
    n.mesh.scale.setScalar(blink);
  }
}

export function collectNewspaper(n: NewspaperEntity): void {
  if (!G.newspaperEntities.includes(n)) return;
  AudioFX.newspaper(panOf(n.pos));
  burstAt(n.pos, 26, {
    speed: [2, 6],
    life: [0.3, 0.55],
    size: [0.22, 0.46],
    colors: [
      [3.4, 2.9, 1.8],
      [3.0, 2.2, 0.9],
    ],
  });
  const mult = G.superBoiler.timeLeft > 0 && G.superBoiler.tier >= 3 ? 2 : 1;
  const bonus = 150 * G.combo * mult;
  G.score += bonus;
  G.newspapers++;
  const posCopy = _collectPos.copy(n.pos);
  removeNewspaper(n);

  if (G.newspapers >= NEWSPAPERS_REQUIRED) {
    G.newspapers = 0;
    popup(posCopy, LORE_CONFIG.popups.newspaperReady, '#fde68a', 15, -28);
    eventBus.emit('bonus:requestStart', { isRandom: false });
  } else {
    popup(
      posCopy,
      fmt(LORE_CONFIG.popups.newspaperCollected, { count: G.newspapers, bonus }),
      '#fde68a',
      13,
      -24
    );
  }
  eventBus.emit('hud:dirty', undefined);
}

export function clearCollectibles(): void {
  for (let i = G.powerups.length - 1; i >= 0; i--) removePowerup(G.powerups[i]);
  for (let i = G.newspaperEntities.length - 1; i >= 0; i--) removeNewspaper(G.newspaperEntities[i]);
}
