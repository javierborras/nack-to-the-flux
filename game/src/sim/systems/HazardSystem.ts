import * as THREE from 'three';
import { AudioFX } from '../../audio/engine';
import { LORE_CONFIG } from '../../config/lore.config';
import type { IHazardStrategy } from '../../core/contracts';
import { eventBus } from '../../core/eventBus';
import { U, V3 } from '../../core/math';
import { THRESHOLD } from '../../core/params';
import {
  type AlmanacEntity,
  type DroneEntity,
  G,
  type InverterEntity,
  type SurgeEntity,
  type VortexEntity,
} from '../../core/state';
import { almanacPool, dronePool, inverterPool, surgePool, takeFree, vortexPool } from '../../models/items';
import { pulseLight } from '../../render/lights';
import { camera, gameCam, viewport } from '../../render/renderer';
import { burstAt, flares, glow, rifts } from '../../render/vfx';
import { fmt } from '../../ui/hudStore';
import {
  _a,
  _b,
  _c,
  addTrauma,
  flash,
  getCorridorHalfWidth,
  panOf,
  pointFromNDC,
  popup,
  S1,
  toScreen,
} from '../camera';
import { car } from '../drivetrain';
import {
  activeCollectibleCount,
  activeHazardCount,
  currentLevel,
  distToSegment,
  maxAllowedExtras,
  maxAllowedHazards,
} from '../spatial';

const _desired = V3();
const _eligStrategies: IHazardStrategy[] = [];
const hazardStrategies: IHazardStrategy[] = [];

export function registerHazardStrategy(strategy: IHazardStrategy): void {
  if (!hazardStrategies.includes(strategy)) {
    hazardStrategies.push(strategy);
  }
}

export function spawnDrone(): void {
  const mesh = takeFree(dronePool);
  if (!mesh) return;
  const pos = pointFromNDC(U.rand(-0.8, 0.8), U.rand(-0.2, 0.5), U.rand(20, 38), V3());
  mesh.visible = true;
  G.drones.push({ pos, vel: V3(), mesh, life: U.rand(9, 12), seed: Math.random() * 10 });
}

export function removeDrone(d: DroneEntity): void {
  d.mesh.visible = false;
  const idx = G.drones.indexOf(d);
  if (idx >= 0) G.drones.splice(idx, 1);
}

function tryShieldBlock(pos: THREE.Vector3): boolean {
  if (G.chronalShield > 0) {
    G.chronalShield--;
    const bonus = 300;
    G.score += bonus;
    AudioFX.shieldBlock(panOf(pos));
    addTrauma(0.14);
    popup(pos, fmt(LORE_CONFIG.popups.chronalShieldBlocked, { bonus }), '#38bdf8', 13, -24);
    burstAt(pos, 28, {
      speed: [3, 8],
      life: [0.25, 0.5],
      size: [0.22, 0.45],
      colors: [
        [1.4, 3.0, 3.8],
        [3.4, 3.6, 3.8],
      ],
    });
    flares.fire(pos, { width: 18, life: 0.35, intensity: 2.2, color: 0x38bdf8 });
    eventBus.emit('hud:dirty', undefined);
    return true;
  }
  if (G.superBoiler.timeLeft > 0 && G.superBoiler.tier >= 2) {
    const bonus = G.superBoiler.tier >= 3 ? 400 : 200;
    G.score += bonus;
    AudioFX.shieldBlock(panOf(pos));
    addTrauma(0.14);
    popup(pos, fmt(LORE_CONFIG.popups.shieldBlocked, { bonus }), '#fde047', 13, -24);
    burstAt(pos, 28, {
      speed: [3, 8],
      life: [0.25, 0.5],
      size: [0.22, 0.45],
      colors: [
        [3.6, 2.8, 0.9],
        [3.4, 1.8, 0.6],
      ],
    });
    flares.fire(pos, { width: 18, life: 0.35, intensity: 2.2, color: 0xfbbf24 });
    eventBus.emit('hud:dirty', undefined);
    return true;
  }
  return false;
}

