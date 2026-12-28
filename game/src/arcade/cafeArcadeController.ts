import * as THREE from 'three';
import { AudioFX } from '../audio/engine';
import { LORE_CONFIG } from '../config/lore.config';
import { noise1, U, V3 } from '../core/math';
import { PARAMS } from '../core/params';
import { G, MODE, setMode } from '../core/state';
import { vehicle } from '../models/interceptor';
import { loco } from '../models/locomotive';
import { hemi, moon, pulseLight } from '../render/lights';
import { setEraVisuals } from '../render/palette';
import { bloomPass, camera, camLook, canvas, filmPass, renderer, scene, viewport } from '../render/renderer';
import { backdrop, type EnvPaletteColors, rebuildEnv, sky, world } from '../render/world';
import { car } from '../sim/drivetrain';
import { clearWorldFx } from '../sim/worldCleanup';
import { $ } from '../ui/dom';
import { renderMenu } from '../ui/hud';
import { setText } from '../ui/hudStore';
import { createCafe80sScene, type Cafe80sScene } from './cafe80sScene';
import { createMarty3D, type Marty3DModel } from './marty3d';
import {
  isWgSoundPlaying,
  playWgSound,
  preloadWildGunmanSounds,
  setWgSoundMix,
  stopAllWgSounds,
  stopWgSound,
} from './wildGunmanAssets';
import { WG_HEIGHT, WG_MAX_LIVES, WG_TOTAL_ROUNDS, WG_WIDTH, WildGunmanSim } from './wildGunmanSim';

type ArcadeSubState = 'WALK' | 'APPROACH_ZOOM' | 'CABINET' | 'RETREAT_ZOOM';

let cafeScene: Cafe80sScene | null = null;
let marty: Marty3DModel | null = null;
let wgSim: WildGunmanSim | null = null;
let uiBound = false;

let subState: ArcadeSubState = 'WALK';
let zoomT = 0;
const ZOOM_DURATION = 0.78;
let reenterCooldown = 0;

// Marty 3D navigation state
const martyPos = V3(-0.35, 0, 2.55);
let martyYaw = Math.PI;
let hasWalkTarget = false;
const walkTarget = V3(-0.35, 0, 2.55);

// Floating virtual walk joystick ("drag anywhere to walk 360°")
let walkPtrId: number | null = null;
let walkStickActive = false;
let walkDownX = 0;
let walkDownY = 0;
let walkCurX = 0;
let walkCurY = 0;
let walkTravel = 0;
const WALK_STICK_MAX_R = 54;

// Cabinet physical joystick ("palanca") -> CRT sight ("mira")
let aimTargetX = WG_WIDTH * 0.5;
let aimTargetY = 316;
let aimX = WG_WIDTH * 0.5;
let aimY = 316;

let joyTiltX = 0;
let joyTiltY = 0;
let joyImpulseX = 0;
let joyImpulseY = 0;
let joyHoldX = 0;
let joyHoldY = 0;
let joyDragPointerId: number | null = null;

let trackPointerId: number | null = null;
let trackStartX = 0;
let trackStartY = 0;
let trackStartTime = 0;
let trackTravel = 0;
let lastPtrX: number | null = null;
let lastPtrY: number | null = null;

let fireBtnPress = 0;

// Pre-allocated scratch objects (zero-GC hot loop)
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const hitList: THREE.Intersection[] = [];
const camGoal = V3();
const lookGoal = V3();
const projVec = V3();
const shotLightPos = V3(0, 1.32, -3.55);
const _envPal: EnvPaletteColors = {
  // Low indoor radiance so world.ts rebuildEnv (2.2x multiplier) stays balanced without bloom washout
  skyTop: new THREE.Color(0x161d26),
  skyBot: new THREE.Color(0x0c1016),
  fog: new THREE.Color(0x10161d),
  lamp: new THREE.Color(0x242c36),
};
const _bgColor = new THREE.Color(0x141820);

let lastScore = -1;
let lastBest = -1;
let lastRound = -1;
let lastLives = -1;

