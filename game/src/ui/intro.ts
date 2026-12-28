import * as THREE from 'three';
import { AudioFX } from '../audio/engine';
import { LORE_CONFIG } from '../config/lore.config';
import { noise1, U, V3 } from '../core/math';
import { PARAMS } from '../core/params';
import { G, MODE, setMode } from '../core/state';
import { vehicle } from '../models/interceptor';
import { loco } from '../models/locomotive';
import { pulseLight } from '../render/lights';
import { setEraVisuals } from '../render/palette';
import { camera, camLook, viewport } from '../render/renderer';
import {
  burstAt,
  flames,
  flares,
  fluxOrb,
  glow,
  jumpBursts,
  lightning,
  rifts,
  smoke,
  startWake,
  wakes,
} from '../render/vfx';
import { _a, _b, _c, _o, addTrauma, camTmp, flash, lookTmp, panOf } from '../sim/camera';
import { car } from '../sim/drivetrain';
import { dischargeFx } from '../sim/systems/InterceptorSystem';
import { clearWorldFx } from '../sim/worldCleanup';
import { $ } from './dom';
import { renderMenu } from './hud';

export const INTRO_ACTS = LORE_CONFIG.introActs;
const ACT_LEN = 2.55;
const ACT_COUNT = INTRO_ACTS.length;
const INTRO_LEN = ACT_LEN * ACT_COUNT;
const VANISH_P = 0.88;

const introPos = V3();
const introNext = V3();
const _tanPos0 = V3();
const _tanPos1 = V3();
const _boltStart = V3();
const _sparkOff = V3();
const _sparkWorld = V3();
const _sparkBack = V3();
const _p0 = V3();
const _p1 = V3();
const _p2 = V3();
const _p3 = V3();
const _vanishPos = V3();
const _vanishDir = V3();
const _entryDir = V3();
const _bumperL = V3();
const _bumperR = V3();
const _orbPos = V3();
const _wheelL = V3();
const _wheelR = V3();
const _carRef = V3();
const _wakePrev = V3();
const _wakeCurr = V3();
const _wakeNext = V3();

function evalCubicBezier(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  p3: THREE.Vector3,
  u: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const m = 1 - u;
  const m2 = m * m;
  const u2 = u * u;
  const b0 = m2 * m;
  const b1 = 3 * m2 * u;
  const b2 = 3 * m * u2;
  const b3 = u2 * u;
  return out.set(
    b0 * p0.x + b1 * p1.x + b2 * p2.x + b3 * p3.x,
    b0 * p0.y + b1 * p1.y + b2 * p2.y + b3 * p3.y,
    b0 * p0.z + b1 * p1.z + b2 * p2.z + b3 * p3.z
  );
}