export function hitDrone(d: DroneEntity): void {
  if (tryShieldBlock(d.pos)) {
    removeDrone(d);
    return;
  }
  AudioFX.hazard();
  flash('#ff5d73', 0.28);
  addTrauma(0.22);
  G.interference = 2.6;
  G.lock.p = 0;
  G.lock.target = null;
  popup(d.pos, LORE_CONFIG.popups.interference, '#ff8c9c', 13, -22);
  burstAt(d.pos, 40, {
    speed: [3, 9],
    life: [0.3, 0.6],
    size: [0.25, 0.5],
    colors: [
      [3.6, 0.8, 1.0],
      [3, 3, 3],
    ],
  });
  flares.fire(d.pos, { width: 18, life: 0.4, intensity: 2.5, color: 0xff6070 });
  removeDrone(d);
}

export function updateDrones(dt: number, ts: number): void {
  const droneSpd = 5.5 + Math.min(5.0, G.catches * 0.28);
  for (let i = G.drones.length - 1; i >= 0; i--) {
    const d = G.drones[i];
    d.life -= dt;
    if (d.life <= 0) {
      burstAt(d.pos, 16, { colors: [[3, 0.8, 1]] });
      removeDrone(d);
      continue;
    }
    if (car.active) _a.lerpVectors(car.pos, camera.position, 0.32);
    else pointFromNDC(Math.sin(G.t * 0.3 + d.seed) * 0.6, 0.1, 24, _a);
    _a.x += Math.sin(G.t * 0.9 + d.seed) * 3.2;
    _a.y += Math.cos(G.t * 0.7 + d.seed) * 1.6;
    _b.copy(_a).sub(d.pos);
    _desired.copy(_b).normalize().multiplyScalar(droneSpd);
    _c.copy(_desired).sub(d.vel).clampLength(0, 10 + Math.min(6, G.catches * 0.4));
    d.vel.addScaledVector(_c, dt * ts);
    d.pos.addScaledVector(d.vel, dt * ts);
    d.pos.y = U.clamp(d.pos.y, 2.4, 23);
    const dMaxX = getCorridorHalfWidth(d.pos.y, 0.5);
    if (Math.abs(d.pos.x) > dMaxX) {
      d.pos.x = U.clamp(d.pos.x, -dMaxX, dMaxX);
      if (d.pos.x * d.vel.x > 0) d.vel.x *= -0.4;
    }
    d.mesh.position.copy(d.pos);
    d.mesh.lookAt(camera.position);
    (d.mesh.userData.ring as THREE.Mesh).rotation.z += dt * 4;
    (d.mesh.userData.eye as THREE.Sprite).material.opacity =
      Math.sin(G.t * 10 + d.seed) > 0 ? 1 : 0.35;
  }
}

export function spawnInverter(): void {
  const mesh = takeFree(inverterPool);
  if (!mesh) return;
  const pos = pointFromNDC(U.rand(-0.7, 0.7), U.rand(-0.25, 0.48), U.rand(17, 34), V3());
  mesh.visible = true;
  G.inverters.push({ pos, vel: V3(), mesh, life: U.rand(10, 14), seed: Math.random() * 10 });
}

export function removeInverter(inv: InverterEntity): void {
  inv.mesh.visible = false;
  const idx = G.inverters.indexOf(inv);
  if (idx >= 0) G.inverters.splice(idx, 1);
}