function ensureArcadeObjects(): void {
  if (!wgSim) {
    wgSim = new WildGunmanSim();
    wgSim.onShotFired = () => {
      fireBtnPress = 1.0;
      pulseLight(shotLightPos, 0xffe4b5, 1.4);
      G.trauma = Math.min(0.35, G.trauma + 0.14);
    };
    wgSim.onOutcomeFx = (outcome) => {
      if (outcome === 'lose' || outcome === 'ammo') {
        G.trauma = Math.min(0.55, G.trauma + 0.28);
      }
    };
  }
  if (!cafeScene) {
    cafeScene = createCafe80sScene(wgSim.texture);
    cafeScene.root.visible = false;
    scene.add(cafeScene.root);
  }
  if (!marty) {
    marty = createMarty3D();
    marty.root.visible = false;
    scene.add(marty.root);
  }
}

function bindArcadeUI(): void {
  if (uiBound) return;
  uiBound = true;
  document.getElementById('arcadeStepBackBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    stepBackFromCabinet();
  });
  document.getElementById('arcadeRestartBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    restartCafeArcade();
  });
  document.getElementById('arcadeExitBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    exitCafeArcade();
  });
}

function syncArcadeHud(force = false): void {
  if (!wgSim) return;
  if (force || lastScore !== wgSim.score) {
    lastScore = wgSim.score;
    setText('arcScore', String(wgSim.score).padStart(6, '0'));
  }
  if (force || lastBest !== wgSim.best) {
    lastBest = wgSim.best;
    setText('arcBest', String(wgSim.best).padStart(6, '0'));
  }
  if (force || lastRound !== wgSim.round) {
    lastRound = wgSim.round;
    setText('arcRound', `${wgSim.round}/${WG_TOTAL_ROUNDS}`);
  }
  if (force || lastLives !== wgSim.lives) {
    lastLives = wgSim.lives;
    let stars = '';
    for (let i = 0; i < WG_MAX_LIVES; i++) stars += i < wgSim.lives ? '★' : '☆';
    setText('arcLives', stars);
  }
  const L = LORE_CONFIG.cafeArcade;
  const inCab = subState === 'CABINET' || subState === 'APPROACH_ZOOM';
  const hint = inCab
    ? G.inputMode === 'touch'
      ? L.cabinetHintTouch
      : L.cabinetHint
    : G.inputMode === 'touch'
      ? L.walkHintTouch
      : L.walkHint;
  setText('arcHint', hint);

  const stepBtn = document.getElementById('arcadeStepBackBtn');
  if (stepBtn) stepBtn.classList.toggle('hidden', !inCab);

  canvas.style.cursor = subState === 'CABINET' ? 'none' : 'pointer';
}

function resetJoystickAndSight(): void {
  aimTargetX = WG_WIDTH * 0.5;
  aimTargetY = 316;
  aimX = aimTargetX;
  aimY = aimTargetY;
  joyTiltX = 0;
  joyTiltY = 0;
  joyImpulseX = 0;
  joyImpulseY = 0;
  joyHoldX = 0;
  joyHoldY = 0;
  joyDragPointerId = null;
  trackPointerId = null;
  lastPtrX = null;
  lastPtrY = null;
}

function getCabinetFov(aspect: number): number {
  return aspect < 0.95 ? 44 : 38;
}

function getWalkFov(aspect: number): number {
  return aspect < 0.85 ? 62 : 50;
}