function introCarPos(ai: number, u: number, out: THREE.Vector3): THREE.Vector3 {
  if (ai === 0) {
    // 1985 Hill Valley: hover takeoff from left-center -> right
    const s = 0.32 * u + 0.68 * Math.pow(u, 1.75);
    return out.set(
      U.lerp(-10.5, 14.5, s),
      2.0 + 7.8 * U.easeInOut(Math.min(1, u * 1.15)) + Math.sin(u * Math.PI) * 0.6,
      U.lerp(-4.0, -14.0, U.easeInOut(u))
    );
  }
  if (ai === 1) {
    // 1955 Night: enter from left -> cruise low across suburban street -> exit right
    const s = u + 0.04 * Math.sin(u * Math.PI * 2);
    return out.set(
      U.lerp(-15.0, 15.0, s),
      U.lerp(7.5, 9.8, U.easeInOut(u)) + Math.sin(u * Math.PI) * 1.2,
      -13.5 - Math.sin(u * Math.PI) * 3.0
    );
  }
  if (ai === 2) {
    // 1955 Storm: enter from left -> lightning strike + barrel-spin -> exit right
    const s = u + 0.06 * Math.sin(u * Math.PI * 2);
    return out.set(
      U.lerp(-14.5, 14.5, s),
      U.lerp(9.8, 11.6, U.easeInOut(u)) + Math.sin(u * Math.PI * 1.5) * 0.65,
      -14.0 - Math.sin(u * Math.PI) * 3.5
    );
  }
  if (ai === 3) {
    // 1885 Old West: enter from left alongside Chronal Locomotive -> loop back to exit left
    return out.set(
      U.lerp(-21.0, -15.5, u) + 26.5 * Math.sin(u * Math.PI),
      11.6 + Math.sin(u * Math.PI) * 3.2,
      -23.0 - 9.0 * Math.cos(u * Math.PI)
    );
  }
  if (ai === 4) {
    // 1985A Biff's Pleasure Paradise: enter from right -> swoop past casino -> exit left
    return out.set(
      U.lerp(15.0, -15.0, u),
      U.lerp(10.8, 9.6, U.easeInOut(u)) + Math.sin(u * Math.PI) * 2.1,
      -16.0 - Math.sin(u * Math.PI) * 4.5
    );
  }
  if (ai === 5) {
    // 2015 Neon Skyway: enter from right -> carve through skyline -> exit right
    return out.set(
      U.lerp(14.5, 15.0, u) - 18.0 * Math.sin(u * Math.PI),
      11.2 + Math.sin(u * Math.PI) * 2.4,
      -18.0 - Math.sin(u * Math.PI) * 7.0
    );
  }
  // 2026 Stabilized Horizon: final sweeping S-curve toward camera -> 88 MPH flyby rupture
  _p0.set(-14.0, 11.4, -18.0);
  _p1.set(9.0, 11.0, -25.0);
  _p2.set(9.5, 8.2, -15.0);
  _p3.set(0.0, 6.2, 18.0);
  return evalCubicBezier(_p0, _p1, _p2, _p3, u, out);
}

function seedFlamePair(p: THREE.Vector3): void {
  flames.spawn(
    p.x + U.rand(-0.1, 0.1),
    p.y + U.rand(-0.06, 0.08),
    p.z + U.rand(-0.1, 0.1),
    U.rand(-0.25, 0.25),
    U.rand(0.9, 2.0),
    U.rand(-0.25, 0.25),
    U.rand(0.45, 0.78),
    U.rand(0.38, 0.62),
    2.3,
    1.95,
    1.0,
    1.0,
    1.3,
    0.3
  );
  flames.spawn(
    p.x + U.rand(-0.12, 0.12),
    p.y + U.rand(-0.06, 0.12),
    p.z + U.rand(-0.12, 0.12),
    U.rand(-0.32, 0.32),
    U.rand(1.2, 2.6),
    U.rand(-0.32, 0.32),
    U.rand(0.55, 0.9),
    U.rand(0.5, 0.78),
    2.0,
    1.15,
    0.14,
    1.15,
    1.2,
    0.35
  );
  flames.spawn(
    p.x + U.rand(-0.12, 0.12),
    p.y + U.rand(-0.05, 0.14),
    p.z + U.rand(-0.12, 0.12),
    U.rand(-0.35, 0.35),
    U.rand(1.4, 2.8),
    U.rand(-0.35, 0.35),
    U.rand(0.6, 0.95),
    U.rand(0.48, 0.76),
    1.5,
    0.38,
    0.03,
    1.25,
    1.15,
    0.4
  );
}

