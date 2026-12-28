import * as THREE from 'three';
import { U, V3 } from '../core/math';
import { PARAMS } from '../core/params';
import { ERAS, G } from '../core/state';
import { hemi, moon } from './lights';
import { bloomPass, filmPass, renderer, scene } from './renderer';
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

const COSMIC_PAL = {
  skyTop: new THREE.Color(0x02040c),
  skyBot: new THREE.Color(0x0b122b),
  skyBotOd: new THREE.Color(0x1b0b22),
  fog: new THREE.Color(0x060a18),
  fogDensity: 0.0018,
  glow: new THREE.Color(0x3a2470),
  glowOd: new THREE.Color(0x6b1838),
  ambient: new THREE.Color(0x5a78b8),
  ground: new THREE.Color(0x2a1842),
  hemiIntensity: 1.05,
  key: new THREE.Color(0xffdfb0),
  keyOd: new THREE.Color(0xffb8a0),
  moonIntensity: 1.65,
  grade: new THREE.Vector3(0.98, 0.99, 1.04),
} as const;

const _tmpTop = new THREE.Color();
const _tmpBot = new THREE.Color();
const _tmpBotCosmic = new THREE.Color();
const _tmpFog = new THREE.Color();
const _tmpGlow = new THREE.Color();
const _tmpGlowCosmic = new THREE.Color();
const _tmpAmb = new THREE.Color();
const _tmpGnd = new THREE.Color();
const _tmpKey = new THREE.Color();
const _tmpKeyCosmic = new THREE.Color();
const _tmpGrade = new THREE.Vector3();
const _origMoonPos = V3(-40, 80, 10);
const _cosmicMoonPos = V3(26, 38, 22);
const _tmpMoonPos = V3();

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
let pendingEnvEraId = ERAS[0].id;
let skyFlash = 0;
let cosmicBlend = 0;

export function setSkyFlash(v: number): void {
  skyFlash = PARAMS.effectsReduced ? v * 0.25 : v;
}

export function resetCosmicPalette(): void {
  cosmicBlend = 0;
  moon.position.copy(_origMoonPos);
  bloomPass.strength = PARAMS.bloom;
  bloomPass.threshold = 0.98;
  bloomPass.radius = 0.55;
  renderer.toneMappingExposure = PARAMS.exposure;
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
  if (instant) {
    for (let i = 0; i < PAL_KEYS.length; i++) {
      const k = PAL_KEYS[i];
      PAL.cur[k].copy(t[k]);
    }
    Object.assign(PAL.cur, {
      fogDensity: t.fogDensity,
      moon: t.moon,
      rain: t.rain,
      stars: t.stars,
      wet: t.wet,
    });
    PAL.cur.grade.copy(t.grade);
    moon.color.copy(t.stars < 0.05 ? _sunCol : _moonCol);
    rebuildEnv(t, ERAS[idx].id);
    resetCosmicPalette();
    envTimer = -1;
  } else {
    pendingEnvEraId = ERAS[idx].id;
    envTimer = 0.8;
  }
}

