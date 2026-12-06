import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { AudioFX } from '../audio/engine';
import { U, V3 } from '../core/math';
import { PARAMS } from '../core/params';
import { G, MODE, setMode } from '../core/state';
import { vehicle } from '../models/interceptor';
import { loco } from '../models/locomotive';
import { hemi, moon } from '../render/lights';
import { setEraVisuals } from '../render/palette';
import { bloomPass, camera, canvas, filmPass, renderer, scene } from '../render/renderer';
import { backdrop, type EnvPaletteColors, rebuildEnv, sky, world } from '../render/world';
import { car } from '../sim/drivetrain';
import { clearWorldFx } from '../sim/worldCleanup';
import { $ } from './dom';
import { renderMenu } from './hud';

export type ShowcasePresetId = 'blanco' | 'dia' | 'tarde' | 'amanecer' | 'noche';

interface StudioPreset {
  id: ShowcasePresetId;
  bgHex: number;
  bgBoost: number;
  hemiSky: number;
  hemiGnd: number;
  hemiInt: number;
  keyCol: number;
  keyInt: number;
  keyPos: readonly [number, number, number];
  bloomThresh: number;
  bloomStrength: number;
  exposure: number;
}

const STUDIO_PRESETS: Record<ShowcasePresetId, StudioPreset> = {
  blanco: {
    id: 'blanco',
    bgHex: 0xf4f6f9,
    bgBoost: 1.65,
    hemiSky: 0xffffff,
    hemiGnd: 0xdce4ee,
    hemiInt: 1.25,
    keyCol: 0xffffff,
    keyInt: 1.65,
    keyPos: [10, 14, 12],
    bloomThresh: 2.0,
    bloomStrength: 0.22,
    exposure: 1.0,
  },
  dia: {
    id: 'dia',
    bgHex: 0x7cc9f5,
    bgBoost: 1.15,
    hemiSky: 0xbce6ff,
    hemiGnd: 0x6ea6d4,
    hemiInt: 1.15,
    keyCol: 0xfff5e0,
    keyInt: 1.85,
    keyPos: [14, 18, 10],
    bloomThresh: 1.55,
    bloomStrength: 0.26,
    exposure: 1.0,
  },
  tarde: {
    id: 'tarde',
    bgHex: 0xf2994a,
    bgBoost: 1.08,
    hemiSky: 0xffd099,
    hemiGnd: 0x7a4838,
    hemiInt: 1.05,
    keyCol: 0xffba6b,
    keyInt: 1.9,
    keyPos: [-16, 7, 10],
    bloomThresh: 1.35,
    bloomStrength: 0.38,
    exposure: 1.02,
  },
  amanecer: {
    id: 'amanecer',
    bgHex: 0xc2453c,
    bgBoost: 1.02,
    hemiSky: 0xff927d,
    hemiGnd: 0x3b1822,
    hemiInt: 0.95,
    keyCol: 0xff7b5c,
    keyInt: 1.8,
    keyPos: [16, 5, 10],
    bloomThresh: 1.1,
    bloomStrength: 0.52,
    exposure: 1.02,
  },
  noche: {
    id: 'noche',
    bgHex: 0x05070d,
    bgBoost: 1.0,
    hemiSky: 0x3d5b8c,
    hemiGnd: 0x080c16,
    hemiInt: 0.85,
    keyCol: 0xb8d4ff,
    keyInt: 1.15,
    keyPos: [-12, 16, 12],
    bloomThresh: 0.86,
    bloomStrength: 0.8,
    exposure: 1.05,
  },
};

const _bgColor = new THREE.Color();
const _customColor = new THREE.Color();
const _tmpSky = new THREE.Color();
const _tmpGnd = new THREE.Color();
const _whiteColor = new THREE.Color(0xffffff);
const _offset = V3();
const _spherical = new THREE.Spherical();
const _envPal: EnvPaletteColors = {
  skyTop: new THREE.Color(),
  skyBot: new THREE.Color(),
  fog: new THREE.Color(),
  lamp: new THREE.Color(),
};

const controls = new OrbitControls(camera, canvas);
controls.enabled = false;
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.enablePan = true;
controls.minDistance = 3.8;
controls.maxDistance = 24;
controls.minPolarAngle = 0.08;
controls.maxPolarAngle = Math.PI * 0.92;
controls.autoRotate = false;
controls.autoRotateSpeed = 1.4;

let activePreset: ShowcasePresetId = 'dia';
let customHex: string | null = null;
let autoRotate = false;
let highCharge = false;
let uiBound = false;