function spawnIntroTwinWakes(ai: number): void {
  const count = 36;
  const leftTrail: THREE.Vector3[] = [];
  const rightTrail: THREE.Vector3[] = [];
  for (let i = 0; i < count; i++) {
    const uCurr = U.lerp(0.36, 1.0, i / (count - 1));
    const uPrev = U.lerp(0.36, 1.0, Math.max(0, i - 1) / (count - 1));
    const uNext = U.lerp(0.36, 1.0, Math.min(count - 1, i + 1) / (count - 1));
    introCarPos(ai, uPrev, _wakePrev);
    introCarPos(ai, uCurr, _wakeCurr);
    introCarPos(ai, uNext, _wakeNext);
    let dx = _wakeNext.x - _wakePrev.x;
    let dz = _wakeNext.z - _wakePrev.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const px = -dz;
    const pz = dx;
    let lx = _wakeCurr.x + px * 1.12;
    let ly = _wakeCurr.y - 0.25;
    let lz = _wakeCurr.z + pz * 1.12;
    let rx = _wakeCurr.x - px * 1.12;
    let ry = _wakeCurr.y - 0.25;
    let rz = _wakeCurr.z - pz * 1.12;
    // Iconic "99" fiery spiral curl at the end of 1955 Storm lightning-spin jump (Act III, ai === 2)
    if (ai === 2 && i >= count - 8) {
      const k = (i - (count - 8)) / 7;
      const ang = k * Math.PI * 1.75;
      const rad = 0.45 + k * 0.95;
      lx += Math.cos(ang) * rad * 0.55;
      ly += Math.sin(ang) * rad;
      rx -= Math.cos(ang) * rad * 0.45;
      ry += Math.sin(ang + 0.65) * rad;
    }
    const lp = new THREE.Vector3(lx, ly, lz);
    const rp = new THREE.Vector3(rx, ry, rz);
    leftTrail.push(lp);
    rightTrail.push(rp);
    seedFlamePair(lp);
    seedFlamePair(rp);
  }
  startWake(leftTrail);
  startWake(rightTrail);
}

export function startIntro(): void {
  AudioFX.init();
  clearWorldFx();
  G.intro.t = 0;
  G.intro.act = -1;
  G.intro.camAct = -1;
  G.intro.fired = {};
  G.intro.charge = 0;
  G.intro.warp = 0;
  G.intro.warpDir = 1;
  car.active = false;
  jumpBursts.clear();
  fluxOrb.hide();
  flames.clear();
  vehicle.root.scale.setScalar(1);
  vehicle.root.visible = true;
  setMode(MODE.INTRO);
}

export function endIntro(): void {
  wakes.length = 0;
  jumpBursts.clear();
  fluxOrb.hide();
  flames.clear();
  rifts.clear();
  lightning.clear();
  loco.root.visible = false;
  loco.setRailOpacity(0);
  loco.setBoilerTier(0);
  vehicle.root.scale.setScalar(1);
  vehicle.root.visible = true;
  G.intro.warp = 0;
  G.intro.warpDir = 1;
  flash('#e0f2fe', 0.7);
  setEraVisuals(G.homeEra, true);
  G.era = G.homeEra;
  renderMenu('title');
  setMode(MODE.TITLE);
  camera.fov = 44;
  camera.updateProjectionMatrix();
}

