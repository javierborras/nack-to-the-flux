import * as THREE from 'three';
import { AudioFX } from '../audio/engine';
import { LORE_CONFIG } from '../config/lore.config';
import { noise1, U, V3 } from '../core/math';
import { PARAMS } from '../core/params';
import { G, MODE, setMode } from '../core/state';
import { vehicle } from '../models/interceptor';
import { loco } from '../models/locomotive';
import { setEraVisuals } from '../render/palette';
import { camera, camLook, viewport } from '../render/renderer';
import { burstAt, flares, lightning } from '../render/vfx';
import { _a, _b, _c, _o, addTrauma, camTmp, flash, lookTmp } from '../sim/camera';
import { car } from '../sim/drivetrain';
import { dischargeFx } from '../sim/systems/InterceptorSystem';
import { clearWorldFx } from '../sim/worldCleanup';
import { $ } from './dom';
import { renderMenu } from './hud';

export const INTRO_ACTS = LORE_CONFIG.introActs;
const ACT_LEN = 2.8;
const INTRO_LEN = ACT_LEN * 4;

const introPos = V3();
const introNext = V3();
const _boltStart = V3();
const _viaductLook = V3();
const _takeoffLook = V3();

function introCarPos(ai: number, p: number, out: THREE.Vector3): THREE.Vector3 {
  if (ai === 0) {
    const e = U.easeInOut(p);
    return out.set(U.lerp(-5, 7, e), 0.9 + 8 * e * e, U.lerp(-2, -24, e));
  }
  if (ai === 1) return out.set(Math.sin(p * 1.4) * 1.6, 9 + Math.sin(p * 7) * 0.18, -20 + p * 2);
  if (ai === 2) {
    const e = U.easeInOut(p);
    return out.set(U.lerp(26, -26, e), 11 + Math.sin(p * Math.PI) * 4, -40 + Math.sin(p * Math.PI) * 14);
  }
  const e = Math.pow(p, 1.7);
  return out.set(Math.sin(p * 3) * 1.4, U.lerp(5, 10.5, Math.pow(p, 1.4)), U.lerp(-95, 30, e));
}

export function startIntro(): void {
  AudioFX.init();
  clearWorldFx();
  G.intro.t = 0;
  G.intro.act = -1;
  G.intro.camAct = -1;
  G.intro.fired = {};
  G.intro.charge = 0;
  car.active = false;
  vehicle.root.visible = true;
  setMode(MODE.INTRO);
}

export function endIntro(): void {
  loco.root.visible = false;
  loco.setRailOpacity(0);
  loco.setBoilerTier(0);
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
  const ai = Math.min(3, Math.floor(t / ACT_LEN));
  const lt = t - ai * ACT_LEN;
  const p = U.clamp(lt / ACT_LEN, 0, 1);

  if (ai !== I.act) {
    I.act = ai;
    const a = INTRO_ACTS[ai];
    $('introBadge').textContent = a.badge;
    $('introText').textContent = a.caption;
    setEraVisuals(a.eraIndex, true);
    if (ai > 0) flash('#000000', 0.9);
  }

  const once = (key: string, fn: () => void): void => {
    if (!I.fired[key]) {
      I.fired[key] = true;
      fn();
    }
  };

  introCarPos(ai, p, introPos);
  let bank = 0;
  if (ai === 1) {
    const yaw = 0.9 - p * 1.2;
    introNext.set(introPos.x + Math.sin(yaw), introPos.y, introPos.z + Math.cos(yaw));
  } else {
    introCarPos(ai, Math.min(1, p + 0.01), introNext);
    if (introNext.distanceToSquared(introPos) < 1e-6) introNext.z += 0.01;
    if (ai === 2) bank = 0.45 * Math.sin(p * Math.PI);
    if (ai === 3) bank = Math.sin(p * 4) * 0.15;
  }
  vehicle.root.position.copy(introPos);
  _o.position.copy(introPos);
  _o.up.set(0, 1, 0);
  _o.lookAt(introNext);
  _o.rotateZ(bank);
  vehicle.root.quaternion.copy(_o.quaternion);

  // Sync flying Chronal Locomotive V-19 during Act III over the canyon viaduct
  if (ai === 2) {
    once('trainAct3', () => {
      loco.root.visible = true;
      loco.root.rotation.set(0, 0, 0);
      loco.root.scale.setScalar(0.88);
      loco.setBoilerTier(0);
      AudioFX.whistle();
    });
    const locoX = U.lerp(-13, 13, p);
    const locoY = 12.4 + Math.sin(p * Math.PI) * 1.5;
    const locoZ = -46;
    loco.root.position.set(locoX, locoY, locoZ);
    loco.setRailOpacity(0.85 * Math.sin(p * Math.PI));
    loco.update(dt, 18, G.t);
  } else {
    loco.root.visible = false;
    loco.setRailOpacity(0);
  }

  let fov = 48;
  if (ai === 0) {
    camTmp.set(-6 + 2 * p, 1.4, 10);
    _takeoffLook.set(0, 1, -6).multiplyScalar(0.4);
    lookTmp.copy(introPos).multiplyScalar(0.6).add(_takeoffLook);
  } else if (ai === 1) {
    const a = -1.1 + p * 1.3;
    camTmp.set(introPos.x + Math.sin(a) * 14, 6 + p * 2, introPos.z + Math.cos(a) * 14);
    lookTmp.copy(introPos);
    fov = 44;
    if (lt >= 0.8) {
      once('bolt', () => {
        lightning.strike(_boltStart.set(introPos.x + 8, 80, introPos.z - 30), introPos, { dist: 0.05 });
        flares.fire(introPos, { width: 40, life: 0.8, intensity: 4.5, color: 0xcfe0ff });
        burstAt(introPos, 70, {
          speed: [3, 12],
          life: [0.3, 0.7],
          size: [0.3, 0.7],
          colors: [
            [2.6, 3, 4],
            [3.5, 3.5, 3.5],
          ],
        });
        addTrauma(0.5);
        I.charge = 1;
      });
    }
  } else if (ai === 2) {
    camTmp.set(U.lerp(8, -8, p), 5, 14);
    _viaductLook.set(0, 11, -76);
    lookTmp.copy(introPos).lerp(_viaductLook, 0.28);
    fov = 46;
  } else {
    camTmp.set(0, 3.2, 22);
    lookTmp.set(introPos.x * 0.6, U.lerp(5, 9, p), Math.min(introPos.z, 12) - 10);
    fov = 46 + p * p * 26;
    if (lt >= 0.7) once('d0', () => dischargeFx(0));
    if (lt >= 1.1) once('d1', () => dischargeFx(1));
    if (lt >= 1.5) once('d2', () => dischargeFx(2));
    if (lt >= 1.85) {
      once('fly', () => {
        AudioFX.flyby();
        addTrauma(0.6);
        flares.fire(introPos, { width: 80, life: 1.0, intensity: 5 });
      });
    }
    I.charge = Math.max(I.charge, U.clamp((lt - 0.5) / 1.2, 0, 1));
  }
  I.charge = Math.max(0, I.charge - dt * (ai === 3 ? 0 : 0.5));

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

  vehicle.update(dt, G.t, { charge: I.charge, thrust: 0.4 + p * 0.5 });
  const mph = [30 + p * 20, 46, 55 + p * 12, 62 + p * 26][ai];
  AudioFX.engine({
    active: true,
    rpm: 1800 + ((mph * 70) % 4200),
    load: 0.7,
    mph,
    pan: U.clamp(introPos.x / 20, -0.8, 0.8),
    ts: 1,
  });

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