export function hitInverter(inv: InverterEntity): void {
  if (tryShieldBlock(inv.pos)) {
    removeInverter(inv);
    return;
  }
  AudioFX.inversion();
  addTrauma(0.45);
  flash('#e879f9', 0.28);
  const lvl = currentLevel();
  const invDur = Math.min(6.5, 1.8 + (lvl - 1) * 0.65);
  G.inversion = G.inversion > 0 ? Math.min(7.0, G.inversion + 0.85) : invDur;
  G.lock.p = 0;
  G.lock.target = null;

  const invX = U.clamp(viewport.W - G.pointer.x, 0, viewport.W);
  const invY = U.clamp(viewport.H - G.pointer.y, 0, viewport.H);
  G.retJumpFx.fromX = G.ret.x;
  G.retJumpFx.fromY = G.ret.y;
  G.retJumpFx.toX = invX;
  G.retJumpFx.toY = invY;
  G.retJumpFx.t = 0.38;
  G.retJumpFx.color = '#e879f9';
  G.retOffset.x = 0;
  G.retOffset.y = 0;
  G.ret.x = invX;
  G.ret.y = invY;
  G.retPrev.x = invX;
  G.retPrev.y = invY;

  popup(inv.pos, fmt(LORE_CONFIG.popups.inversionScaled, { sec: invDur.toFixed(1) }), '#f0abfc', 14, -26);
  burstAt(inv.pos, 48, {
    speed: [3, 10],
    life: [0.35, 0.65],
    size: [0.26, 0.56],
    colors: [
      [3.4, 0.9, 3.8],
      [2.6, 3.6, 0.9],
    ],
  });
  flares.fire(inv.pos, { width: 22, life: 0.45, intensity: 2.8, color: 0xe879f9 });
  removeInverter(inv);
}

export function updateInverters(dt: number, ts: number): void {
  const invSpd = 6.5 + Math.min(5.5, G.catches * 0.3);
  for (let i = G.inverters.length - 1; i >= 0; i--) {
    const inv = G.inverters[i];
    inv.life -= dt;
    if (inv.life <= 0) {
      burstAt(inv.pos, 18, { colors: [[3.0, 0.9, 3.4]] });
      removeInverter(inv);
      continue;
    }
    if (car.active) _a.lerpVectors(car.pos, camera.position, 0.42);
    else pointFromNDC(Math.sin(G.t * 0.45 + inv.seed) * 0.65, 0.12, 22, _a);
    _a.x += Math.sin(G.t * 1.65 + inv.seed) * 4.2;
    _a.y += Math.cos(G.t * 1.35 + inv.seed) * 2.2;
    _b.copy(_a).sub(inv.pos);
    _desired.copy(_b).normalize().multiplyScalar(invSpd);
    _c.copy(_desired).sub(inv.vel).clampLength(0, 14 + Math.min(6, G.catches * 0.45));
    inv.vel.addScaledVector(_c, dt * ts);
    inv.pos.addScaledVector(inv.vel, dt * ts);
    inv.pos.y = U.clamp(inv.pos.y, 2.4, 23);
    const invMaxX = getCorridorHalfWidth(inv.pos.y, 0.5);
    if (Math.abs(inv.pos.x) > invMaxX) {
      inv.pos.x = U.clamp(inv.pos.x, -invMaxX, invMaxX);
      if (inv.pos.x * inv.vel.x > 0) inv.vel.x *= -0.4;
    }
    inv.mesh.position.copy(inv.pos);
    inv.mesh.lookAt(camera.position);
    (inv.mesh.userData.ringA as THREE.Mesh).rotation.z += dt * 5.2;
    (inv.mesh.userData.ringB as THREE.Mesh).rotation.x -= dt * 6.4;
    (inv.mesh.userData.core as THREE.Mesh).rotation.y += dt * 3.5;
    (inv.mesh.userData.eye as THREE.Sprite).material.opacity =
      0.55 + Math.sin(G.t * 14 + inv.seed) * 0.45;
  }
}