export function updateIntro(dt: number): void {
  const I = G.intro;
  I.t += dt;
  const t = I.t;
  const ai = Math.min(ACT_COUNT - 1, Math.floor(t / ACT_LEN));
  const lt = t - ai * ACT_LEN;
  const p = U.clamp(lt / ACT_LEN, 0, 1);
  const u = U.clamp(p / VANISH_P, 0, 1);

  if (ai !== I.act) {
    I.act = ai;
    const a = INTRO_ACTS[ai];
    $('introBadge').textContent = a.badge;
    $('introText').textContent = a.caption;
    if (ai > 0) {
      wakes.length = 0;
      jumpBursts.clear();
      fluxOrb.hide();
      flames.clear();
      lightning.clear();
      flares.clear();
      glow.clear();
      smoke.clear();
      setEraVisuals(a.eraIndex, true);
      flash('#dff4ff', 0.82);
      AudioFX.eraJump();
      introCarPos(ai, 0, _vanishPos);
      introCarPos(ai, 0.02, _entryDir);
      _entryDir.sub(_vanishPos).normalize();
      jumpBursts.fire(_vanishPos, _entryDir, { size: 15.5, life: 0.55 });
      flares.fire(_vanishPos, { width: 22, life: 0.18, intensity: 1.8, color: 0x9fe3ff });
      burstAt(_vanishPos, 65, {
        speed: [3, 13],
        life: [0.3, 0.7],
        size: [0.28, 0.72],
        colors: [
          [3.6, 3.8, 4.0],
          [1.6, 2.8, 4.0],
          [0.8, 1.8, 3.8],
        ],
      });
      pulseLight(_vanishPos, 0x9fe3ff, 3000);
      AudioFX.spawn(panOf(_vanishPos));
      addTrauma(0.32);
      I.charge = 1;
    } else {
      setEraVisuals(a.eraIndex, true);
    }
  }

  const once = (key: string, fn: () => void): void => {
    if (!I.fired[key]) {
      I.fired[key] = true;
      fn();
    }
  };

  introCarPos(ai, u, introPos);
  const u0 = Math.min(u, 0.992);
  const u1 = u0 + 0.008;
  introCarPos(ai, u0, _tanPos0);
  introCarPos(ai, u1, _tanPos1);
  introNext.copy(introPos).add(_tanPos1.sub(_tanPos0));

  let bank = 0;
  if (ai === 0) bank = -0.22 * Math.sin(u * Math.PI);
  else if (ai === 1) bank = -0.28 * Math.sin(u * Math.PI);
  else if (ai === 2) bank = 0.18 * Math.sin(u * Math.PI * 2) + (u > 0.85 ? ((u - 0.85) / 0.15) * Math.PI * 1.8 : 0);
  else if (ai === 3) bank = 0.62 * Math.sin(u * Math.PI);
  else if (ai === 4) bank = 0.34 * Math.sin(u * Math.PI);
  else if (ai === 5) bank = -0.42 * Math.sin(u * Math.PI * 2);
  else bank = 0.52 * Math.sin(u * Math.PI);

  vehicle.root.position.copy(introPos);
  _o.position.copy(introPos);
  _o.up.set(0, 1, 0);
  _o.lookAt(introNext);
  _o.rotateZ(bank);
  vehicle.root.quaternion.copy(_o.quaternion);
  vehicle.root.scale.setScalar(1);

  if (ai > 0 && p < 0.015) {
    vehicle.root.visible = false;
  } else if (p < VANISH_P + 0.02) {
    vehicle.root.visible = true;
  } else {
    vehicle.root.visible = false;
  }

  const needsWorld = (ai > 0 && p >= 0.015 && u < 0.24) || (p < VANISH_P && u > 0.6);
  if (needsWorld) vehicle.root.updateMatrixWorld(true);

  // Hover takeoff steam clouds & downward amber thrust sparks in Act I (BTTF II ref)
  if (ai === 0 && u < 0.26) {
    smoke.spawn(
      introPos.x + U.rand(-1.6, 1.6),
      Math.max(0.25, introPos.y - U.rand(0.4, 1.1)),
      introPos.z + U.rand(-1.1, 1.1),
      U.rand(-3.2, 3.2),
      U.rand(0.2, 0.9),
      U.rand(-2.4, 2.4),
      U.rand(0.55, 0.95),
      U.rand(1.0, 1.9),
      0.88,
      0.92,
      0.96,
      0.1,
      1.8,
      1.6
    );
    flames.spawn(
      introPos.x + U.rand(-0.8, 0.8),
      introPos.y - 0.45,
      introPos.z + U.rand(-0.7, 0.7),
      U.rand(-0.9, 0.9),
      U.rand(-4.5, -2.2),
      U.rand(-0.9, 0.9),
      U.rand(0.18, 0.34),
      U.rand(0.32, 0.56),
      2.1,
      1.3,
      0.22,
      0,
      1.4,
      0.2
    );
  }

  // Cryogenic vapor / frost mist trailing off the hull right after time re-entry
  if (ai > 0 && p >= 0.015 && u < 0.24) {
    _sparkOff.set(-2.3, 0.65, U.rand(-0.65, 0.65));
    vehicle.body.localToWorld(_sparkWorld.copy(_sparkOff));
    _sparkBack.copy(introPos).sub(introNext).normalize().multiplyScalar(2.4);
    smoke.spawn(
      _sparkWorld.x,
      _sparkWorld.y,
      _sparkWorld.z,
      _sparkBack.x + U.rand(-0.5, 0.5),
      U.rand(0.5, 1.3),
      _sparkBack.z + U.rand(-0.5, 0.5),
      U.rand(0.7, 1.2),
      U.rand(0.9, 1.6),
      0.84,
      0.93,
      1.0,
      0.2,
      1.1,
      1.4
    );
  }

  // Chronal Locomotive V-19 flying across the 1885 canyon in Act IV (ai === 3)
  if (ai === 3) {
    once('trainAct3', () => {
      loco.root.visible = true;
      loco.root.rotation.set(0, 0, 0);
      loco.root.scale.setScalar(0.88);
      loco.setBoilerTier(0);
      AudioFX.whistle();
    });
    const locoX = U.lerp(-18, 18, p);
    const locoY = 13.5 + Math.sin(p * Math.PI) * 1.4;
    const locoZ = -48;
    loco.root.position.set(locoX, locoY, locoZ);
    loco.setRailOpacity(0.85 * Math.sin(p * Math.PI));
    loco.update(dt, 18, G.t);
  } else {
    loco.root.visible = false;
    loco.setRailOpacity(0);
  }

  // Mid-act signature beats & discharges across all 7 eras
  if (ai === 0) {
    if (u >= 0.7) once('a0_d0', () => dischargeFx(0));
    if (u >= 0.84) once('a0_d1', () => dischargeFx(1));
  } else if (ai === 1) {
    if (u >= 0.72) once('a1_d0', () => dischargeFx(0));
    if (u >= 0.86) once('a1_d2', () => dischargeFx(2));
  } else if (ai === 2) {
    if (u >= 0.4) {
      once('bolt', () => {
        lightning.strike(_boltStart.set(introPos.x + 5, 82, introPos.z - 22), introPos, { dist: 0.05 });
        flares.fire(introPos, { width: 42, life: 0.8, intensity: 4.6, color: 0xcfe0ff });
        burstAt(introPos, 70, {
          speed: [3, 12],
          life: [0.3, 0.7],
          size: [0.3, 0.7],
          colors: [
            [2.6, 3, 4],
            [3.5, 3.5, 3.5],
          ],
        });
        addTrauma(0.55);
        I.charge = 1;
      });
    }
    if (u >= 0.74) once('a2_s1', () => dischargeFx(1));
    if (u >= 0.86) once('a2_s2', () => dischargeFx(2));
  } else if (ai === 3) {
    if (u >= 0.74) once('a3_d0', () => dischargeFx(0));
    if (u >= 0.86) once('a3_d2', () => dischargeFx(2));
  } else if (ai === 4 || ai === 5) {
    if (u >= 0.7) once(`a${ai}_d1`, () => dischargeFx(1));
    if (u >= 0.86) once(`a${ai}_d2`, () => dischargeFx(2));
  } else {
    if (u >= 0.56) once('d0', () => dischargeFx(0));
    if (u >= 0.68) once('d1', () => dischargeFx(1));
    if (u >= 0.78) once('d2', () => dischargeFx(2));
    if (u >= 0.8) {
      once('fly', () => {
        AudioFX.flyby();
        addTrauma(0.6);
        flares.fire(introPos, { width: 24, life: 0.2, intensity: 2.0 });
      });
    }
  }

  // Pre-88 MPH nose plasma orb + live twin wheel fire ignition + sparks
  if (p < VANISH_P) {
    if (u >= 0.62) {
      vehicle.body.localToWorld(_bumperL.set(2.55, 0.38, -0.88));
      vehicle.body.localToWorld(_bumperR.set(2.55, 0.38, 0.88));
      vehicle.body.localToWorld(_orbPos.set(4.35, 0.44, 0));
      fluxOrb.set(_bumperL, _bumperR, _orbPos, U.clamp((u - 0.62) / 0.34, 0, 1), dt);
    } else {
      fluxOrb.hide();
    }

    if (u >= 0.74) {
      vehicle.body.localToWorld(_wheelL.set(-1.65, 0.02, -0.95));
      vehicle.body.localToWorld(_wheelR.set(-1.65, 0.02, 0.95));
      seedFlamePair(_wheelL);
      seedFlamePair(_wheelR);
    }

    if (u > 0.62) {
      I.charge = Math.max(I.charge, U.clamp((u - 0.58) / 0.36, 0, 1));
      if (u >= 0.66) once(`crackle_${ai}`, () => AudioFX.crackle(panOf(introPos)));
      _sparkOff.set(-2.6, 0.45, U.rand(-0.55, 0.55));
      vehicle.body.localToWorld(_sparkWorld.copy(_sparkOff));
      _sparkBack.copy(introPos).sub(introNext).normalize().multiplyScalar(6);
      glow.spawn(
        _sparkWorld.x,
        _sparkWorld.y,
        _sparkWorld.z,
        _sparkBack.x + U.rand(-1.2, 1.2),
        _sparkBack.y + U.rand(-0.8, 1.2),
        _sparkBack.z + U.rand(-1.2, 1.2),
        0.32,
        U.rand(0.22, 0.48),
        Math.random() < 0.55 ? 3.2 : 1.4,
        Math.random() < 0.55 ? 2.5 : 2.8,
        Math.random() < 0.55 ? 1.2 : 3.8,
        0,
        1
      );
    }
  }
  I.charge = Math.max(0, I.charge - dt * (p < VANISH_P && u > 0.58 ? 0 : 0.45));

  // Exact 88 MPH vanish: spiky white-blue starburst + roaring twin fire trails
  if (p >= VANISH_P) {
    once(`vanish_${ai}`, () => {
      fluxOrb.hide();
      introCarPos(ai, 1, _vanishPos);
      introCarPos(ai, 0.98, _vanishDir);
      _vanishDir.subVectors(_vanishPos, _vanishDir).normalize();
      jumpBursts.fire(_vanishPos, _vanishDir, { size: 17.5, life: 0.62 });
      spawnIntroTwinWakes(ai);
      flares.fire(_vanishPos, { width: 22, life: 0.18, intensity: 1.8, color: 0xcfe8ff });
      burstAt(_vanishPos, 85, {
        speed: [4, 15],
        life: [0.35, 0.85],
        size: [0.35, 0.85],
        colors: [
          [3.8, 3.9, 4.0],
          [1.8, 2.9, 4.0],
          [0.8, 1.7, 3.8],
        ],
      });
      pulseLight(_vanishPos, 0xbfe6ff, 4000);
      AudioFX.escape(ai === ACT_COUNT - 1 ? 0 : panOf(_vanishPos));
      addTrauma(ai === ACT_COUNT - 1 ? 0.65 : 0.52);
      flash(ai === ACT_COUNT - 1 ? '#e0f2fe' : '#dff4ff', ai === ACT_COUNT - 1 ? 0.85 : 0.45);
    });
  }

  // Directional warp state for 2D overlay streaks
  if (ai <= 2) I.warpDir = 1;
  else if (ai === 3) I.warpDir = u < 0.3 ? 1 : -1;
  else if (ai === 4) I.warpDir = -1;
  else if (ai === 5) I.warpDir = u < 0.45 ? -1 : 1;
  else I.warpDir = u < 0.3 ? 1 : 0;

  let warp = 0;
  if (ai > 0 && p < 0.16) {
    warp = (1 - p / 0.16) * 0.9;
  }
  if (p > VANISH_P - 0.15 && p < VANISH_P + 0.08) {
    const dep = p <= VANISH_P ? (p - (VANISH_P - 0.15)) / 0.15 : 1 - (p - VANISH_P) / 0.08;
    warp = Math.max(warp, U.clamp(dep, 0, 1));
  }
  I.warp = warp;

  // Responsive desktop + portrait camera framing
  const isPortrait = viewport.W < viewport.H;
  const followCam = isPortrait ? 0.42 : 0.14;
  const followLook = isPortrait ? 0.52 : 0.22;
  _carRef.copy(introPos);

  let fov = isPortrait ? 58 : 46;
  if (ai === 0) {
    camTmp.set(-1.2 + _carRef.x * followCam, 4.6 + p * 1.1, isPortrait ? 18 : 12.5);
    lookTmp.set(_carRef.x * followLook, 6.8 + p * 1.6, -28);
    fov += I.warp * 7;
  } else if (ai === 1 || ai === 2 || ai === 4 || ai === 5) {
    camTmp.set(_carRef.x * followCam, ai === 1 ? 5.2 : 6.0, isPortrait ? 19 : 13.8);
    lookTmp.set(_carRef.x * followLook, ai === 1 ? 8.6 : 10.2, -26);
    fov += I.warp * 7;
  } else if (ai === 3) {
    camTmp.set(_carRef.x * followCam, 6.8, isPortrait ? 20 : 14.5);
    lookTmp.set(_carRef.x * followLook, 12.2, -38);
    fov = (isPortrait ? 58 : 47) + I.warp * 7;
  } else {
    camTmp.set(
      U.lerp(-1.4, 0, p) + _carRef.x * (isPortrait ? 0.28 : 0.08),
      U.lerp(5.2, 3.6, p),
      U.lerp(isPortrait ? 18 : 13.0, isPortrait ? 26 : 23.0, p)
    );
    lookTmp.set(
      _carRef.x * (isPortrait ? 0.45 : 0.28),
      U.lerp(9.6, 7.0, p),
      U.lerp(-22, 4, p)
    );
    fov += p * p * 24 + I.warp * 6;
  }

  const sh = G.trauma * G.trauma * PARAMS.shake;
  camera.position.set(
    camTmp.x + noise1(G.t * 25) * sh * 0.8,
    camTmp.y + noise1(G.t * 27 + 7) * sh * 0.8,
    camTmp.z
  );
  if (ai !== I.camAct) {
    I.camAct = ai;
    camLook.copy(lookTmp);
  }
  camLook.lerp(lookTmp, 1 - Math.exp(-12 * dt));
  camera.lookAt(camLook);
  camera.fov = U.damp(camera.fov, fov, 6, dt);
  camera.updateProjectionMatrix();

  vehicle.update(dt, G.t, { charge: I.charge, thrust: 0.45 + u * 0.55 });
  if (p < VANISH_P) {
    const baseMph = [28, 56, 62, 66, 64, 68, 72][ai] ?? 65;
    const mph = U.lerp(baseMph, 88, Math.pow(u, 1.35));
    AudioFX.engine({
      active: true,
      rpm: 1900 + ((mph * 72) % 4400),
      load: 0.72 + u * 0.28,
      mph,
      pan: panOf(introPos),
      ts: 1,
    });
  } else {
    AudioFX.engine({ active: false });
  }

  if (t >= INTRO_LEN) endIntro();
}