function computeCabinetCamera(outPos: THREE.Vector3, outLook: THREE.Vector3): void {
  const aspect = viewport.W / Math.max(1, viewport.H);
  const isPortrait = aspect < 0.95;
  const fov = getCabinetFov(aspect);
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));

  // Cabinet front plane z ~= -3.82, width = 0.86m, marquee..deck y in [0.91, 1.84]
  let dist: number;
  let lookY: number;
  if (isPortrait) {
    // Portrait mobile: fit 0.92m horizontal span tightly so cabinet fills ~93% of phone width
    const distH = 0.46 / (tanHalf * Math.max(0.32, aspect));
    const distV = 0.54 / tanHalf;
    dist = Math.max(distV, distH);
    lookY = aspect < 0.65 ? 1.24 : 1.32;
  } else {
    // Landscape desktop/tablet: zoom closer so marquee (1.84) to control deck (0.91) fills viewport
    const distV = 0.475 / tanHalf;
    const distH = 0.49 / (tanHalf * aspect);
    dist = Math.max(distV, distH);
    lookY = 1.375;
  }

  const px = ((aimX / WG_WIDTH) - 0.5) * 0.025;
  const py = (0.5 - (aimY / WG_HEIGHT)) * 0.016;
  outPos.set(px, lookY + py, -3.82 + dist);
  outLook.set(0, lookY, -3.9);
}

function computeWalkCamera(outPos: THREE.Vector3, outLook: THREE.Vector3): void {
  const aspect = viewport.W / Math.max(1, viewport.H);
  const isPortrait = aspect < 0.85;
  const camX = U.clamp(martyPos.x * 0.7, -3.1, 3.1);
  const camZ = U.clamp(martyPos.z + (isPortrait ? 3.7 : 3.15), -0.2, 4.75);
  outPos.set(camX, isPortrait ? 2.2 : 2.08, camZ);
  outLook.set(martyPos.x * 0.45, 1.24, martyPos.z - 2.3);
}

function resolveCollisions(nx: number, nz: number): { x: number; z: number } {
  let x = U.clamp(nx, -4.85, 4.85);
  let z = U.clamp(nz, -4.35, 4.4);
  if (!cafeScene) return { x, z };
  const r = 0.34;
  for (let i = 0; i < cafeScene.colliders.length; i++) {
    const b = cafeScene.colliders[i];
    const cx = U.clamp(x, b.minX, b.maxX);
    const cz = U.clamp(z, b.minZ, b.maxZ);
    const dx = x - cx;
    const dz = z - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq < r * r) {
      const dist = Math.sqrt(distSq);
      if (dist > 1e-4) {
        const push = (r - dist) / dist;
        x += dx * push;
        z += dz * push;
      } else {
        // Inside AABB fallback: push out along shortest axis
        const dLeft = Math.abs(x - b.minX);
        const dRight = Math.abs(b.maxX - x);
        const dFront = Math.abs(b.maxZ - z);
        const dBack = Math.abs(z - b.minZ);
        const m = Math.min(dLeft, dRight, dFront, dBack);
        if (m === dFront) z = b.maxZ + r;
        else if (m === dBack) z = b.minZ - r;
        else if (m === dLeft) x = b.minX - r;
        else x = b.maxX + r;
      }
    }
  }
  return { x, z };
}

function projectWorldToScreen(pos: THREE.Vector3, out: { x: number; y: number }): void {
  projVec.copy(pos).project(camera);
  out.x = (projVec.x * 0.5 + 0.5) * viewport.W;
  out.y = (-projVec.y * 0.5 + 0.5) * viewport.H;
}

function setSubState(next: ArcadeSubState): void {
  subState = next;
  if (next === 'APPROACH_ZOOM') {
    zoomT = 0;
    hasWalkTarget = false;
    walkPtrId = null;
    walkStickActive = false;
    stopWgSound('title');
    preloadWildGunmanSounds();
    resetJoystickAndSight();
  } else if (next === 'CABINET') {
    if (marty) marty.root.visible = false;
    wgSim?.enterAttract();
    wgSim?.setSight(aimX, aimY, true);
  } else if (next === 'RETREAT_ZOOM') {
    zoomT = 0;
    stopAllWgSounds();
    wgSim?.setSight(aimX, aimY, false);
    if (marty) {
      marty.root.visible = true;
      martyPos.set(0, 0, -2.05);
      marty.root.position.copy(martyPos);
      martyYaw = Math.PI;
      marty.root.rotation.y = martyYaw;
    }
    reenterCooldown = 1.25;
  } else if (next === 'WALK') {
    if (marty) marty.root.visible = true;
    wgSim?.enterAttract();
    wgSim?.setSight(aimX, aimY, false);
  }
  syncArcadeHud(true);
}