function syncShowcaseButtons(): void {
  const bar = document.getElementById('showcaseBar');
  if (!bar) return;
  const presetBtns = bar.querySelectorAll<HTMLButtonElement>('[data-studio-bg]');
  for (let i = 0; i < presetBtns.length; i++) {
    const b = presetBtns[i];
    b.classList.toggle('on', customHex === null && b.dataset.studioBg === activePreset);
  }
  const autoBtn = document.getElementById('showcaseAutoRotBtn');
  if (autoBtn) autoBtn.classList.toggle('on', autoRotate);
  const chargeBtn = document.getElementById('showcaseChargeBtn');
  if (chargeBtn) chargeBtn.classList.toggle('on', highCharge);
}

function applyStudioEnvironment(
  bgHex: number,
  bgBoost: number,
  hemiSky: number,
  hemiGnd: number,
  hemiInt: number,
  keyCol: number,
  keyInt: number,
  keyPos: readonly [number, number, number],
  bloomThresh: number,
  bloomStrength: number,
  exposure: number,
  cacheKey?: string
): void {
  _bgColor.setHex(bgHex).multiplyScalar(bgBoost);
  scene.background = _bgColor;

  hemi.color.setHex(hemiSky);
  hemi.groundColor.setHex(hemiGnd);
  hemi.intensity = hemiInt;

  moon.color.setHex(keyCol);
  moon.intensity = keyInt;
  moon.position.set(keyPos[0], keyPos[1], keyPos[2]);

  bloomPass.threshold = bloomThresh;
  bloomPass.strength = bloomStrength;
  bloomPass.radius = 0.45;
  renderer.toneMappingExposure = exposure;

  _envPal.skyTop.setHex(hemiSky);
  _envPal.skyBot.setHex(bgHex);
  _envPal.fog.setHex(hemiGnd);
  _envPal.lamp.setHex(keyCol);
  rebuildEnv(_envPal, cacheKey);
}

export function applyShowcasePreset(id: ShowcasePresetId): void {
  activePreset = id;
  customHex = null;
  const p = STUDIO_PRESETS[id];
  const picker = document.getElementById('showcaseColorPicker') as HTMLInputElement | null;
  if (picker) picker.value = `#${p.bgHex.toString(16).padStart(6, '0')}`;

  if (G.mode === MODE.SHOWCASE) {
    applyStudioEnvironment(
      p.bgHex,
      p.bgBoost,
      p.hemiSky,
      p.hemiGnd,
      p.hemiInt,
      p.keyCol,
      p.keyInt,
      p.keyPos,
      p.bloomThresh,
      p.bloomStrength,
      p.exposure,
      `studio_${id}`
    );
  }
  syncShowcaseButtons();
}

export function applyShowcaseCustomColor(hexStr: string): void {
  customHex = hexStr;
  _customColor.set(hexStr);
  const bgHex = _customColor.getHex();
  const lum = 0.2126 * _customColor.r + 0.7152 * _customColor.g + 0.0722 * _customColor.b;
  const boost = lum > 0.72 ? 1.55 : lum > 0.35 ? 1.15 : 1.0;

  if (G.mode === MODE.SHOWCASE) {
    const skyCol = _tmpSky.copy(_customColor).lerp(_whiteColor, 0.35).getHex();
    const gndCol = _tmpGnd.copy(_customColor).multiplyScalar(0.55).getHex();
    const keyCol = lum > 0.6 ? 0xffffff : 0xffe8c8;
    applyStudioEnvironment(
      bgHex,
      boost,
      skyCol,
      gndCol,
      0.95 + lum * 0.3,
      keyCol,
      1.35 + lum * 0.35,
      [10, 14, 12],
      0.9 + lum * 0.95,
      0.75 - lum * 0.5,
      1.02
    );
  }
  syncShowcaseButtons();
}

export function resetShowcaseCamera(): void {
  camera.fov = 42;
  camera.updateProjectionMatrix();
  camera.position.set(-5.8, 2.3, 6.4);
  controls.target.set(0, 0.7, 0);
  controls.update();
}