export function spawnAlmanac(): void {
  const maxAlmanacs = G.catches >= 4 ? (G.catches >= 12 ? 2 : 1) : 0;
  if (G.almanacs.length >= maxAlmanacs) return;
  const mesh = takeFree(almanacPool);
  if (!mesh) return;
  const pos = car.active
    ? car.pos.clone()
    : pointFromNDC(U.rand(-0.6, 0.6), U.rand(0.1, 0.45), U.rand(24, 38), V3());
  pointFromNDC(U.rand(-0.58, 0.58), U.rand(-0.22, 0.45), U.rand(14, 24), _c);
  const spd = 7.5 + Math.min(4.5, G.catches * 0.22);
  const vel = _c.clone().sub(pos).normalize().multiplyScalar(spd);
  vel.y += 1.6;
  mesh.visible = true;
  mesh.position.copy(pos);
  G.almanacs.push({
    pos,
    vel,
    mesh,
    life: 8.5,
    seed: Math.random() * 10,
    spinX: U.rand(3.2, 5.4),
    spinY: U.rand(4.0, 6.8),
    spinZ: U.rand(2.4, 4.6),
  });
  AudioFX.shift(panOf(pos));
}

export function removeAlmanac(a: AlmanacEntity): void {
  a.mesh.visible = false;
  const idx = G.almanacs.indexOf(a);
  if (idx >= 0) {
    const last = G.almanacs.length - 1;
    if (idx !== last) G.almanacs[idx] = G.almanacs[last];
    G.almanacs.pop();
  }
}

export function hitAlmanac(a: AlmanacEntity): void {
  if (tryShieldBlock(a.pos)) {
    removeAlmanac(a);
    return;
  }
  const lvl = currentLevel();
  const delayDur = Math.min(6.5, 2.2 + (lvl - 1) * 0.55);
  G.paradoxDelay = G.paradoxDelay > 0 ? Math.min(7.0, G.paradoxDelay + 0.9) : delayDur;
  G.lock.p = 0;
  G.lock.target = null;

  rifts.spawn(a.pos);
  AudioFX.paradox(panOf(a.pos));
  addTrauma(0.48);
  flash('#f59e0b', 0.28);
  popup(a.pos, fmt(LORE_CONFIG.popups.paradoxDelay, { sec: delayDur.toFixed(1) }), '#fbbf24', 14, -28);
  burstAt(a.pos, 46, {
    speed: [3, 10],
    life: [0.35, 0.7],
    size: [0.26, 0.58],
    colors: [
      [3.5, 2.0, 0.7],
      [2.6, 1.1, 3.6],
    ],
  });
  flares.fire(a.pos, { width: 28, life: 0.55, intensity: 3.0, color: 0xf59e0b });
  pulseLight(a.pos, 0xf59e0b, 2000);
  removeAlmanac(a);
}

export function updateAlmanacs(dt: number, ts: number): void {
  const sdt = dt * ts;
  for (let i = G.almanacs.length - 1; i >= 0; i--) {
    const a = G.almanacs[i];
    a.life -= dt;
    if (a.life <= 0 || Math.abs(a.pos.x) > 26 || a.pos.y < 1.5 || a.pos.y > 26) {
      removeAlmanac(a);
      continue;
    }
    a.vel.y -= 1.85 * sdt;
    a.pos.x += (a.vel.x + Math.sin(G.t * 2.8 + a.seed) * 1.4) * sdt;
    a.pos.y += a.vel.y * sdt;
    a.pos.z = U.clamp(a.pos.z + a.vel.z * sdt, gameCam.position.z - 55, gameCam.position.z - 10);
    a.mesh.position.copy(a.pos);
    a.mesh.rotation.x += a.spinX * sdt;
    a.mesh.rotation.y += a.spinY * sdt;
    a.mesh.rotation.z += a.spinZ * sdt;
    const ring = a.mesh.userData.ring as THREE.Mesh;
    ring.rotation.x += dt * 4.2;
    ring.rotation.y -= dt * 3.1;
    if (Math.random() < 0.35) {
      glow.spawn(
        a.pos.x + U.rand(-0.3, 0.3),
        a.pos.y + U.rand(-0.3, 0.3),
        a.pos.z,
        0,
        0.5,
        0,
        0.35,
        0.25,
        3.2,
        1.1,
        0.8,
        0,
        1
      );
    }
  }
}