export function enterCafeArcade(): void {
  if (G.mode === MODE.ARCADE) return;
  AudioFX.init();
  ensureArcadeObjects();
  bindArcadeUI();

  G.bootReady = false;
  $('boot').classList.add('out', 'hidden');
  $('toast').classList.remove('show');
  $('drawer').classList.remove('open');
  G.drawerOpen = false;

  clearWorldFx();
  car.active = false;
  car.phase = 'idle';
  vehicle.root.visible = false;
  loco.root.visible = false;
  AudioFX.engine({ active: false });
  AudioFX.setBonusMusic(false);
  G.trauma = 0;
  G.flashA = 0;

  world.visible = false;
  backdrop.visible = false;
  sky.visible = false;
  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.density = 0;
  }

  // Calibrated balanced indoor lighting (zero HDR bloom washout!)
  scene.background = _bgColor;
  hemi.color.setHex(0xdce8f2);
  hemi.groundColor.setHex(0x2a2e36);
  hemi.intensity = 0.65;
  moon.color.setHex(0xfff0d8);
  moon.intensity = 0.8;
  moon.position.set(-12, 14, 8);
  moon.castShadow = PARAMS.quality !== 'baja';

  bloomPass.threshold = 2.2;
  bloomPass.strength = 0.12;
  bloomPass.radius = 0.35;
  renderer.toneMappingExposure = 0.88;

  filmPass.uniforms.uVig.value = 0.25;
  filmPass.uniforms.uGrain.value = Math.min(PARAMS.grain, 0.01);
  filmPass.uniforms.uAberr.value = 0.0008;
  (filmPass.uniforms.uGrade.value as THREE.Vector3).set(1, 1, 1);

  rebuildEnv(_envPal, 'cafe_80s_v2');

  cafeScene!.root.visible = true;
  marty!.root.visible = true;
  martyPos.set(-0.35, 0, 2.55);
  martyYaw = Math.PI;
  marty!.root.position.copy(martyPos);
  marty!.root.rotation.y = martyYaw;
  hasWalkTarget = false;
  walkPtrId = null;
  walkStickActive = false;
  reenterCooldown = 0;
  fireBtnPress = 0;
  resetJoystickAndSight();

  computeWalkCamera(camGoal, lookGoal);
  camera.position.copy(camGoal);
  camLook.copy(lookGoal);
  camera.lookAt(camLook);
  camera.fov = 50;
  camera.updateProjectionMatrix();

  setMode(MODE.ARCADE);
  setSubState('WALK');
  preloadWildGunmanSounds();
}

export function stepBackFromCabinet(): void {
  if (G.mode !== MODE.ARCADE) return;
  if (subState === 'CABINET' || subState === 'APPROACH_ZOOM') {
    setSubState('RETREAT_ZOOM');
  }
}

export function restartCafeArcade(): void {
  if (G.mode !== MODE.ARCADE || !wgSim) return;
  if (subState === 'WALK' || subState === 'RETREAT_ZOOM') {
    setSubState('APPROACH_ZOOM');
  }
  resetJoystickAndSight();
  wgSim.startNewSeries();
  wgSim.setSight(aimX, aimY, true);
  syncArcadeHud(true);
}