export function initShowcaseUI(): void {
  if (uiBound) return;
  uiBound = true;
  const bar = document.getElementById('showcaseBar');
  if (!bar) return;

  const presetBtns = bar.querySelectorAll<HTMLButtonElement>('[data-studio-bg]');
  for (let i = 0; i < presetBtns.length; i++) {
    presetBtns[i].addEventListener('click', () => {
      const id = presetBtns[i].dataset.studioBg as ShowcasePresetId | undefined;
      if (id && STUDIO_PRESETS[id]) {
        AudioFX.ui();
        applyShowcasePreset(id);
      }
    });
  }

  const picker = document.getElementById('showcaseColorPicker') as HTMLInputElement | null;
  if (picker) {
    picker.addEventListener('input', () => {
      applyShowcaseCustomColor(picker.value);
    });
  }

  document.getElementById('showcaseAutoRotBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    autoRotate = !autoRotate;
    controls.autoRotate = autoRotate;
    syncShowcaseButtons();
  });

  document.getElementById('showcaseChargeBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    highCharge = !highCharge;
    syncShowcaseButtons();
  });

  document.getElementById('showcaseResetCamBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    resetShowcaseCamera();
  });

  document.getElementById('showcaseExitBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    exitShowcase();
  });

  syncShowcaseButtons();
}

export function enterShowcase(): void {
  if (G.mode === MODE.SHOWCASE) return;
  initShowcaseUI();

  G.bootReady = false;
  $('boot').classList.add('out', 'hidden');
  $('toast').classList.remove('show');
  $('drawer').classList.remove('open');
  G.drawerOpen = false;

  clearWorldFx();
  car.active = false;
  car.phase = 'idle';
  loco.root.visible = false;
  AudioFX.setBonusMusic(false);
  G.trauma = 0;
  G.flashA = 0;

  world.visible = false;
  backdrop.visible = false;
  sky.visible = false;
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.density = 0;
  }
  moon.castShadow = false;

  filmPass.uniforms.uVig.value = 0;
  filmPass.uniforms.uGrain.value = 0;
  filmPass.uniforms.uAberr.value = 0;
  (filmPass.uniforms.uGrade.value as THREE.Vector3).set(1, 1, 1);

  vehicle.root.visible = true;
  vehicle.root.scale.setScalar(1);
  vehicle.root.position.set(0, 0.2, 0);
  vehicle.root.rotation.set(0, 0, 0);

  setMode(MODE.SHOWCASE);
  controls.enabled = true;
  controls.autoRotate = autoRotate;

  if (customHex !== null) applyShowcaseCustomColor(customHex);
  else applyShowcasePreset(activePreset);

  resetShowcaseCamera();
}

export function exitShowcase(): void {
  if (G.mode !== MODE.SHOWCASE) return;
  controls.enabled = false;
  scene.background = null;

  world.visible = true;
  backdrop.visible = true;
  sky.visible = true;
  moon.castShadow = PARAMS.quality !== 'baja';

  filmPass.uniforms.uVig.value = 0.55;
  filmPass.uniforms.uGrain.value = PARAMS.grain;
  filmPass.uniforms.uAberr.value = 0.0035;

  setEraVisuals(G.era, true);
  renderMenu('title');
  setMode(MODE.TITLE);
  camera.fov = 44;
  camera.updateProjectionMatrix();
}

export function toggleShowcase(): void {
  if (G.mode === MODE.SHOWCASE) exitShowcase();
  else enterShowcase();
}

export function updateShowcase(dt: number): void {
  const t = G.t;

  // Suspended hover flight pose at origin (zero-GC)
  vehicle.root.position.set(0, 0.2 + Math.sin(t * 2.1) * 0.22, 0);
  vehicle.root.rotation.set(
    Math.cos(t * 1.45) * 0.035,
    Math.sin(t * 0.45) * 0.08,
    Math.sin(t * 1.15) * 0.075
  );

  // Keyboard orbit controls alongside mouse/touch OrbitControls
  const yawDir = (G.keys.left ? -1 : 0) + (G.keys.right ? 1 : 0);
  const pitchDir = (G.keys.up ? -1 : 0) + (G.keys.down ? 1 : 0);
  if (yawDir !== 0 || pitchDir !== 0) {
    _offset.copy(camera.position).sub(controls.target);
    _spherical.setFromVector3(_offset);
    _spherical.theta -= yawDir * 1.8 * dt;
    _spherical.phi = U.clamp(
      _spherical.phi + pitchDir * 1.4 * dt,
      controls.minPolarAngle,
      controls.maxPolarAngle
    );
    _offset.setFromSpherical(_spherical);
    camera.position.copy(controls.target).add(_offset);
  }

  controls.update();

  const charge = highCharge ? 0.92 : 0.14 + Math.max(0, Math.sin(t * 0.8)) * 0.12;
  const thrust = highCharge ? 1.0 : 0.65;
  vehicle.update(dt, t, { charge, thrust, power: 1 });

  AudioFX.engine({
    active: true,
    rpm: highCharge ? 5400 : 1200,
    load: highCharge ? 0.8 : 0.2,
    mph: highCharge ? 86 : 12,
    pan: 0,
    ts: 1,
    vol: 0.22,
  });
}