const droneStrategy: IHazardStrategy = {
  kind: 'drone',
  isEligible: () => G.catches >= 3 && G.drones.length < (G.catches >= 12 ? 2 : 1),
  spawn: spawnDrone,
  update: updateDrones,
  checkHit(prevX, prevY, curX, curY, vpScale) {
    for (const d of G.drones) {
      toScreen(d.pos, 1.1, S1);
      if (S1.on && distToSegment(S1.x, S1.y, prevX, prevY, curX, curY) < S1.r + 8 * vpScale) {
        hitDrone(d);
        return true;
      }
    }
    return false;
  },
  clear() {
    for (let i = G.drones.length - 1; i >= 0; i--) removeDrone(G.drones[i]);
  },
};

const inverterStrategy: IHazardStrategy = {
  kind: 'inverter',
  isEligible: () => G.catches >= 5 && G.inverters.length < (G.catches >= 14 ? 2 : 1),
  spawn: spawnInverter,
  update: updateInverters,
  checkHit(prevX, prevY, curX, curY, vpScale) {
    for (const inv of G.inverters) {
      toScreen(inv.pos, 1.1, S1);
      if (S1.on && distToSegment(S1.x, S1.y, prevX, prevY, curX, curY) < S1.r + 10 * vpScale) {
        hitInverter(inv);
        return true;
      }
    }
    return false;
  },
  clear() {
    for (let i = G.inverters.length - 1; i >= 0; i--) removeInverter(G.inverters[i]);
  },
};

const almanacStrategy: IHazardStrategy = {
  kind: 'almanac',
  isEligible: () =>
    G.catches >= 4 && car.active && car.phase === 'run' && G.almanacs.length < (G.catches >= 13 ? 2 : 1),
  spawn: spawnAlmanac,
  update: updateAlmanacs,
  checkHit(prevX, prevY, curX, curY, vpScale) {
    for (const alm of G.almanacs) {
      toScreen(alm.pos, 1.05, S1);
      if (S1.on && distToSegment(S1.x, S1.y, prevX, prevY, curX, curY) < S1.r + 10 * vpScale) {
        hitAlmanac(alm);
        return true;
      }
    }
    return false;
  },
  clear() {
    for (let i = G.almanacs.length - 1; i >= 0; i--) removeAlmanac(G.almanacs[i]);
  },
};

export function spawnVortex(): void {
  const mesh = takeFree(vortexPool);
  if (!mesh) return;
  const pos = pointFromNDC(U.rand(-0.65, 0.65), U.rand(-0.22, 0.44), U.rand(17, 30), V3());
  mesh.visible = true;
  G.vortexes.push({ pos, vel: V3(), mesh, life: U.rand(9, 12), seed: Math.random() * 10 });
}

export function removeVortex(v: VortexEntity): void {
  v.mesh.visible = false;
  const idx = G.vortexes.indexOf(v);
  if (idx >= 0) G.vortexes.splice(idx, 1);
}

export function hitVortex(v: VortexEntity): void {
  if (tryShieldBlock(v.pos)) {
    removeVortex(v);
    return;
  }
  toScreen(v.pos, 1.1, S1);
  G.gravityAnchor.x = S1.on ? S1.x : viewport.W * 0.5;
  G.gravityAnchor.y = S1.on ? S1.y : viewport.H * 0.5;
  G.gravityPull = 3.8;
  G.lock.p = 0;
  G.lock.target = null;
  AudioFX.paradox(panOf(v.pos));
  addTrauma(0.35);
  flash('#fb923c', 0.28);
  popup(v.pos, LORE_CONFIG.popups.gravityPull, '#fdba74', 14, -26);
  burstAt(v.pos, 40, {
    speed: [3, 10],
    life: [0.3, 0.6],
    size: [0.26, 0.54],
    colors: [
      [3.5, 1.6, 0.4],
      [3.2, 0.7, 0.9],
    ],
  });
  flares.fire(v.pos, { width: 24, life: 0.45, intensity: 2.8, color: 0xf97316 });
  removeVortex(v);
}

