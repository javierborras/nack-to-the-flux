import * as THREE from 'three';
import { U } from '../core/math';
import { ERAS, G } from '../core/state';
import { hemi, moon } from './lights';
import { filmPass, scene } from './renderer';
import { BACKDROPS } from './textures';
import {
  aviationMat,
  backdropMat,
  buildingMat,
  bulbMat,
  poolMat,
  rebuildEnv,
  reflMat,
  roadMat,
  setActiveLandscape,
  skyU,
  starsMat,
} from './world';

const _sunCol = new THREE.Color(0xffdfba);
const _moonCol = new THREE.Color(0xb8cfff);

const PAL_KEYS = ['skyTop', 'skyBot', 'fog', 'window', 'lamp', 'ambient'] as const;

interface RuntimePalette {
  skyTop: THREE.Color;
  skyBot: THREE.Color;
  fog: THREE.Color;
  window: THREE.Color;
  lamp: THREE.Color;
  ambient: THREE.Color;
  fogDensity: number;
  moon: number;
  rain: number;
  stars: number;
  wet: number;
  grade: THREE.Vector3;
}

const mkPal = (): RuntimePalette => ({
  skyTop: new THREE.Color(),
  skyBot: new THREE.Color(),
  fog: new THREE.Color(),
  window: new THREE.Color(),
  lamp: new THREE.Color(),
  ambient: new THREE.Color(),
  fogDensity: 0.011,
  moon: 1,
  rain: 0,
  stars: 0,
  wet: 0,
  grade: new THREE.Vector3(1, 1, 1),
});

export const PAL = { cur: mkPal(), tgt: mkPal() };
let envTimer = -1;
let skyFlash = 0;

export function setSkyFlash(v: number): void {
  skyFlash = v;
}

export function setEraVisuals(idx: number, instant: boolean): void {
  const p = ERAS[idx].palette;
  setActiveLandscape(ERAS[idx].landmarkType);
  const t = PAL.tgt;
  PAL_KEYS.forEach((k) => t[k].set(p[k]));
  t.fogDensity = p.fogDensity;
  t.moon = p.moon;
  t.rain = p.rain;
  t.stars = p.stars;
  t.wet = p.wet;
  t.grade.set(...p.grade);
  backdropMat.map = BACKDROPS[idx];
  backdropMat.needsUpdate = true;
  if (instant) {
    PAL_KEYS.forEach((k) => PAL.cur[k].copy(t[k]));
    Object.assign(PAL.cur, {
      fogDensity: t.fogDensity,
      moon: t.moon,
      rain: t.rain,
      stars: t.stars,
      wet: t.wet,
    });
    PAL.cur.grade.copy(t.grade);
    moon.color.copy(t.stars < 0.05 ? _sunCol : _moonCol);
    rebuildEnv(t);
    envTimer = -1;
  } else {
    envTimer = 0.8;
  }
}

export function updatePalette(dt: number): void {
  const c = PAL.cur;
  const t = PAL.tgt;
  const k = 1 - Math.exp(-2.4 * dt);
  PAL_KEYS.forEach((key) => c[key].lerp(t[key], k));
  c.fogDensity = U.lerp(c.fogDensity, t.fogDensity, k);
  c.moon = U.lerp(c.moon, t.moon, k);
  c.rain = U.lerp(c.rain, t.rain, k);
  c.stars = U.lerp(c.stars, t.stars, k);
  c.wet = U.lerp(c.wet, t.wet, k);
  c.grade.lerp(t.grade, k);
  if (envTimer > 0) {
    envTimer -= dt;
    if (envTimer <= 0) rebuildEnv(t);
  }

  skyU.uTop.value.copy(c.skyTop);
  skyU.uBot.value.copy(c.skyBot);
  skyU.uGlow.value.copy(c.lamp).multiplyScalar(0.12);
  skyU.uFog.value.copy(c.fog);
  skyU.uFlash.value = skyFlash;
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.copy(c.fog);
    scene.fog.density = c.fogDensity;
  }
  buildingMat.emissive.copy(c.window);
  bulbMat.color.copy(c.lamp).multiplyScalar(6);
  poolMat.color.copy(c.lamp);
  poolMat.opacity = 0.14 + c.wet * 0.12;
  reflMat.color.copy(c.lamp);
  reflMat.opacity = c.wet * 0.42;
  roadMat.roughness = 1 - c.wet * 0.32;
  hemi.color.copy(c.ambient);
  hemi.groundColor.copy(c.fog).multiplyScalar(0.4);
  hemi.intensity = 0.75 + skyFlash * 2.5;
  moon.color.lerp(c.stars < 0.05 ? _sunCol : _moonCol, k);
  moon.intensity = c.moon + skyFlash * 4;
  starsMat.opacity = c.stars;
  backdropMat.color.setScalar(0.85 + skyFlash * 0.6);
  (filmPass.uniforms.uGrade.value as THREE.Vector3).copy(c.grade);
  const blink = Math.sin(G.t * 2.6) > 0.55 ? 4 : 0.25;
  aviationMat.color.setRGB(blink, blink * 0.15, blink * 0.15);
}
