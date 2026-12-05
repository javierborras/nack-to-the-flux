import * as THREE from 'three';
import { AudioFX } from '../audio/engine';
import {
  type CosmicTierCounts,
  FLUX_PROGRESS_VALUE,
  FLUX_STREAK_STEP,
  FLUX_TIME_BONUS,
  getBoilerPhase,
  getCosmicClearBonus,
  getCosmicImpulseTier,
  getCosmicRingScale,
  getCosmicRingSpeed,
  getCosmicSpawnInterval,
  getCosmicSpeedMult,
  getCosmicTierCounts,
  getCosmicTierDuration,
  TIME_BANK_MAX,
  TIME_BANK_RATIO,
} from '../config/cosmicImpulse.config';
import { LORE_CONFIG } from '../config/lore.config';
import { $, U, V3 } from '../core/math';
import { PARAMS, THRESHOLD } from '../core/params';
import {
  type AlmanacEntity,
  type DroneEntity,
  ERAS,
  G,
  type InverterEntity,
  type NewspaperEntity,
  type PowerupEntity,
  resetTrainBonusState,
  unlocked,
} from '../core/state';
import { Store } from '../core/store';
import { vehicle } from '../models/interceptor';
import {
  aeroBoardPool,
  almanacPool,
  cellPool,
  dronePool,
  inverterPool,
  newspaperPool,
  takeFree,
} from '../models/items';
import { loco } from '../models/locomotive';
import { pulseLight } from '../render/lights';
import { resetCosmicPalette, setEraVisuals } from '../render/palette';
import { CAM_BASE, camera, camLook, gameCam, LOOK_BASE, viewport } from '../render/renderer';
import { cosmos, type CosmicRingKind } from '../render/cosmos';
import { backdrop, setCosmicEnvironment, world } from '../render/world';
import {
  burstAt,
  flares,
  glow,
  lightning,
  rifts,
  smoke,
  startWake,
  wakes,
} from '../render/vfx';
import { showToast, updateHUD, renderLogbook } from '../ui/hud';
import { fmt } from '../ui/hudStore';
import {
  _a,
  _b,
  _c,
  _d,
  _o,
  addTrauma,
  flash,
  getCorridorHalfWidth,
  panOf,
  pointFromNDC,
  popup,
  S1,
  toScreen,
} from './camera';
import { car, GEAR_K, gearFor, GEARS, worldSpeed } from './drivetrain';

const _wpBest = V3();
const _sparkOff = V3();
const _desired = V3();
const _ndc = V3();
const _missPopPos = V3();
const _tierCounts: CosmicTierCounts = { yellow: 2, orange: 2, red: 3, total: 7 };
export const trainCenter = V3();
export const NEWSPAPERS_REQUIRED = 3;
export const currentLevel = (): number => 1 + Math.floor(G.catches / 3);
const _eligHazards: Array<'drone' | 'almanac' | 'inverter'> = [];
const _histPool: THREE.Vector3[] = Array.from({ length: 80 }, () => V3());
let _histPoolUsed = 0;

function clearCarHist(): void {
  car.hist.length = 0;
  _histPoolUsed = 0;
}

function pushCarHist(pos: THREE.Vector3, maxLen: number): void {
  const h = car.hist;
  let v: THREE.Vector3;
  if (h.length >= maxLen) {
    v = h.pop()!;
  } else if (_histPoolUsed < _histPool.length) {
    v = _histPool[_histPoolUsed++];
  } else {
    v = h.pop()!;
  }
  v.copy(pos);
  h.unshift(v);
}

const activeHazardCount = (): number => G.drones.length + G.inverters.length + G.almanacs.length;
const activeCollectibleCount = (): number => G.powerups.length + G.newspaperEntities.length;
const maxAllowedHazards = (): number => (G.catches < 3 ? 0 : G.catches < 8 ? 1 : G.catches < 16 ? 2 : 3);
const maxAllowedExtras = (): number => (G.catches < 4 ? 1 : G.catches < 10 ? 2 : 3);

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

export function spawnPowerup(): void {
  if (
    activeCollectibleCount() >= 1 ||
    activeHazardCount() + activeCollectibleCount() >= maxAllowedExtras()
  ) {
    return;
  }
  const type: 'cell' | 'aero' = G.lives < G.maxLives && Math.random() < 0.62 ? 'cell' : 'aero';
  const mesh = takeFree(type === 'cell' ? cellPool : aeroBoardPool);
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
    colors: p.type === 'cell' ? [[3.5, 2.6, 0.8]] : [[3.4, 1.0, 2.2], [1.4, 3, 3.6]],
  });
  if (p.type === 'aero') {
    G.slowMo = 4.2;
    G.score += 250;
    popup(p.pos, LORE_CONFIG.popups.slowMoActive, '#9fe3ff', 13, -24);
  } else if (G.lives < G.maxLives) {
    G.lives++;
    popup(p.pos, LORE_CONFIG.popups.fuelAdded, '#ffd08a', 13, -24);
  } else {
    G.score += 450;
    popup(p.pos, LORE_CONFIG.popups.fuelBonus, '#ffd08a', 13, -24);
  }
  removePowerup(p);
  updateHUD();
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

