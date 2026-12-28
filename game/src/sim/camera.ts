import * as THREE from 'three';
import { noise1, U, V3 } from '../core/math';
import { PARAMS } from '../core/params';
import { ERAS, G } from '../core/state';
import { CAM_BASE, camera, camLook, gameCam, LOOK_BASE, viewport } from '../render/renderer';
import { car } from './drivetrain';

export function getCorridorHalfWidth(y: number, margin = 0): number {
  const lt = ERAS[G.era]?.landmarkType;
  let half: number;
  if (lt === 'commercial_plaza' || lt === 'dystopian_casino' || lt === 'elevated_neon') {
    half = U.lerp(11.0, 13.5, U.clamp((y - 9.5) / 2, 0, 1));
    return Math.max(5, half - margin);
  }
  if (lt === 'canyon_viaduct') {
    half = U.lerp(13.5, 16.0, U.clamp((y - 8.5) / 2, 0, 1));
    return Math.max(6, half - margin);
  }
  half = U.lerp(12.5, 18.5, U.clamp((y - 9.5) / 2, 0, 1));
  return Math.max(6, half - margin);
}

export interface ScreenProjection {
  nx: number;
  ny: number;
  x: number;
  y: number;
  on: boolean;
  d: number;
  r: number;
}

export const _a = V3();
export const _b = V3();
export const _c = V3();
export const _d = V3();
export const _o = new THREE.Object3D();
export const camTmp = V3();
export const lookTmp = V3();

export const S1: ScreenProjection = { nx: 0, ny: 0, x: 0, y: 0, on: false, d: 0, r: 0 };
export const S2: ScreenProjection = { nx: 0, ny: 0, x: 0, y: 0, on: false, d: 0, r: 0 };

export function pointFromNDC(nx: number, ny: number, depth: number, out: THREE.Vector3): THREE.Vector3 {
  _a.set(nx, ny, 0.5).unproject(gameCam).sub(gameCam.position).normalize();
  out.copy(gameCam.position).addScaledVector(_a, depth);
  out.y = U.clamp(out.y, 2.6, 24);
  const maxX = getCorridorHalfWidth(out.y, 1.0);
  out.x = U.clamp(out.x, -maxX, maxX);
  return out;
}

export function toScreen(pos: THREE.Vector3, radius: number, out: ScreenProjection): ScreenProjection {
  _b.copy(pos).project(camera);
  out.nx = _b.x;
  out.ny = _b.y;
  out.x = (_b.x * 0.5 + 0.5) * viewport.W;
  out.y = (-_b.y * 0.5 + 0.5) * viewport.H;
  out.on = _b.z > -1 && _b.z < 1 && Math.abs(_b.x) < 1.1 && Math.abs(_b.y) < 1.1;
  out.d = camera.position.distanceTo(pos);
  out.r =
    ((radius / Math.max(0.1, out.d)) * (viewport.H * 0.5)) /
    Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  return out;
}

export const panOf = (pos: THREE.Vector3): number => {
  toScreen(pos, 1, S2);
  return U.clamp(S2.nx, -1, 1) * 0.8;
};

export const addTrauma = (a: number): void => {
  G.trauma = U.clamp(G.trauma + a * PARAMS.shake * (PARAMS.effectsReduced ? 0.35 : 1), 0, 1);
};

export const flash = (col: string, a: number): void => {
  G.flashCol = col;
  G.flashA = Math.max(G.flashA, PARAMS.effectsReduced ? a * 0.22 : a);
};

export function popup(pos: THREE.Vector3, text: string, color = '#eef2f7', size = 18, dy = 0): void {
  G.popups.push({ pos: pos.clone(), text, color, size, life: 1.3, max: 1.3, dy });
}

export function updatePlayCamera(dt: number): void {
  const t = G.t;
  const motionScale = PARAMS.effectsReduced ? 0.2 : 1;
  const sh = G.trauma * G.trauma * PARAMS.shake * motionScale;
  const base = viewport.W < viewport.H ? 62 : 50;

  if (G.trainBonus.active) {
    const B = G.trainBonus;
    const boost = Math.max(0, B.speedMult - 1);
    const rumble = Math.min(0.28, boost * 0.12) * motionScale;
    camTmp.set(B.pos.x * 0.58, B.pos.y + 4.2, B.pos.z + 18.5 + Math.min(4.2, boost * 2.0));
    camera.position.x =
      U.damp(camera.position.x, camTmp.x, 6, dt) + noise1(t * 25) * (sh * 0.9 + rumble);
    camera.position.y =
      U.damp(camera.position.y, camTmp.y, 6, dt) + noise1(t * 27 + 9) * (sh * 0.9 + rumble);
    camera.position.z = U.damp(camera.position.z, camTmp.z, 6, dt);
    lookTmp.set(B.pos.x * 0.88, B.pos.y + 1.5, B.pos.z - 28);
    camLook.lerp(lookTmp, 1 - Math.exp(-6 * dt));
    camera.lookAt(camLook);
    camera.rotateZ(noise1(t * 19 + 3) * sh * 0.035);
    G.fovKick = U.damp(G.fovKick, 0, 4, dt);
    const cosmicFov = Math.min(86, (viewport.W < viewport.H ? 68 : 58) + Math.min(20, boost * 9) + G.fovKick);
    const nextCosmicFov = U.damp(camera.fov, cosmicFov, 5, dt);
    if (Math.abs(nextCosmicFov - camera.fov) > 1e-4) {
      camera.fov = nextCosmicFov;
      camera.updateProjectionMatrix();
    }
    return;
  }

  const px = G.ret.x / viewport.W - 0.5;
  const py = G.ret.y / viewport.H - 0.5;
  camTmp.set(
    px * 1.6 + noise1(t * 0.35) * 0.14,
    CAM_BASE.y - py * 0.8 + noise1(t * 0.31 + 40) * 0.09,
    CAM_BASE.z
  );
  camera.position.x = U.damp(camera.position.x, camTmp.x, 4, dt) + noise1(t * 25) * sh * 0.9;
  camera.position.y = U.damp(camera.position.y, camTmp.y, 4, dt) + noise1(t * 27 + 9) * sh * 0.9;
  camera.position.z = U.damp(camera.position.z, camTmp.z, 4, dt);
  lookTmp.copy(LOOK_BASE);
  if (car.active) lookTmp.lerp(car.pos, 0.1);
  camLook.lerp(lookTmp, 1 - Math.exp(-3 * dt));
  camera.lookAt(camLook);
  camera.rotateZ(noise1(t * 19 + 3) * sh * 0.035);
  G.fovKick = U.damp(G.fovKick, 0, 4, dt);
  const bonusFov = G.superBoiler.timeLeft > 0 && G.superBoiler.tier >= 3 ? 2 : 0;
  const nextFov = U.damp(
    camera.fov,
    base + car.charge * (car.active ? 6 : 0) - (G.slowMo > 0 ? 4 : 0) + bonusFov + G.fovKick,
    5,
    dt
  );
  if (Math.abs(nextFov - camera.fov) > 1e-4) {
    camera.fov = nextFov;
    camera.updateProjectionMatrix();
  }
}