export function updatePalette(dt: number, cosmic = false, overdriveK = 0): void {
  const c = PAL.cur;
  const t = PAL.tgt;
  const k = 1 - Math.exp(-2.4 * dt);
  for (let i = 0; i < PAL_KEYS.length; i++) {
    const key = PAL_KEYS[i];
    c[key].lerp(t[key], k);
  }
  c.fogDensity = U.lerp(c.fogDensity, t.fogDensity, k);
  c.moon = U.lerp(c.moon, t.moon, k);
  c.rain = U.lerp(c.rain, t.rain, k);
  c.stars = U.lerp(c.stars, t.stars, k);
  c.wet = U.lerp(c.wet, t.wet, k);
  c.grade.lerp(t.grade, k);
  if (envTimer > 0) {
    envTimer -= dt;
    if (envTimer <= 0) rebuildEnv(t, pendingEnvEraId);
  }

  cosmicBlend = U.damp(cosmicBlend, cosmic ? 1 : 0, cosmic ? 7.5 : 5.0, dt);
  const od = U.clamp(overdriveK, 0, 1);

  _tmpTop.copy(c.skyTop).lerp(COSMIC_PAL.skyTop, cosmicBlend);
  _tmpBotCosmic.copy(COSMIC_PAL.skyBot).lerp(COSMIC_PAL.skyBotOd, od);
  _tmpBot.copy(c.skyBot).lerp(_tmpBotCosmic, cosmicBlend);
  _tmpGlow.copy(c.lamp).multiplyScalar(0.12);
  _tmpGlowCosmic.copy(COSMIC_PAL.glow).lerp(COSMIC_PAL.glowOd, od).multiplyScalar(0.18);
  _tmpGlow.lerp(_tmpGlowCosmic, cosmicBlend);
  _tmpFog.copy(c.fog).lerp(COSMIC_PAL.fog, cosmicBlend);

  skyU.uTop.value.copy(_tmpTop);
  skyU.uBot.value.copy(_tmpBot);
  skyU.uGlow.value.copy(_tmpGlow);
  skyU.uFog.value.copy(_tmpFog);
  skyU.uFlash.value = skyFlash * (1 - cosmicBlend);
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.copy(_tmpFog);
    scene.fog.density = U.lerp(c.fogDensity, COSMIC_PAL.fogDensity, cosmicBlend);
  }
  buildingMat.emissive.copy(c.window);
  bulbMat.color.copy(c.lamp).multiplyScalar(6);
  poolMat.color.copy(c.lamp);
  poolMat.opacity = 0.14 + c.wet * 0.12;
  reflMat.color.copy(c.lamp);
  reflMat.opacity = c.wet * 0.42;
  roadMat.roughness = 1 - c.wet * 0.32;

  _tmpAmb.copy(c.ambient).lerp(COSMIC_PAL.ambient, cosmicBlend);
  _tmpGnd.copy(c.fog).multiplyScalar(0.4).lerp(COSMIC_PAL.ground, cosmicBlend);
  hemi.color.copy(_tmpAmb);
  hemi.groundColor.copy(_tmpGnd);
  hemi.intensity = U.lerp(0.75 + skyFlash * 2.5, COSMIC_PAL.hemiIntensity, cosmicBlend);

  moon.color.lerp(c.stars < 0.05 ? _sunCol : _moonCol, k);
  if (cosmicBlend > 0.001) {
    _tmpKeyCosmic.copy(COSMIC_PAL.key).lerp(COSMIC_PAL.keyOd, od);
    _tmpKey.copy(moon.color).lerp(_tmpKeyCosmic, cosmicBlend);
    moon.color.copy(_tmpKey);
  }
  moon.intensity = U.lerp(c.moon + skyFlash * 4, COSMIC_PAL.moonIntensity, cosmicBlend);
  _tmpMoonPos.copy(_origMoonPos).lerp(_cosmicMoonPos, cosmicBlend);
  moon.position.copy(_tmpMoonPos);

  starsMat.opacity = U.lerp(c.stars, 0.92, cosmicBlend);
  backdropMat.color.setScalar(0.85 + skyFlash * 0.6);
  _tmpGrade.copy(c.grade).lerp(COSMIC_PAL.grade, cosmicBlend);
  (filmPass.uniforms.uGrade.value as THREE.Vector3).copy(_tmpGrade);

  bloomPass.strength = PARAMS.bloom * U.lerp(1.0, 0.62 - od * 0.12, cosmicBlend);
  bloomPass.threshold = U.lerp(0.98, 1.02 + od * 0.08, cosmicBlend);
  bloomPass.radius = U.lerp(0.55, 0.42, cosmicBlend);
  renderer.toneMappingExposure = PARAMS.exposure * U.lerp(1.0, 0.94 - od * 0.06, cosmicBlend);

  const blink = Math.sin(G.t * 2.6) > 0.55 ? 4 : 0.25;
  aviationMat.color.setRGB(blink, blink * 0.15, blink * 0.15);
}