export function hitDrone(d: DroneEntity): void {
  if (G.superBoiler.timeLeft > 0 && G.superBoiler.tier >= 2) {
    const bonus = G.superBoiler.tier >= 3 ? 400 : 200;
    G.score += bonus;
    AudioFX.shieldBlock(panOf(d.pos));
    addTrauma(0.14);
    popup(d.pos, fmt(LORE_CONFIG.popups.shieldBlocked, { bonus }), '#fde047', 13, -22);
    burstAt(d.pos, 28, {
      speed: [3, 8],
      life: [0.25, 0.5],
      size: [0.22, 0.45],
      colors: [
        [3.6, 2.8, 0.9],
        [3.4, 1.8, 0.6],
      ],
    });
    flares.fire(d.pos, { width: 18, life: 0.35, intensity: 2.2, color: 0xfbbf24 });
    removeDrone(d);
    updateHUD();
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
  if (G.superBoiler.timeLeft > 0 && G.superBoiler.tier >= 2) {
    const bonus = G.superBoiler.tier >= 3 ? 400 : 200;
    G.score += bonus;
    AudioFX.shieldBlock(panOf(inv.pos));
    addTrauma(0.14);
    popup(inv.pos, fmt(LORE_CONFIG.popups.shieldBlocked, { bonus }), '#fde047', 13, -24);
    burstAt(inv.pos, 30, {
      speed: [3, 8],
      life: [0.25, 0.5],
      size: [0.24, 0.48],
      colors: [
        [3.6, 2.8, 0.9],
        [3.4, 1.8, 0.6],
      ],
    });
    flares.fire(inv.pos, { width: 20, life: 0.35, intensity: 2.4, color: 0xfbbf24 });
    removeInverter(inv);
    updateHUD();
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

export function spawnCar(): void {
  let bestD = -1;
  for (let i = 0; i < 12; i++) {
    pointFromNDC(U.rand(-0.55, 0.55), U.rand(-0.3, 0.52), U.rand(26, 48), _c);
    toScreen(_c, 1, S1);
    const d = Math.hypot(S1.x - G.ret.x, S1.y - G.ret.y);
    if (d > bestD) {
      bestD = d;
      _d.copy(_c);
    }
    if (d > Math.min(viewport.W, viewport.H) * 0.42) break;
  }
  const c = car;
  const prog = G.catches;
  c.pos.copy(_d);
  c.active = true;
  c.phase = 'run';
  c.mph = 14 + Math.min(30, prog * 1.25);
  c.gear = gearFor(c.mph);
  c.shift = 0;
  c.rpm = 900 + c.mph * GEARS[c.gear];
  c.A0 = PARAMS.powerBase + Math.min(26, prog * 0.95);
  c.speedMult = 0.84 + Math.min(1.1, prog * 0.055);
  c.evasion = Math.min(0.82, 0.06 + prog * 0.038);
  c.agility = 0.85 + Math.min(1.1, prog * 0.055);
  const a = Math.random() * Math.PI * 2;
  c.vel
    .set(Math.cos(a) * 0.5, U.rand(-0.12, 0.12), Math.sin(a))
    .normalize()
    .multiplyScalar(worldSpeed(c.mph, c.speedMult));
  clearCarHist();
  c.charge = 0;
  c.step = 0;
  c.matT = 0.4;
  c.bank = 0;
  c.yawRate = 0;
  c.prevYaw = Math.atan2(c.vel.x, c.vel.z);
  newWaypoint(false);
  orientCar(0, true);
  vehicle.root.visible = true;
  flares.fire(c.pos, { width: 22, life: 0.55, intensity: 3 });
  burstAt(c.pos, 40, {
    speed: [3, 10],
    life: [0.25, 0.55],
    size: [0.25, 0.6],
    colors: [
      [1.2, 2.6, 3.6],
      [3, 3, 3],
    ],
  });
  pulseLight(c.pos, 0x7fd8ff, 900);
  AudioFX.spawn(panOf(c.pos));
  G.lock.target = null;
  G.lock.p = 0;

  if (G.catches >= 2 && G.catches % 3 === 2) spawnPowerup();
}

export function dischargeFx(step: number): void {
  const off = vehicle.discharges[step];
  vehicle.root.updateMatrixWorld(true);
  vehicle.body.localToWorld(_a.copy(off));
  flares.fire(_a, { width: 12 + step * 6, life: 0.4, intensity: 2.6 + step, color: 0xa8dcff });
  burstAt(_a, 18, { speed: [2, 7], life: [0.15, 0.35], size: [0.18, 0.4], colors: [[2.5, 3, 4]] });
  pulseLight(_a, 0xa8dcff, 600 + step * 400);
  AudioFX.discharge(step, panOf(_a));
  addTrauma(0.08 + step * 0.06);
}

export function escape(): void {
  const c = car;
  c.phase = 'escape';
  c.escT = 0.3;
  c.escOrigin.copy(c.pos);
  // Steer escape trajectory down the open avenue (-Z / upward) so fire trails never pierce facades
  c.vel.x = U.clamp(c.vel.x * 0.35 - c.pos.x * 0.35, -8, 8);
  c.vel.y = U.clamp(c.vel.y, 1.5, 8);
  c.vel.z = -Math.max(18, Math.abs(c.vel.z));
  orientCar(0, true);
  G.lives -= 1;
  G.combo = 1;
  G.hitStop = 0.06;
  addTrauma(0.75);
  flash('#e8f4ff', 0.8);
  G.fovKick = 9;
  AudioFX.escape(panOf(c.pos));
  flares.fire(c.pos, { width: 70, life: 1.2, intensity: 5, color: 0xbfe6ff });
  burstAt(c.pos, 90, {
    speed: [4, 16],
    life: [0.4, 0.9],
    size: [0.35, 0.9],
    colors: [
      [2.8, 1.6, 4],
      [3.5, 3.1, 1.5],
      [3.5, 3.5, 3.5],
    ],
  });
  pulseLight(c.pos, 0xc8a8ff, 4000);
  G.lock.target = null;
  G.lock.p = 0;
  popup(c.pos, LORE_CONFIG.popups.escape88, '#ff8c9c', 18, -30);
  updateHUD();
}

function buildSideTrail(nodes: THREE.Vector3[], side: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  const n = nodes.length;
  for (let i = 0; i < n; i++) {
    const a = nodes[Math.max(0, i - 1)];
    const b = nodes[Math.min(n - 1, i + 1)];
    let dx = a.x - b.x;
    let dz = a.z - b.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    // Perpendicular offset in XZ plane for twin tire tracks
    out.push(new THREE.Vector3(nodes[i].x - dz * side, nodes[i].y - 0.35, nodes[i].z + dx * side));
  }
  return out;
}

function finishEscape(): void {
  const c = car;
  startWake(buildSideTrail(c.hist, 1.0));
  startWake(buildSideTrail(c.hist, -1.0));
  rifts.spawn(c.escOrigin);
  c.active = false;
  c.phase = 'idle';
  vehicle.root.visible = false;
  if (G.lives <= 0) G.endTimer = 1.8;
  else G.roundDelay = 1.1;
  updateHUD();
}

export function capture(): void {
  const c = car;
  const margin = THRESHOLD - c.mph;
  const risk = c.mph >= 75 ? 500 : 0;
  const baseEarned = Math.round((150 + Math.floor(margin * 12) + risk) * G.combo);
  const doubleActive = G.superBoiler.timeLeft > 0 && G.superBoiler.tier >= 3;
  const earned = doubleActive ? baseEarned * 2 : baseEarned;
  G.score += earned;
  G.catches++;
  G.combo = Math.min(8, G.combo + 1);
  G.maxCombo = Math.max(G.maxCombo, G.combo);
  c.phase = 'captured';
  c.capT = 0.45;
  G.hitStop = 0.045;
  addTrauma(0.28);
  flash('#9fe3ff', 0.16);
  AudioFX.capture(G.combo, panOf(c.pos));
  flares.fire(c.pos, { width: 30, life: 0.7, intensity: 3.5, color: 0x9fe3ff });
  pulseLight(c.pos, 0x9fe3ff, 1500);
  popup(c.pos, `+${earned}`, '#ffffff', 22, -34);
  if (doubleActive) popup(c.pos, LORE_CONFIG.popups.boilerDouble, '#ff8c9c', 13, -76);
  if (risk) popup(c.pos, LORE_CONFIG.popups.riskBonus, '#ffd08a', 13, -56);
  G.lock.target = null;
  G.lock.p = 0;
  toScreen(c.pos, 2.6, S1);
  relocateReticleOpposite(S1.on ? S1.x : G.ret.x, S1.on ? S1.y : G.ret.y);
  G.stab++;
  if (!G.firstCatch) {
    G.firstCatch = true;
    $('hint').classList.add('dim');
  }
  if (G.stab >= 3) {
    G.stab = 0;
    G.jumpTimer = 0.55;
  }
  updateHUD();
}

function finishCapture(): void {
  const c = car;
  burstAt(c.pos, 50, {
    speed: [2, 9],
    life: [0.3, 0.6],
    size: [0.25, 0.6],
    colors: [
      [1.2, 2.8, 3.6],
      [3, 3, 3],
    ],
  });
  flares.fire(c.pos, { width: 24, life: 0.4, intensity: 2.6 });
  c.active = false;
  c.phase = 'idle';
  vehicle.root.visible = false;
  G.roundDelay = 0.55;
}

export function updateCar(dt: number, ts: number): void {
  const c = car;
  if (!c.active) return;
  if (c.matT > 0) c.matT -= dt;
  const sdt = dt * ts;

  if (c.phase === 'run') {
    if (c.shift > 0) {
      c.shift -= sdt;
      c.load = 0.15;
      c.mph = Math.max(0, c.mph - 2.5 * sdt);
    } else {
      const acc = c.A0 * GEAR_K[c.gear] * (1 - Math.pow(c.mph / c.vmax, 2));
      c.mph += acc * sdt;
      c.load = U.clamp(acc / (c.A0 * 1.1), 0.2, 1);
    }
    c.rpm = 900 + c.mph * GEARS[c.gear];
    if (c.rpm > 6300 && c.gear < 5 && c.shift <= 0) {
      c.gear++;
      c.shift = 0.2;
      c.rpm = 900 + c.mph * GEARS[c.gear];
      AudioFX.shift(panOf(c.pos));
    }

    const spd = worldSpeed(c.mph, c.speedMult);
    c.wpT -= sdt;
    c.evadeT -= dt;
    c.boundT -= dt;
    if (c.pos.distanceTo(c.wp) < 4 || c.wpT <= 0) newWaypoint(false);
    if (c.evadeT <= 0) {
      c.evadeT = 0.45;
      if (G.lock.target === 'car' && G.lock.p > 0.12 && Math.random() < c.evasion) newWaypoint(true);
    }
    let maxX = getCorridorHalfWidth(c.pos.y, 0);
    _ndc.copy(c.pos).project(gameCam);
    if (
      c.boundT <= 0 &&
      (Math.abs(c.pos.x) > maxX - 1.4 || Math.abs(_ndc.x) > 0.6 || _ndc.y > 0.65 || _ndc.y < -0.45)
    ) {
      c.boundT = 0.4;
      newWaypoint(false);
    }

    _a.copy(c.wp).sub(c.pos).normalize().multiplyScalar(spd);
    // Soft lateral repulsion before reaching street walls/lamp posts
    const wallDist = maxX - Math.abs(c.pos.x);
    if (wallDist < 2.6) {
      const push = U.clamp((2.6 - wallDist) / 2.6, 0, 1.3);
      _a.x -= Math.sign(c.pos.x) * spd * push * 1.15;
      _a.normalize().multiplyScalar(spd);
    }
    _b.copy(_a).sub(c.vel);
    const maxSteer = Math.max(9.5 * c.agility * PARAMS.agility, (spd * spd) / 13);
    if (_b.length() > maxSteer) _b.setLength(maxSteer);
    c.vel.addScaledVector(_b, sdt);
    c.vel.setLength(U.damp(c.vel.length(), spd, 3, sdt));
    c.pos.addScaledVector(c.vel, sdt);

    const minZ = gameCam.position.z - 60;
    const maxZ = gameCam.position.z - 12;
    if (c.pos.z < minZ) {
      c.pos.z = minZ;
      if (c.vel.z < 0) c.vel.z *= -0.45;
    } else if (c.pos.z > maxZ) {
      c.pos.z = maxZ;
      if (c.vel.z > 0) c.vel.z *= -0.45;
    }

    if (c.pos.y < 2.8) {
      c.pos.y = 2.8;
      if (c.vel.y < 0) c.vel.y *= -0.35;
    } else if (c.pos.y > 22.0) {
      c.pos.y = 22.0;
      if (c.vel.y > 0) c.vel.y *= -0.35;
    }

    maxX = getCorridorHalfWidth(c.pos.y, 0);
    if (Math.abs(c.pos.x) > maxX) {
      c.pos.x = U.clamp(c.pos.x, -maxX, maxX);
      if (c.pos.x * c.vel.x > 0) c.vel.x *= -0.45;
      if (c.boundT <= 0) {
        c.boundT = 0.4;
        newWaypoint(false);
      }
    }

    _ndc.copy(c.pos).project(gameCam);
    if (Math.abs(_ndc.x) > 0.84 || _ndc.y > 0.78 || _ndc.y < -0.58) {
      const hitX = Math.abs(_ndc.x) > 0.84;
      const hitY = _ndc.y > 0.78 || _ndc.y < -0.58;
      _ndc.x = U.clamp(_ndc.x, -0.84, 0.84);
      _ndc.y = U.clamp(_ndc.y, -0.58, 0.78);
      c.pos.copy(_ndc).unproject(gameCam);
      c.pos.z = U.clamp(c.pos.z, minZ, maxZ);
      c.pos.y = U.clamp(c.pos.y, 2.8, 22.0);
      maxX = getCorridorHalfWidth(c.pos.y, 0);
      c.pos.x = U.clamp(c.pos.x, -maxX, maxX);
      if (hitX && c.pos.x * c.vel.x > 0) c.vel.x *= -0.45;
      if (hitY && ((_ndc.y > 0 && c.vel.y > 0) || (_ndc.y < 0 && c.vel.y < 0))) c.vel.y *= -0.35;
      c.vel.multiplyScalar(0.85);
      newWaypoint(false);
    }

    c.histT -= dt;
    if (c.histT <= 0) {
      c.histT = 0.03;
      pushCarHist(c.pos, 42);
    }

    c.charge = U.clamp((c.mph - 74) / (THRESHOLD - 74), 0, 1);
    if (c.charge > 0) {
      c.crackT -= dt;
      if (c.crackT <= 0) {
        c.crackT = U.rand(0.08, 0.3) / (0.3 + c.charge);
        AudioFX.crackle(panOf(c.pos));
      }
      if (Math.random() < c.charge * 0.6) {
        _sparkOff.set(-2.6, 0.5, U.rand(-0.5, 0.5));
        vehicle.body.localToWorld(_a.copy(_sparkOff));
        _b.copy(c.vel).normalize().multiplyScalar(-6);
        glow.spawn(
          _a.x,
          _a.y,
          _a.z,
          _b.x + U.rand(-1, 1),
          _b.y + U.rand(-1, 1),
          _b.z + U.rand(-1, 1),
          0.3,
          U.rand(0.2, 0.45),
          3.2,
          2.6,
          1.4,
          0,
          1
        );
      }
    }
    if (c.mph >= 84 && c.step === 0) {
      c.step = 1;
      dischargeFx(0);
    }
    if (c.mph >= 86 && c.step === 1) {
      c.step = 2;
      dischargeFx(1);
    }
    if (c.mph >= 87.3 && c.step === 2) {
      c.step = 3;
      dischargeFx(2);
    }
    if (c.mph >= THRESHOLD) escape();
  } else if (c.phase === 'escape') {
    c.escT -= dt;
    const f = 1 - Math.max(0, c.escT) / 0.3;
    _a.copy(c.vel).normalize();
    c.pos.addScaledVector(_a, (40 + f * 420) * dt);
    const escMaxX = getCorridorHalfWidth(c.pos.y, 0) + 1.5;
    c.pos.x = U.clamp(c.pos.x, -escMaxX, escMaxX);
    pushCarHist(c.pos, 80);
    if (c.escT <= 0) finishEscape();
  } else if (c.phase === 'captured') {
    c.capT -= dt;
    c.vel.multiplyScalar(Math.exp(-6 * dt));
    c.pos.addScaledVector(c.vel, dt);
    c.pos.y += dt * 0.8;
    if (Math.random() < 0.7) {
      _a.set(U.rand(-1, 1), U.rand(-1, 1), U.rand(-1, 1)).normalize().multiplyScalar(4);
      glow.spawn(
        c.pos.x + _a.x,
        c.pos.y + _a.y,
        c.pos.z + _a.z,
        -_a.x * 2.5,
        -_a.y * 2.5,
        -_a.z * 2.5,
        0.35,
        0.35,
        1.4,
        2.8,
        3.6,
        0,
        0
      );
    }
    if (c.capT <= 0) finishCapture();
  }
  if (c.phase !== 'escape') orientCar(dt, false);
}

export function unlockEra(eraId: string): void {
  if (!unlocked.has(eraId)) {
    unlocked.add(eraId);
    Store.set('unlocked', [...unlocked]);
  }
  renderLogbook();
}

export function eraJump(): void {
  G.prevEra = G.era;
  G.era = (G.era + 1) % ERAS.length;
  const e = ERAS[G.era];
  setEraVisuals(G.era, false);
  unlockEra(e.id);
  showToast(e.year, fmt(LORE_CONFIG.toasts.eraJumpTitle, { place: e.place, title: e.title }), e.event);
  AudioFX.eraJump();
  flash('#dff4ff', 0.85);
  addTrauma(0.35);
  G.fovKick = 6;
  lightning.clear();
  updateHUD();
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
  const posCopy = _wpBest.copy(n.pos);
  removeNewspaper(n);

  if (G.newspapers >= NEWSPAPERS_REQUIRED) {
    G.newspapers = 0;
    popup(posCopy, LORE_CONFIG.popups.newspaperReady, '#fde68a', 15, -28);
    startTrainBonus(false);
  } else {
    popup(
      posCopy,
      fmt(LORE_CONFIG.popups.newspaperCollected, { count: G.newspapers, bonus }),
      '#fde68a',
      13,
      -24
    );
  }
  updateHUD();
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
  if (G.superBoiler.timeLeft > 0 && G.superBoiler.tier >= 2) {
    const bonus = G.superBoiler.tier >= 3 ? 400 : 200;
    G.score += bonus;
    AudioFX.shieldBlock(panOf(a.pos));
    addTrauma(0.14);
    popup(a.pos, fmt(LORE_CONFIG.popups.shieldBlocked, { bonus }), '#fde047', 13, -24);
    burstAt(a.pos, 30, {
      speed: [3, 8],
      life: [0.25, 0.5],
      size: [0.24, 0.48],
      colors: [
        [3.6, 2.8, 0.9],
        [3.4, 1.8, 0.6],
      ],
    });
    flares.fire(a.pos, { width: 20, life: 0.35, intensity: 2.4, color: 0xfbbf24 });
    removeAlmanac(a);
    updateHUD();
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

export function spawnNextHazard(): void {
  if (
    activeHazardCount() >= maxAllowedHazards() ||
    activeHazardCount() + activeCollectibleCount() >= maxAllowedExtras()
  ) {
    return;
  }
  _eligHazards.length = 0;
  if (G.catches >= 3 && G.drones.length < (G.catches >= 12 ? 2 : 1)) _eligHazards.push('drone');
  if (G.catches >= 4 && car.active && car.phase === 'run' && G.almanacs.length < (G.catches >= 13 ? 2 : 1)) {
    _eligHazards.push('almanac');
  }
  if (G.catches >= 5 && G.inverters.length < (G.catches >= 14 ? 2 : 1)) _eligHazards.push('inverter');
  if (_eligHazards.length === 0) return;

  if (_eligHazards.length > 1 && G.lastHazard) {
    const idx = _eligHazards.indexOf(G.lastHazard);
    if (idx >= 0) _eligHazards.splice(idx, 1);
  }
  const pick = _eligHazards[Math.floor(Math.random() * _eligHazards.length)];
  G.lastHazard = pick;
  if (pick === 'drone') spawnDrone();
  else if (pick === 'almanac') spawnAlmanac();
  else spawnInverter();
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

function onCosmicFluxSpawned(): void {
  G.trainBonus.fluxReady = false;
}

function onCosmicRingMiss(ringPos: THREE.Vector3, kind: CosmicRingKind): void {
  const B = G.trainBonus;
  if (!B.active) return;
  B.streak = 0;
  B.fluxReady = false;
  const tier = getCosmicImpulseTier(B.overdrive);
  if (kind === 'log' && tier.missPenaltySec > 0) {
    B.timeLeft = Math.max(0, B.timeLeft - tier.missPenaltySec);
    B.missFlash = 1.0;
    AudioFX.steamLeak(panOf(ringPos));
    _missPopPos.set(U.clamp(ringPos.x, -9.5, 9.5), U.clamp(ringPos.y, 7.5, 17.5), -6);
    popup(
      _missPopPos,
      fmt(LORE_CONFIG.popups.steamLeak, { sec: tier.missPenaltySec.toFixed(1) }),
      '#fb923c',
      13,
      -18
    );
  }
}

function onCosmicRingHit(ringPos: THREE.Vector3, kind: CosmicRingKind): void {
  const B = G.trainBonus;
  if (!B.active) return;
  B.logs++;
  B.streak++;
  const streakMult = B.streak >= 6 ? 2.0 : B.streak >= 3 ? 1.5 : 1.0;
  const hitPhase = B.phase;
  const phaseColor = hitPhase === 3 ? '#ff6b8b' : hitPhase === 2 ? '#fb923c' : '#fde047';
  const pan = panOf(ringPos);

  _a.set(B.pos.x, B.pos.y + 1.8, B.pos.z);

  if (kind === 'flux') {
    B.tierProgress += FLUX_PROGRESS_VALUE;
    if (hitPhase === 3) B.redLogs += FLUX_PROGRESS_VALUE;
    B.timeLeft = Math.min(B.duration, B.timeLeft + FLUX_TIME_BONUS);
    const bonus = Math.round(600 * (B.overdrive + 1) * streakMult);
    G.score += bonus;
    B.credits += bonus;
    G.hitStop = 0.035;
    addTrauma(0.32);
    G.fovKick = 11;
    AudioFX.fluxRing(pan);
    flares.fire(ringPos, { width: 32, life: 0.52, intensity: 2.0, color: 0xffe066 });
    burstAt(ringPos, 38, {
      speed: [3, 10],
      life: [0.3, 0.6],
      size: [0.24, 0.52],
      colors: [
        [2.4, 2.0, 0.5],
        [1.2, 2.2, 2.4],
      ],
    });
    pulseLight(ringPos, 0xffe066, 1700);
    popup(
      _a,
      fmt(LORE_CONFIG.popups.fluxRingHit, { sec: FLUX_TIME_BONUS.toFixed(1), bonus }),
      '#ffe066',
      17,
      -38
    );
  } else {
    B.tierProgress++;
    if (hitPhase === 3) B.redLogs++;
    if (
      B.streak > 0 &&
      B.streak % FLUX_STREAK_STEP === 0 &&
      (B.overdrive >= 1 || B.tierProgress >= 2)
    ) {
      B.fluxReady = true;
    }
    const baseVal =
      B.overdrive > 0
        ? 550 + B.overdrive * 180
        : hitPhase === 3
          ? 550
          : hitPhase === 2
            ? 420
            : 320;
    const bonus = Math.round(baseVal * streakMult);
    const popTpl =
      hitPhase === 3
        ? LORE_CONFIG.popups.superLogRed
        : hitPhase === 2
          ? LORE_CONFIG.popups.superLogOrange
          : LORE_CONFIG.popups.superLogYellow;

    G.score += bonus;
    B.credits += bonus;
    AudioFX.superLog(B.streak, hitPhase, pan);
    addTrauma(0.18);
    G.fovKick = 6;
    flares.fire(ringPos, {
      width: 26,
      life: 0.45,
      intensity: 1.45,
      color: hitPhase === 3 ? 0xff4560 : hitPhase === 2 ? 0xfb923c : 0xfde047,
    });
    burstAt(ringPos, 34, {
      speed: [3, 9],
      life: [0.3, 0.55],
      size: [0.22, 0.48],
      colors: [
        [2.1, 1.6, 0.55],
        [1.4, 0.9, 2.2],
      ],
    });
    pulseLight(ringPos, hitPhase === 3 ? 0xff4560 : 0xffb547, 1500);
    popup(_a, fmt(popTpl, { n: B.logs, bonus }), phaseColor, 16, -34);
  }

  // Completed full Amarillo -> Naranja -> Rojo cycle -> Escalate Super Impulso!
  if (B.tierProgress >= B.tierTotal) {
    const timeBank = Math.min(TIME_BANK_MAX, Math.max(0, B.timeLeft) * TIME_BANK_RATIO);
    B.overdrive++;
    getCosmicTierCounts(B.overdrive, _tierCounts);
    B.tierProgress = 0;
    B.redLogs = 0;
    B.fluxReady = false;
    B.phase = 1;
    B.phaseYellow = _tierCounts.yellow;
    B.phaseOrange = _tierCounts.orange;
    B.phaseRed = _tierCounts.red;
    B.tierTotal = _tierCounts.total;
    B.duration = getCosmicTierDuration(B.overdrive);
    B.timeLeft = B.duration + timeBank;
    B.ringScale = getCosmicRingScale(B.overdrive);

    const odBonus = getCosmicClearBonus(B.overdrive);
    const nextMult = getCosmicSpeedMult(B.overdrive).toFixed(2);
    G.score += odBonus;
    B.credits += odBonus;

    loco.setBoilerTier(1);
    cosmos.setPhase(1);
    AudioFX.setBonusMusic(true, Math.min(6, B.overdrive));

    flash('#ff4560', 0.3);
    G.hitStop = 0.055;
    addTrauma(0.45);
    G.fovKick = 14;
    AudioFX.whistle(Math.min(6, B.overdrive));
    AudioFX.boilerActivate(3);
    flares.fire(_a, { width: 38, life: 0.65, intensity: 1.9, color: 0xff4560 });
    burstAt(_a, 44, {
      speed: [4, 14],
      life: [0.38, 0.72],
      size: [0.26, 0.56],
      colors: [
        [1.9, 0.45, 0.55],
        [1.8, 1.25, 0.45],
        [1.5, 1.6, 1.9],
      ],
    });
    pulseLight(_a, 0xff4560, 2200);
    if (timeBank >= 0.1) {
      popup(
        _a,
        fmt(LORE_CONFIG.popups.superLogOverdriveBank, {
          level: B.overdrive,
          bonus: odBonus,
          bank: timeBank.toFixed(1),
        }),
        '#ff6b8b',
        18,
        -58
      );
    } else {
      popup(
        _a,
        fmt(LORE_CONFIG.popups.superLogOverdrive, { level: B.overdrive, bonus: odBonus }),
        '#ff6b8b',
        18,
        -58
      );
    }
    showToast(
      ERAS[G.era].year,
      fmt(LORE_CONFIG.toasts.trainOverdriveTitle, { level: B.overdrive }),
      fmt(LORE_CONFIG.toasts.trainOverdriveSub, {
        total: B.tierTotal,
        dur: B.duration.toFixed(1),
        mult: nextMult,
      }),
      true,
      true
    );
  } else {
    const nextPhase = getBoilerPhase(B.tierProgress, B.phaseYellow, B.phaseOrange);
    B.phase = nextPhase;
    loco.setBoilerTier(nextPhase);
    cosmos.setPhase(nextPhase);
    AudioFX.setBonusMusic(true, Math.min(6, B.overdrive + nextPhase - 1));
  }
  updateHUD();
}

export function startTrainBonus(isRandom = false): void {
  const B = G.trainBonus;
  car.active = false;
  car.phase = 'idle';
  vehicle.root.visible = false;
  AudioFX.engine({ active: false });

  for (let i = G.drones.length - 1; i >= 0; i--) removeDrone(G.drones[i]);
  for (let i = G.inverters.length - 1; i >= 0; i--) removeInverter(G.inverters[i]);
  for (let i = G.almanacs.length - 1; i >= 0; i--) removeAlmanac(G.almanacs[i]);
  for (let i = G.powerups.length - 1; i >= 0; i--) removePowerup(G.powerups[i]);
  for (let i = G.newspaperEntities.length - 1; i >= 0; i--) removeNewspaper(G.newspaperEntities[i]);
  rifts.clear();
  wakes.length = 0;

  G.interference = 0;
  G.inversion = 0;
  G.paradoxDelay = 0;
  G.retOffset.x = 0;
  G.retOffset.y = 0;
  if (G.inputMode === 'touch') {
    G.pointer.x = viewport.W / 2;
    G.pointer.y = viewport.H / 2;
  }
  G.roundDelay = 0;
  G.lock.target = null;
  G.lock.p = 0;

  resetTrainBonusState(B);
  getCosmicTierCounts(0, _tierCounts);
  const tier0 = getCosmicImpulseTier(0);
  B.active = true;
  B.duration = tier0.duration;
  B.timeLeft = tier0.duration;
  B.speedMult = tier0.speedMult;
  B.ringScale = tier0.ringScale;
  B.phaseYellow = _tierCounts.yellow;
  B.phaseOrange = _tierCounts.orange;
  B.phaseRed = _tierCounts.red;
  B.tierTotal = _tierCounts.total;
  B.phase = 1;
  B.pos.set(0, 11.2, 0);
  B.chuff = 0.1;

  world.visible = false;
  backdrop.visible = false;
  setCosmicEnvironment(true);
  loco.setCosmicContrast(true);
  cosmos.start(tier0);
  cosmos.setPhase(1);
  AudioFX.setBonusMusic(true, 0);

  loco.root.rotation.order = 'YZX';
  loco.root.rotation.set(0, Math.PI / 2, 0);
  loco.root.position.copy(B.pos);
  loco.root.scale.setScalar(0.82);
  loco.root.visible = true;
  loco.setRailOpacity(0.88);
  loco.setBoilerTier(1);
  trainCenter.set(B.pos.x, B.pos.y + 1.8, B.pos.z);

  flash('#9b5cff', 0.45);
  addTrauma(0.32);
  AudioFX.whistle();
  showToast(
    ERAS[0].year,
    isRandom ? LORE_CONFIG.toasts.trainBonusRandomTitle : LORE_CONFIG.toasts.trainBonusStartTitle,
    isRandom ? LORE_CONFIG.toasts.trainBonusRandomSub : LORE_CONFIG.toasts.trainBonusStartSub,
    true,
    true
  );
  updateHUD();
}

export function endTrainBonus(): void {
  const B = G.trainBonus;
  if (!B.active) return;
  const totalLogs = B.logs;
  const totalCredits = B.credits;
  const reachedOverdrive = B.overdrive;

  resetTrainBonusState(B);
  world.visible = true;
  backdrop.visible = true;
  setCosmicEnvironment(false);
  cosmos.stop();
  AudioFX.setBonusMusic(false);

  loco.root.visible = false;
  loco.root.rotation.order = 'XYZ';
  loco.root.rotation.set(0, 0, 0);
  loco.setRailOpacity(0);
  loco.setBoilerTier(0);
  loco.setCosmicContrast(false);
  G.lock.target = null;
  G.lock.p = 0;

  camera.position.copy(CAM_BASE);
  camLook.copy(LOOK_BASE);
  camera.lookAt(camLook);

  if (totalLogs <= 0) {
    showToast(
      ERAS[G.era].year,
      LORE_CONFIG.toasts.trainBonusMissTitle,
      LORE_CONFIG.toasts.trainBonusMissSub,
      true
    );
  } else {
    const tier: 1 | 2 | 3 = reachedOverdrive >= 1 || totalLogs >= 5 ? 3 : totalLogs >= 3 ? 2 : 1;
    const duration = tier === 3 ? 17 : tier === 2 ? 15 : 13;
    const perk =
      tier === 3
        ? LORE_CONFIG.overlayLabels.boilerPerkT3
        : tier === 2
          ? LORE_CONFIG.overlayLabels.boilerPerkT2
          : LORE_CONFIG.overlayLabels.boilerPerkT1;

    G.superBoiler.tier = tier;
    G.superBoiler.duration = duration;
    G.superBoiler.timeLeft = duration;

    if (tier === 3) {
      if (G.lives < G.maxLives) {
        G.lives++;
        popup(trainCenter, LORE_CONFIG.popups.boilerCellRestored, '#fde047', 15, -30);
      } else {
        G.score += 600;
        popup(trainCenter, LORE_CONFIG.popups.boilerCellBonus, '#fde047', 15, -30);
      }
    }

    AudioFX.boilerActivate(tier);
    flash('#ffd08a', 0.45);
    addTrauma(0.3);
    showToast(
      ERAS[G.era].year,
      fmt(LORE_CONFIG.toasts.trainBonusEndTitle, { tier }),
      fmt(LORE_CONFIG.toasts.trainBonusEndSub, {
        logs: totalLogs,
        credits: totalCredits,
        perk,
      })
    );
  }

  G.roundDelay = 0.85;
  G.newspaperTimer = U.rand(9.0, 12.0);
  G.hazardTimer = U.rand(5.0, 7.5);
  G.randomBonusTimer = U.rand(32, 48);
  updateHUD();
}

export function updateTrainBonus(dt: number, rawDt: number): void {
  const B = G.trainBonus;
  if (!B.active) return;

  B.timeLeft -= rawDt;
  if (B.timeLeft <= 0) {
    endTrainBonus();
    return;
  }

  if (B.missFlash > 0) B.missFlash = Math.max(0, B.missFlash - rawDt * 3.8);
  if (B.timeLeft < 3.5) {
    B.clockTickT -= rawDt;
    if (B.clockTickT <= 0) {
      const urgent = B.timeLeft < 1.5;
      B.clockTickT = urgent ? 0.25 : 0.5;
      AudioFX.clockTick(urgent);
    }
  } else {
    B.clockTickT = 0;
  }

  // Viewport-normalized keyboard steering scaled with impulse level alongside mouse/touch
  const keySpdX = viewport.W * (0.52 + Math.min(6, B.overdrive) * 0.065) * rawDt;
  const keySpdY = viewport.H * (0.62 + Math.min(6, B.overdrive) * 0.07) * rawDt;
  if (G.keys.left) G.pointer.x -= keySpdX;
  if (G.keys.right) G.pointer.x += keySpdX;
  if (G.keys.up) G.pointer.y -= keySpdY;
  if (G.keys.down) G.pointer.y += keySpdY;
  G.pointer.x = U.clamp(G.pointer.x, 0, viewport.W);
  G.pointer.y = U.clamp(G.pointer.y, 0, viewport.H);

  const targetX = U.clamp((G.pointer.x / viewport.W - 0.5) * 24, -11.5, 11.5);
  const targetY = U.clamp(11.5 - (G.pointer.y / viewport.H - 0.5) * 14, 5.5, 17.5);

  const tier = getCosmicImpulseTier(B.overdrive);
  const od = B.overdrive > 0;
  const targetSpeed = getCosmicSpeedMult(B.overdrive);
  B.speedMult = U.damp(B.speedMult, targetSpeed, 3.2, rawDt);

  const prevX = B.pos.x;
  const prevY = B.pos.y;
  B.pos.x = U.damp(B.pos.x, targetX, tier.steerDamp, rawDt);
  B.pos.y = U.damp(B.pos.y, targetY, tier.steerDamp, rawDt);

  const invDt = 1 / Math.max(rawDt, 0.001);
  const vx = (B.pos.x - prevX) * invDt;
  const vy = (B.pos.y - prevY) * invDt;
  if (Math.hypot(vx, vy) < 1.2) B.idleTime += rawDt;
  else B.idleTime = 0;

  B.bank = U.damp(B.bank, U.clamp(vx * 0.026, -0.45, 0.45), 10, rawDt);
  B.pitch = U.damp(B.pitch, U.clamp(vy * 0.022, -0.3, 0.3), 10, rawDt);
  const yaw = Math.PI / 2 - U.clamp(vx * 0.012, -0.2, 0.2);

  const bobY =
    B.pos.y + Math.sin(G.t * (od ? Math.min(16, 8 + B.overdrive * 1.8) : 4.5)) * (od ? 0.22 : 0.16);
  loco.root.position.set(B.pos.x, bobY, B.pos.z);
  loco.root.rotation.set(B.bank, yaw, B.pitch);
  loco.root.scale.setScalar(0.82);
  loco.setRailOpacity(od ? 1.0 : 0.88);
  loco.update(dt, 32 * B.speedMult, G.t);
  trainCenter.set(B.pos.x, bobY + 1.8, B.pos.z);

  cosmos.update(
    dt,
    G.t,
    B.pos,
    tier,
    B.speedMult,
    getCosmicRingSpeed(B.overdrive),
    getCosmicSpawnInterval(B.overdrive),
    B.ringScale,
    B.idleTime,
    G.inputMode === 'touch',
    B.fluxReady,
    onCosmicFluxSpawned,
    onCosmicRingHit,
    onCosmicRingMiss
  );

  B.gravFx -= dt;
  if (B.gravFx <= 0) {
    if (od) {
      B.gravFx = Math.max(0.026, 0.036 - Math.min(B.overdrive, 5) * 0.002);
      const exhaustVz = Math.min(68, 28 + Math.max(0, B.speedMult - 1) * 14);
      const side = Math.random() < 0.5 ? -1 : 1;
      // Twin-nozzle lateral/lower plasma plumes that decay before reaching camera lens
      glow.spawn(
        B.pos.x + side * U.rand(0.95, 1.45),
        bobY - U.rand(0.35, 0.85),
        B.pos.z + U.rand(4.2, 5.6),
        side * U.rand(0.4, 1.2),
        U.rand(-0.6, 0.3),
        exhaustVz,
        U.rand(0.18, 0.24),
        U.rand(0.24, 0.44),
        1.65,
        U.rand(0.32, 0.78),
        0.22,
        0,
        1
      );
      glow.spawn(
        B.pos.x - side * U.rand(0.85, 1.25),
        bobY - U.rand(0.25, 0.7),
        B.pos.z + U.rand(4.2, 5.4),
        -side * U.rand(0.3, 0.8),
        U.rand(-0.4, 0.3),
        exhaustVz,
        U.rand(0.18, 0.22),
        U.rand(0.16, 0.28),
        1.85,
        1.15,
        0.42,
        0,
        1
      );
    } else {
      B.gravFx = 0.04;
      glow.spawn(
        B.pos.x + U.rand(-1.2, 1.2),
        bobY - 1.0,
        B.pos.z + U.rand(-3.5, 4.5),
        U.rand(-0.5, 0.5),
        U.rand(-0.8, 0.4),
        18,
        0.45,
        U.rand(0.22, 0.42),
        1.1,
        1.0,
        2.6,
        0,
        1
      );
    }
  }

  B.smoke -= dt;
  if (B.smoke <= 0) {
    B.smoke = od ? 0.045 : 0.045;
    loco.root.updateMatrixWorld(false);
    const stackIdx = Math.random() < 0.5 ? 0 : 1;
    loco.root.localToWorld(_sparkOff.copy(loco.stackOffsets[stackIdx]));
    const sr = od ? 0.95 : B.phase === 3 ? 0.95 : B.phase === 2 ? 0.95 : B.logs >= 1 ? 0.92 : 0.55;
    const sg = od ? 0.36 : B.phase === 3 ? 0.38 : B.phase === 2 ? 0.65 : B.logs >= 1 ? 0.85 : 0.78;
    const sb = od ? 0.2 : B.logs >= 1 ? 0.24 : 0.95;
    smoke.spawn(
      _sparkOff.x,
      _sparkOff.y,
      _sparkOff.z,
      U.rand(-1.2, 1.2),
      U.rand(1.6, 2.8),
      od ? 22 : 18,
      od ? U.rand(0.75, 1.15) : U.rand(1.2, 2.0),
      od ? U.rand(0.55, 0.95) : U.rand(0.8, 1.4),
      sr,
      sg,
      sb,
      od ? 0.24 : 0.25,
      0.4,
      2.0
    );
  }

  B.chuff -= dt;
  if (B.chuff <= 0) {
    B.chuff = Math.max(0.06, 0.22 / B.speedMult);
    AudioFX.chuff(panOf(trainCenter));
  }
}

export function clearWorldFx(): void {
  glow.clear();
  smoke.clear();
  flares.clear();
  rifts.clear();
  lightning.clear();
  wakes.length = 0;
  G.powerups.slice().forEach(removePowerup);
  G.newspaperEntities.slice().forEach(removeNewspaper);
  G.almanacs.slice().forEach(removeAlmanac);
  G.drones.slice().forEach(removeDrone);
  G.inverters.slice().forEach(removeInverter);
  G.newspapers = 0;
  G.paradoxDelay = 0;
  resetTrainBonusState(G.trainBonus);
  world.visible = true;
  backdrop.visible = true;
  setCosmicEnvironment(false);
  resetCosmicPalette();
  cosmos.stop();
  AudioFX.setBonusMusic(false);
  G.superBoiler.tier = 0;
  G.superBoiler.timeLeft = 0;
  G.superBoiler.duration = 0;
  loco.root.visible = false;
  loco.root.rotation.order = 'XYZ';
  loco.root.rotation.set(0, 0, 0);
  loco.setRailOpacity(0);
  loco.setBoilerTier(0);
  loco.setCosmicContrast(false);
  G.popups.length = 0;
}
