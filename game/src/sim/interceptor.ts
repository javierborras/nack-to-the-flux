import * as THREE from 'three';
import { AudioFX } from '../audio/engine';
import { LORE_CONFIG } from '../config/lore.config';
import { $, U, V3 } from '../core/math';
import { PARAMS, THRESHOLD } from '../core/params';
import {
  type DroneEntity,
  ERAS,
  G,
  type InverterEntity,
  type PowerupEntity,
  unlocked,
} from '../core/state';
import { Store } from '../core/store';
import { vehicle } from '../models/interceptor';
import { aeroBoardPool, cellPool, dronePool, inverterPool, takeFree } from '../models/items';
import { loco } from '../models/locomotive';
import { pulseLight } from '../render/lights';
import { setEraVisuals } from '../render/palette';
import { camera, gameCam, viewport } from '../render/renderer';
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
export const trainCenter = V3();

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

  G.retOffset.x = targetX - mappedX;
  G.retOffset.y = targetY - mappedY;
  G.ret.x = targetX;
  G.ret.y = targetY;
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
  const type: 'cell' | 'aero' = G.lives < G.maxLives && Math.random() < 0.55 ? 'cell' : 'aero';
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
  AudioFX.hazard();
  addTrauma(0.4);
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
  const droneSpd = 7.5 + Math.min(6, G.catches * 0.45);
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
  AudioFX.inversion();
  addTrauma(0.55);
  flash('#e879f9', 0.32);
  G.inversion = Math.min(7.5, G.inversion + 5.5);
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

  popup(inv.pos, LORE_CONFIG.popups.inversion, '#f0abfc', 14, -26);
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
  const invSpd = 9.2 + Math.min(6.5, G.catches * 0.5);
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
  c.mph = 20 + Math.min(36, prog * 2.4);
  c.gear = gearFor(c.mph);
  c.shift = 0;
  c.rpm = 900 + c.mph * GEARS[c.gear];
  c.A0 = PARAMS.powerBase + Math.min(34, prog * 1.85);
  c.speedMult = 1 + Math.min(1.35, prog * 0.11);
  c.evasion = Math.min(0.95, 0.15 + prog * 0.08);
  c.agility = 1 + Math.min(1.4, prog * 0.1);
  const a = Math.random() * Math.PI * 2;
  c.vel
    .set(Math.cos(a) * 0.5, U.rand(-0.12, 0.12), Math.sin(a))
    .normalize()
    .multiplyScalar(worldSpeed(c.mph, c.speedMult));
  c.hist.length = 0;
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

  if (G.catches >= 2 && G.catches % 3 === 2 && G.powerups.length < 2) spawnPowerup();
  const maxDrones = G.catches >= 4 ? Math.min(2, 1 + Math.floor((G.catches - 4) / 5)) : 0;
  if (G.drones.length < maxDrones) spawnDrone();
  const maxInverters = G.catches >= 2 ? (G.catches >= 8 ? 2 : 1) : 0;
  if (G.inverters.length < maxInverters) spawnInverter();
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
  const trail = c.hist.slice();
  startWake(buildSideTrail(trail, 1.0));
  startWake(buildSideTrail(trail, -1.0));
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
  const earned = Math.round((150 + Math.floor(margin * 12) + risk) * G.combo);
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
  if (G.catches % 6 === 0) G.trainTimer = 2.4;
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
    _ndc.copy(c.pos).project(gameCam);
    if (c.boundT <= 0 && (Math.abs(_ndc.x) > 0.6 || _ndc.y > 0.65 || _ndc.y < -0.45)) {
      c.boundT = 0.4;
      newWaypoint(false);
    }

    _a.copy(c.wp).sub(c.pos).normalize().multiplyScalar(spd);
    _b.copy(_a).sub(c.vel);
    const maxSteer = Math.max(9.5 * c.agility * PARAMS.agility, (spd * spd) / 13);
    if (_b.length() > maxSteer) _b.setLength(maxSteer);
    c.vel.addScaledVector(_b, sdt);
    c.vel.setLength(U.damp(c.vel.length(), spd, 3, sdt));
    c.pos.addScaledVector(c.vel, sdt);

    _ndc.copy(c.pos).project(gameCam);
    if (Math.abs(_ndc.x) > 0.85 || _ndc.y > 0.8 || _ndc.y < -0.6) {
      _ndc.x = U.clamp(_ndc.x, -0.85, 0.85);
      _ndc.y = U.clamp(_ndc.y, -0.6, 0.8);
      c.pos.copy(_ndc).unproject(gameCam);
      c.vel.multiplyScalar(0.85);
      newWaypoint(false);
    }
    const minZ = gameCam.position.z - 60;
    const maxZ = gameCam.position.z - 12;
    if (c.pos.z < minZ || c.pos.z > maxZ) {
      c.pos.z = U.clamp(c.pos.z, minZ, maxZ);
    }
    c.pos.y = Math.max(2.4, c.pos.y);

    c.histT -= dt;
    if (c.histT <= 0) {
      c.histT = 0.03;
      c.hist.unshift(c.pos.clone());
      if (c.hist.length > 42) c.hist.pop();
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
    c.hist.unshift(c.pos.clone());
    if (c.hist.length > 80) c.hist.pop();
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

export function spawnTrain(): void {
  G.train = { x: -80, y: 5.2, z: -30, speed: 17, chuff: 0, smoke: 0, done: false, fade: 0 };
  loco.root.visible = true;
  loco.root.scale.setScalar(1);
  loco.root.position.set(G.train.x, G.train.y, G.train.z);
  loco.rail.position.set(0, G.train.y + 0.1, G.train.z);
  showToast(
    ERAS[0].year,
    LORE_CONFIG.toasts.trainAnomalyTitle,
    fmt(LORE_CONFIG.toasts.trainAnomalySub, { train: LORE_CONFIG.trainName }),
    true
  );
  AudioFX.whistle();
}

export function updateTrain(dt: number, ts: number): void {
  const T = G.train;
  if (!T) {
    if (G.mode !== 'INTRO') loco.railMat.opacity = U.damp(loco.railMat.opacity, 0, 3, dt);
    return;
  }
  T.x += T.speed * dt * ts;
  loco.root.position.set(T.x, T.y + Math.sin(G.t * 9) * 0.03, T.z);
  loco.update(dt * ts, T.speed);
  trainCenter.set(T.x - 1, T.y + 2, T.z);
  loco.railMat.opacity = U.damp(loco.railMat.opacity, T.done ? 0 : 0.55, 3, dt);
  T.smoke -= dt;
  if (T.smoke <= 0 && !T.done) {
    T.smoke = 0.05;
    smoke.spawn(
      T.x + 3.6,
      T.y + 4.8,
      T.z,
      U.rand(-1.5, -0.5),
      U.rand(2, 3.5),
      U.rand(-0.4, 0.4),
      U.rand(2, 3.2),
      U.rand(1.2, 2),
      0.5,
      0.55,
      0.62,
      0.4,
      0.5,
      2.6
    );
  }
  T.chuff -= dt * ts;
  if (T.chuff <= 0 && !T.done) {
    T.chuff = 0.28;
    AudioFX.chuff(U.clamp(T.x / 60, -0.9, 0.9));
  }
  if (T.done) {
    T.fade += dt;
    loco.root.scale.setScalar(Math.max(0.001, 1 - T.fade * 2.5));
    if (T.fade > 0.4) {
      loco.root.visible = false;
      G.train = null;
    }
  } else if (T.x > 85) {
    loco.root.visible = false;
    G.train = null;
  }
}

export function trainCaptured(): void {
  const T = G.train;
  if (!T) return;
  T.done = true;
  G.score += 1000;
  G.stab = Math.min(2, G.stab + 1);
  popup(trainCenter, LORE_CONFIG.popups.trainStabilized, '#ffd08a', 16, -40);
  flares.fire(trainCenter, { width: 50, life: 0.9, intensity: 4, color: 0xffd9a0 });
  burstAt(trainCenter, 80, {
    speed: [3, 12],
    life: [0.4, 0.8],
    size: [0.3, 0.8],
    colors: [
      [3.4, 2.6, 1.2],
      [3, 3, 3],
    ],
  });
  pulseLight(trainCenter, 0xffd9a0, 2500);
  AudioFX.powerup();
  AudioFX.capture(6, panOf(trainCenter));
  addTrauma(0.3);
  updateHUD();
}

export function clearWorldFx(): void {
  glow.clear();
  smoke.clear();
  flares.clear();
  rifts.clear();
  lightning.clear();
  wakes.length = 0;
  G.powerups.slice().forEach(removePowerup);
  G.drones.slice().forEach(removeDrone);
  G.inverters.slice().forEach(removeInverter);
  G.train = null;
  loco.root.visible = false;
  loco.railMat.opacity = 0;
  G.popups.length = 0;
}