export function updateVortexes(dt: number, ts: number): void {
  const spd = 4.6 + Math.min(4.2, G.catches * 0.22);
  for (let i = G.vortexes.length - 1; i >= 0; i--) {
    const v = G.vortexes[i];
    v.life -= dt;
    if (v.life <= 0) {
      removeVortex(v);
      continue;
    }
    pointFromNDC(Math.sin(G.t * 0.5 + v.seed) * 0.58, Math.cos(G.t * 0.4 + v.seed) * 0.28, 22, _a);
    _b.copy(_a).sub(v.pos);
    _desired.copy(_b).normalize().multiplyScalar(spd);
    _c.copy(_desired).sub(v.vel).clampLength(0, 9);
    v.vel.addScaledVector(_c, dt * ts);
    v.pos.addScaledVector(v.vel, dt * ts);
    v.pos.y = U.clamp(v.pos.y, 2.8, 22);
    const maxX = getCorridorHalfWidth(v.pos.y, 0.6);
    v.pos.x = U.clamp(v.pos.x, -maxX, maxX);
    v.mesh.position.copy(v.pos);
    v.mesh.lookAt(camera.position);
    (v.mesh.userData.ringA as THREE.Mesh).rotation.z -= dt * 5.8;
    (v.mesh.userData.ringB as THREE.Mesh).rotation.y += dt * 6.4;
    (v.mesh.userData.eye as THREE.Sprite).material.opacity = 0.65 + Math.sin(G.t * 12 + v.seed) * 0.3;
  }
}

export function spawnSurge(): void {
  const mesh = takeFree(surgePool);
  if (!mesh) return;
  const pos = pointFromNDC(U.rand(-0.7, 0.7), U.rand(-0.2, 0.45), U.rand(18, 32), V3());
  mesh.visible = true;
  G.surges.push({ pos, vel: V3(), mesh, life: U.rand(9, 12), seed: Math.random() * 10 });
}

export function removeSurge(s: SurgeEntity): void {
  s.mesh.visible = false;
  const idx = G.surges.indexOf(s);
  if (idx >= 0) G.surges.splice(idx, 1);
}

export function hitSurge(s: SurgeEntity): void {
  if (tryShieldBlock(s.pos)) {
    removeSurge(s);
    return;
  }
  if (car.active && car.phase === 'run') {
    car.mph = Math.min(THRESHOLD - 0.8, car.mph + 10);
  }
  G.lock.p = 0;
  G.lock.target = null;
  AudioFX.discharge(2, panOf(s.pos));
  addTrauma(0.35);
  flash('#ff5d73', 0.28);
  popup(s.pos, LORE_CONFIG.popups.speedSurge, '#fde047', 14, -26);
  burstAt(s.pos, 42, {
    speed: [3, 11],
    life: [0.3, 0.6],
    size: [0.26, 0.56],
    colors: [
      [3.6, 0.9, 1.0],
      [3.6, 3.0, 0.7],
    ],
  });
  flares.fire(s.pos, { width: 22, life: 0.45, intensity: 2.8, color: 0xff3b55 });
  removeSurge(s);
  eventBus.emit('hud:dirty', undefined);
}

export function updateSurges(dt: number, ts: number): void {
  const spd = 6.0 + Math.min(4.8, G.catches * 0.25);
  for (let i = G.surges.length - 1; i >= 0; i--) {
    const s = G.surges[i];
    s.life -= dt;
    if (s.life <= 0) {
      removeSurge(s);
      continue;
    }
    if (car.active) _a.lerpVectors(car.pos, camera.position, 0.36);
    else pointFromNDC(0, 0.1, 22, _a);
    _a.x += Math.sin(G.t * 1.4 + s.seed) * 4.5;
    _a.y += Math.cos(G.t * 1.1 + s.seed) * 2.0;
    _b.copy(_a).sub(s.pos);
    _desired.copy(_b).normalize().multiplyScalar(spd);
    _c.copy(_desired).sub(s.vel).clampLength(0, 12);
    s.vel.addScaledVector(_c, dt * ts);
    s.pos.addScaledVector(s.vel, dt * ts);
    s.pos.y = U.clamp(s.pos.y, 2.6, 22);
    const maxX = getCorridorHalfWidth(s.pos.y, 0.6);
    s.pos.x = U.clamp(s.pos.x, -maxX, maxX);
    s.mesh.position.copy(s.pos);
    s.mesh.lookAt(camera.position);
    (s.mesh.userData.core as THREE.Mesh).rotation.y += dt * 4.5;
    (s.mesh.userData.ring as THREE.Mesh).rotation.z -= dt * 5.0;
    (s.mesh.userData.eye as THREE.Sprite).material.opacity = 0.6 + Math.sin(G.t * 16 + s.seed) * 0.35;
  }
}