export function updateTitle(dt: number): void {
  const t = G.t;
  vehicle.root.visible = true;
  _a.set(0, 6.2 + Math.sin(t * 1.3) * 0.22, 2);
  vehicle.root.position.copy(_a);
  _o.position.copy(_a);
  _o.up.set(0, 1, 0);
  const yaw = t * 0.25;
  _o.lookAt(_b.set(_a.x + Math.sin(yaw), _a.y, _a.z + Math.cos(yaw)));
  _o.rotateZ(Math.sin(t * 0.8) * 0.04);
  vehicle.root.quaternion.copy(_o.quaternion);
  vehicle.update(dt, t, { charge: 0.08 + Math.max(0, Math.sin(t * 0.5)) * 0.12, thrust: 0.35 });
  const a = Math.sin(t * 0.09) * 0.7 + 0.35;
  camTmp.set(Math.sin(a) * 15, 4.2 + Math.sin(t * 0.2) * 0.6, 2 + Math.cos(a) * 15);
  camera.position.lerp(camTmp, 1 - Math.exp(-2 * dt));
  _b.set(0, 6.6, 2);
  if (viewport.W >= 1000) _b.addScaledVector(_c.set(Math.cos(a), 0, -Math.sin(a)), -5.5);
  camLook.lerp(_b, 1 - Math.exp(-3 * dt));
  camera.lookAt(camLook);
  camera.fov = U.damp(camera.fov, viewport.W < viewport.H ? 60 : 44, 3, dt);
  camera.updateProjectionMatrix();
  AudioFX.engine({ active: true, rpm: 950, load: 0.1, mph: 6, pan: 0, ts: 1, vol: 0.5 });
}
