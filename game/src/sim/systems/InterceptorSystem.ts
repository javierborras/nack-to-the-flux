import * as THREE from 'three';
import { AudioFX } from '../../audio/engine';
import { LORE_CONFIG } from '../../config/lore.config';
import { eventBus } from '../../core/eventBus';
import { U, V3 } from '../../core/math';
import { PARAMS, THRESHOLD } from '../../core/params';
import { ERAS, G, unlocked } from '../../core/state';
import { Store } from '../../core/store';
import { vehicle } from '../../models/interceptor';
import { pulseLight } from '../../render/lights';
import { setEraVisuals } from '../../render/palette';
import { gameCam, viewport } from '../../render/renderer';
import { burstAt, flares, glow, lightning, rifts, startWake } from '../../render/vfx';
import { $ } from '../../ui/dom';
import { fmt } from '../../ui/hudStore';
import {
  _a,
  _b,
  _c,
  _d,
  addTrauma,
  flash,
  getCorridorHalfWidth,
  panOf,
  pointFromNDC,
  popup,
  S1,
  toScreen,
} from '../camera';
import { car, GEAR_K, gearFor, GEARS, worldSpeed } from '../drivetrain';
import { newWaypoint, orientCar, relocateReticleOpposite } from '../spatial';
import { spawnPowerup } from './CollectibleSystem';

const _sparkOff = V3();
const _ndc = V3();
const _histPool: THREE.Vector3[] = Array.from({ length: 80 }, () => V3());
let _histPoolUsed = 0;

export function clearCarHist(): void {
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
  eventBus.emit('hud:dirty', undefined);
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
  eventBus.emit('hud:dirty', undefined);
}

export function capture(): void {
  const c = car;
  const margin = THRESHOLD - c.mph;
  const risk = c.mph >= 75 ? 500 : 0;
  const baseEarned = Math.round((150 + Math.floor(margin * 12) + risk) * G.combo);
  const doubleBoiler = G.superBoiler.timeLeft > 0 && G.superBoiler.tier >= 3;
  const boostActive = G.scoreBoost > 0;
  const earned = baseEarned * (doubleBoiler ? 2 : 1) * (boostActive ? 2 : 1);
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
  if (doubleBoiler) popup(c.pos, LORE_CONFIG.popups.boilerDouble, '#ff8c9c', 13, -76);
  if (boostActive) popup(c.pos, LORE_CONFIG.popups.overclockDouble, '#fde047', 13, doubleBoiler ? -96 : -76);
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
  eventBus.emit('hud:dirty', undefined);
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
  eventBus.emit('logbook:dirty', undefined);
}

export function eraJump(): void {
  G.prevEra = G.era;
  G.era = (G.era + 1) % ERAS.length;
  const e = ERAS[G.era];
  setEraVisuals(G.era, false);
  unlockEra(e.id);
  eventBus.emit('toast:show', {
    year: e.year,
    title: fmt(LORE_CONFIG.toasts.eraJumpTitle, { place: e.place, title: e.title }),
    sub: e.event,
  });
  AudioFX.eraJump();
  flash('#dff4ff', 0.85);
  addTrauma(0.35);
  G.fovKick = 6;
  lightning.clear();
  eventBus.emit('hud:dirty', undefined);
}