const vortexStrategy: IHazardStrategy = {
  kind: 'vortex',
  isEligible: () => G.catches >= 6 && G.vortexes.length < 1,
  spawn: spawnVortex,
  update: updateVortexes,
  checkHit(prevX, prevY, curX, curY, vpScale) {
    for (const v of G.vortexes) {
      toScreen(v.pos, 1.1, S1);
      if (S1.on && distToSegment(S1.x, S1.y, prevX, prevY, curX, curY) < S1.r + 10 * vpScale) {
        hitVortex(v);
        return true;
      }
    }
    return false;
  },
  clear() {
    for (let i = G.vortexes.length - 1; i >= 0; i--) removeVortex(G.vortexes[i]);
  },
};

const surgeStrategy: IHazardStrategy = {
  kind: 'surge',
  isEligible: () => G.catches >= 7 && car.active && car.phase === 'run' && G.surges.length < 1,
  spawn: spawnSurge,
  update: updateSurges,
  checkHit(prevX, prevY, curX, curY, vpScale) {
    for (const s of G.surges) {
      toScreen(s.pos, 1.05, S1);
      if (S1.on && distToSegment(S1.x, S1.y, prevX, prevY, curX, curY) < S1.r + 10 * vpScale) {
        hitSurge(s);
        return true;
      }
    }
    return false;
  },
  clear() {
    for (let i = G.surges.length - 1; i >= 0; i--) removeSurge(G.surges[i]);
  },
};

registerHazardStrategy(droneStrategy);
registerHazardStrategy(almanacStrategy);
registerHazardStrategy(inverterStrategy);
registerHazardStrategy(vortexStrategy);
registerHazardStrategy(surgeStrategy);

export function spawnNextHazard(): void {
  if (
    activeHazardCount() >= maxAllowedHazards() ||
    activeHazardCount() + activeCollectibleCount() >= maxAllowedExtras()
  ) {
    return;
  }
  _eligStrategies.length = 0;
  for (let i = 0; i < hazardStrategies.length; i++) {
    const s = hazardStrategies[i];
    if (s.isEligible()) _eligStrategies.push(s);
  }
  if (_eligStrategies.length === 0) return;

  if (_eligStrategies.length > 1 && G.lastHazard) {
    for (let i = _eligStrategies.length - 1; i >= 0; i--) {
      if (_eligStrategies[i].kind === G.lastHazard) {
        _eligStrategies.splice(i, 1);
      }
    }
  }
  const pick = _eligStrategies[Math.floor(Math.random() * _eligStrategies.length)];
  G.lastHazard = pick.kind;
  pick.spawn();
}

export function updateHazards(dt: number, ts: number): void {
  for (let i = 0; i < hazardStrategies.length; i++) {
    hazardStrategies[i].update(dt, ts);
  }
}

export function checkHazardHits(
  prevX: number,
  prevY: number,
  curX: number,
  curY: number,
  vpScale: number
): void {
  for (let i = 0; i < hazardStrategies.length; i++) {
    hazardStrategies[i].checkHit(prevX, prevY, curX, curY, vpScale);
  }
}

export function clearHazards(): void {
  for (let i = 0; i < hazardStrategies.length; i++) {
    hazardStrategies[i].clear();
  }
}