export function exitCafeArcade(): void {
  if (G.mode !== MODE.ARCADE) return;
  stopAllWgSounds();

  if (cafeScene) cafeScene.root.visible = false;
  if (marty) marty.root.visible = false;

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

export function pauseArcadeOnBlur(): void {
  if (G.mode === MODE.ARCADE) {
    walkPtrId = null;
    walkStickActive = false;
    joyDragPointerId = null;
    trackPointerId = null;
    joyHoldX = 0;
    joyHoldY = 0;
    stopAllWgSounds();
  }
}

function projectToNdc(clientX: number, clientY: number): void {
  ndc.x = (clientX / Math.max(1, viewport.W)) * 2 - 1;
  ndc.y = -(clientY / Math.max(1, viewport.H)) * 2 + 1;
}

function fireAtCurrentSight(): void {
  if (!wgSim || subState !== 'CABINET') return;
  fireBtnPress = 1.0;
  wgSim.setSight(aimX, aimY, true);
  wgSim.handleTrigger(aimX, aimY);
  syncArcadeHud();
}

const stickScr = { x: 0, y: 0 };
const fireScr = { x: 0, y: 0 };

export function handleArcadePointerDown(e: PointerEvent): void {
  if (G.mode !== MODE.ARCADE || !cafeScene || !wgSim) return;
  AudioFX.init();
  preloadWildGunmanSounds();

  if (subState === 'WALK') {
    walkPtrId = e.pointerId;
    walkDownX = e.clientX;
    walkDownY = e.clientY;
    walkCurX = e.clientX;
    walkCurY = e.clientY;
    walkTravel = 0;
    walkStickActive = false;
    return;
  }

  if (subState === 'CABINET') {
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;

    // Check screen distance to 3D Joystick Knob & 3D Red Fire Button
    cafeScene.joystickPivot.getWorldPosition(projVec);
    projectWorldToScreen(projVec, stickScr);
    if (Math.hypot(e.clientX - stickScr.x, e.clientY - stickScr.y) <= 58) {
      joyDragPointerId = e.pointerId;
      joyHoldX = U.clamp((e.clientX - stickScr.x) / 36, -1, 1);
      joyHoldY = U.clamp((e.clientY - stickScr.y) / 36, -1, 1);
      return;
    }

    cafeScene.fireButtonMesh.getWorldPosition(projVec);
    projectWorldToScreen(projVec, fireScr);
    if (Math.hypot(e.clientX - fireScr.x, e.clientY - fireScr.y) <= 54) {
      fireAtCurrentSight();
      return;
    }

    if (e.pointerType !== 'touch') {
      fireAtCurrentSight();
    } else {
      trackPointerId = e.pointerId;
      trackStartX = e.clientX;
      trackStartY = e.clientY;
      trackStartTime = e.timeStamp;
      trackTravel = 0;
    }
  }
}

export function handleArcadePointerMove(e: PointerEvent): void {
  if (G.mode !== MODE.ARCADE || !cafeScene) return;

  if (subState === 'WALK') {
    if (e.pointerId === walkPtrId) {
      walkCurX = e.clientX;
      walkCurY = e.clientY;
      walkTravel = Math.hypot(walkCurX - walkDownX, walkCurY - walkDownY);
      if (walkTravel > 12) {
        walkStickActive = true;
        hasWalkTarget = false;
      }
    }
    return;
  }

  if (subState !== 'CABINET') return;

  if (e.pointerId === joyDragPointerId) {
    cafeScene.joystickPivot.getWorldPosition(projVec);
    projectWorldToScreen(projVec, stickScr);
    joyHoldX = U.clamp((e.clientX - stickScr.x) / 36, -1, 1);
    joyHoldY = U.clamp((e.clientY - stickScr.y) / 36, -1, 1);
    return;
  }

  const multi = wgSim?.isMultiOpponentDuel ?? false;

  if (e.pointerType === 'touch') {
    if (e.pointerId !== trackPointerId) return;
    const dx = e.clientX - (lastPtrX ?? e.clientX);
    const dy = e.clientY - (lastPtrY ?? e.clientY);
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;
    trackTravel += Math.hypot(dx, dy);

    const touchMultX = multi ? 1.85 : 1.0;
    const touchMultY = multi ? 1.65 : 1.0;
    aimTargetX = U.clamp(aimTargetX + dx * 1.45 * touchMultX, 24, WG_WIDTH - 24);
    aimTargetY = U.clamp(aimTargetY + dy * 1.35 * touchMultY, 54, WG_HEIGHT - 24);
    joyImpulseX = U.clamp(joyImpulseX + dx * 0.045, -1, 1);
    joyImpulseY = U.clamp(joyImpulseY + dy * 0.045, -1, 1);
    return;
  }

  if (lastPtrX === null || lastPtrY === null) {
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;
    return;
  }
  const dx = e.clientX - lastPtrX;
  const dy = e.clientY - lastPtrY;
  lastPtrX = e.clientX;
  lastPtrY = e.clientY;

  const gainX = WG_WIDTH / Math.max(340, viewport.W * 0.42);
  const gainY = WG_HEIGHT / Math.max(250, viewport.H * 0.44);
  const mouseMultX = multi ? 1.65 : 1.0;
  const mouseMultY = multi ? 1.45 : 1.0;
  aimTargetX = U.clamp(aimTargetX + dx * gainX * mouseMultX, 24, WG_WIDTH - 24);
  aimTargetY = U.clamp(aimTargetY + dy * gainY * mouseMultY, 54, WG_HEIGHT - 24);
  joyImpulseX = U.clamp(joyImpulseX + dx * 0.048, -1, 1);
  joyImpulseY = U.clamp(joyImpulseY + dy * 0.048, -1, 1);
}

export function handleArcadePointerUp(e: PointerEvent): void {
  if (G.mode !== MODE.ARCADE || !cafeScene) return;

  if (e.pointerId === walkPtrId) {
    const wasQuickTap = !walkStickActive && walkTravel <= 12;
    walkPtrId = null;
    walkStickActive = false;

    if (subState === 'WALK' && wasQuickTap) {
      projectToNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(ndc, camera);

      // Clicking directly on the Wild Gunman cabinet targets the mat right in front of it
      hitList.length = 0;
      raycaster.intersectObject(cafeScene.cabinetGroup, true, hitList);
      if (hitList.length > 0) {
        walkTarget.set(0, 0, -2.95);
        hasWalkTarget = true;
        return;
      }

      hitList.length = 0;
      raycaster.intersectObject(cafeScene.floorMesh, false, hitList);
      if (hitList.length > 0) {
        const pt = hitList[0].point;
        walkTarget.set(U.clamp(pt.x, -4.8, 4.8), 0, U.clamp(pt.z, -4.3, 4.4));
        hasWalkTarget = true;
      }
    }
  }

  if (e.pointerId === joyDragPointerId) {
    joyDragPointerId = null;
    joyHoldX = 0;
    joyHoldY = 0;
  }

  if (e.pointerId === trackPointerId) {
    const dtMs = e.timeStamp - trackStartTime;
    const dist = Math.hypot(e.clientX - trackStartX, e.clientY - trackStartY);
    trackPointerId = null;
    if (subState === 'CABINET' && trackTravel < 16 && dist < 16 && dtMs < 320) {
      fireAtCurrentSight();
    }
  }
}

export function handleArcadeKeyDown(e: KeyboardEvent): void {
  if (G.mode !== MODE.ARCADE) return;
  if (e.code === 'Escape') {
    e.preventDefault();
    if (subState === 'CABINET' || subState === 'APPROACH_ZOOM') {
      stepBackFromCabinet();
    } else {
      exitCafeArcade();
    }
  } else if (e.code === 'KeyM') {
    AudioFX.toggleMute();
  } else if (e.code === 'KeyR') {
    restartCafeArcade();
  } else if (subState === 'CABINET' && (e.code === 'ArrowUp' || e.code === 'KeyW')) {
    aimTargetY = 235;
    joyImpulseY = -0.8;
  } else if (subState === 'CABINET' && (e.code === 'ArrowDown' || e.code === 'KeyS')) {
    aimTargetY = 315;
    joyImpulseY = 0.8;
  } else if (subState === 'CABINET' && (e.code === 'Space' || e.code === 'Enter')) {
    e.preventDefault();
    fireAtCurrentSight();
  }
}

export function drawCafeArcadeOverlay(fxc: CanvasRenderingContext2D): void {
  if (G.mode !== MODE.ARCADE || subState !== 'WALK' || !walkStickActive) return;

  fxc.save();
  // Base ring
  fxc.strokeStyle = 'rgba(95, 212, 255, 0.55)';
  fxc.fillStyle = 'rgba(9, 13, 22, 0.35)';
  fxc.lineWidth = 2;
  fxc.beginPath();
  fxc.arc(walkDownX, walkDownY, WALK_STICK_MAX_R, 0, Math.PI * 2);
  fxc.fill();
  fxc.stroke();

  // Clamped knob
  const dx = walkCurX - walkDownX;
  const dy = walkCurY - walkDownY;
  const d = Math.hypot(dx, dy);
  const scale = d > WALK_STICK_MAX_R ? WALK_STICK_MAX_R / d : 1;
  const kx = walkDownX + dx * scale;
  const ky = walkDownY + dy * scale;

  fxc.fillStyle = 'rgba(74, 222, 128, 0.8)';
  fxc.beginPath();
  fxc.arc(kx, ky, 18, 0, Math.PI * 2);
  fxc.fill();
  fxc.restore();
}

export function updateCafeArcade(dt: number): void {
  if (!cafeScene || !marty || !wgSim) return;

  if (reenterCooldown > 0) {
    reenterCooldown = Math.max(0, reenterCooldown - dt);
  }
  if (fireBtnPress > 0) {
    fireBtnPress = Math.max(0, fireBtnPress - dt * 7.5);
  }

  let moveSpeed = 0;

  if (subState === 'WALK') {
    let vx = 0;
    let vz = 0;

    // 1. Optional keyboard support
    const kx = (G.keys.right ? 1 : 0) - (G.keys.left ? 1 : 0);
    const kz = (G.keys.down ? 1 : 0) - (G.keys.up ? 1 : 0);

    if (walkStickActive) {
      const dx = walkCurX - walkDownX;
      const dy = walkCurY - walkDownY;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        const mag = U.clamp(d / WALK_STICK_MAX_R, 0, 1);
        vx = (dx / d) * 3.1 * mag;
        vz = (dy / d) * 3.1 * mag;
      }
    } else if (kx !== 0 || kz !== 0) {
      hasWalkTarget = false;
      const invLen = 1 / Math.hypot(kx, kz);
      vx = kx * invLen * 3.1;
      vz = kz * invLen * 3.1;
    } else if (hasWalkTarget) {
      const dx = walkTarget.x - martyPos.x;
      const dz = walkTarget.z - martyPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.14) {
        hasWalkTarget = false;
      } else {
        const inv = 1 / dist;
        vx = dx * inv * 2.9;
        vz = dz * inv * 2.9;
      }
    }

    moveSpeed = Math.hypot(vx, vz);
    if (moveSpeed > 0.01) {
      const next = resolveCollisions(martyPos.x + vx * dt, martyPos.z + vz * dt);
      martyPos.x = next.x;
      martyPos.z = next.z;

      const targetYaw = Math.atan2(vx, vz);
      let diff = targetYaw - martyYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      martyYaw += diff * (1 - Math.exp(-12 * dt));
    }

    marty.root.position.copy(martyPos);
    marty.root.rotation.y = martyYaw;

    // Muffled attract music growing louder near the arcade
    const distToCab = Math.hypot(martyPos.x, martyPos.z + 3.9);
    const vol = U.clamp(0.42 - distToCab * 0.055, 0.06, 0.34);
    if (!isWgSoundPlaying('title')) {
      playWgSound('title', { loop: true, volume: vol, muffled: true });
    } else {
      setWgSoundMix('title', vol, 1450);
    }

    const aspect = viewport.W / Math.max(1, viewport.H);
    computeWalkCamera(camGoal, lookGoal);
    camera.position.lerp(camGoal, 1 - Math.exp(-7 * dt));
    camLook.lerp(lookGoal, 1 - Math.exp(-9 * dt));
    camera.lookAt(camLook);
    camera.fov = U.damp(camera.fov, getWalkFov(aspect), 6, dt);
    camera.updateProjectionMatrix();

    if (reenterCooldown <= 0 && martyPos.z <= -2.75 && Math.abs(martyPos.x) <= 0.78) {
      setSubState('APPROACH_ZOOM');
    }
  } else if (subState === 'APPROACH_ZOOM') {
    zoomT = Math.min(1, zoomT + dt / ZOOM_DURATION);
    const e = U.easeInOut(zoomT);
    if (zoomT > 0.55) marty.root.visible = false;

    const aspect = viewport.W / Math.max(1, viewport.H);
    computeCabinetCamera(camGoal, lookGoal);
    camera.position.lerp(camGoal, 0.14 + e * 0.36);
    camLook.lerp(lookGoal, 0.16 + e * 0.38);
    camera.lookAt(camLook);
    camera.fov = U.damp(camera.fov, getCabinetFov(aspect), 7, dt);
    camera.updateProjectionMatrix();

    if (zoomT >= 1) {
      setSubState('CABINET');
    }
  } else if (subState === 'CABINET') {
    const multi = wgSim.isMultiOpponentDuel;
    if (joyDragPointerId !== null) {
      const joyMultX = multi ? 1.85 : 1.0;
      const joyMultY = multi ? 1.7 : 1.0;
      aimTargetX = U.clamp(aimTargetX + joyHoldX * 680 * joyMultX * dt, 24, WG_WIDTH - 24);
      aimTargetY = U.clamp(aimTargetY + joyHoldY * 560 * joyMultY * dt, 54, WG_HEIGHT - 24);
    }

    const kbX = (G.keys.right ? 1 : 0) - (G.keys.left ? 1 : 0);
    if (kbX !== 0) {
      aimTargetX = U.clamp(aimTargetX + kbX * (multi ? 1180 : 640) * dt, 24, WG_WIDTH - 24);
      joyImpulseX = U.clamp(kbX * 0.85, -1, 1);
    }

    const spring = Math.exp(-12 * dt);
    joyImpulseX *= spring;
    joyImpulseY *= spring;

    const targetTiltX = joyDragPointerId !== null ? joyHoldX : joyImpulseX;
    const targetTiltY = joyDragPointerId !== null ? joyHoldY : joyImpulseY;
    const tiltK = 1 - Math.exp(-22 * dt);
    joyTiltX += (targetTiltX - joyTiltX) * tiltK;
    joyTiltY += (targetTiltY - joyTiltY) * tiltK;

    const aimRate = multi ? 42 : 28;
    const aimK = 1 - Math.exp(-aimRate * dt);
    aimX += (aimTargetX - aimX) * aimK;
    aimY += (aimTargetY - aimY) * aimK;
    wgSim.setSight(aimX, aimY, true);

    const aspect = viewport.W / Math.max(1, viewport.H);
    computeCabinetCamera(camGoal, lookGoal);
    const sh = G.trauma * G.trauma * 0.035;
    camGoal.x += noise1(G.t * 31) * sh;
    camGoal.y += noise1(G.t * 37 + 5) * sh;
    camera.position.lerp(camGoal, 1 - Math.exp(-10 * dt));
    camLook.lerp(lookGoal, 1 - Math.exp(-12 * dt));
    camera.lookAt(camLook);
    camera.fov = U.damp(camera.fov, getCabinetFov(aspect), 8, dt);
    camera.updateProjectionMatrix();
  } else if (subState === 'RETREAT_ZOOM') {
    zoomT = Math.min(1, zoomT + dt / 0.65);
    const aspect = viewport.W / Math.max(1, viewport.H);
    computeWalkCamera(camGoal, lookGoal);
    camera.position.lerp(camGoal, 1 - Math.exp(-8 * dt));
    camLook.lerp(lookGoal, 1 - Math.exp(-9 * dt));
    camera.lookAt(camLook);
    camera.fov = U.damp(camera.fov, getWalkFov(aspect), 7, dt);
    camera.updateProjectionMatrix();

    if (zoomT >= 1) {
      setSubState('WALK');
    }
  }

  marty.update(dt, moveSpeed, G.t);
  const inCab = subState === 'CABINET' || subState === 'APPROACH_ZOOM';
  cafeScene.update(dt, G.t, inCab, joyTiltX, joyTiltY, fireBtnPress);
  wgSim.update(dt);
  syncArcadeHud();
}
