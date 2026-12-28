import * as THREE from 'three';
import { AudioFX } from '../audio/engine';
import { LORE_CONFIG } from '../config/lore.config';
import { noise1, U, V3 } from '../core/math';
import { PARAMS } from '../core/params';
import { G, MODE, setMode } from '../core/state';
import { vehicle } from '../models/interceptor';
import { loco } from '../models/locomotive';
import { hemi, moon } from '../render/lights';
import { setEraVisuals } from '../render/palette';
import { bloomPass, camera, camLook, filmPass, renderer, scene, viewport } from '../render/renderer';
import { flames, flares, smoke } from '../render/vfx';
import { backdrop, skyU, starsMat, world } from '../render/world';
import { panOf } from '../sim/camera';
import { clearWorldFx } from '../sim/worldCleanup';
import { fmt, setText } from '../ui/hudStore';
import { renderMenu } from '../ui/hud';
import {
  getVoyageGroundHeight,
  VOYAGE_LANDMARKS,
  VOYAGE_SANDBOX_PALETTE,
  VOYAGE_WORLD_LIMIT,
  voyageWorld,
} from './voyageWorld';

export type VoyageControlKey = 'climb' | 'descend' | 'brake' | 'boost';

const _skyTop = new THREE.Color();
const _skyBot = new THREE.Color();
const _skyFog = new THREE.Color();
const _skyGlow = new THREE.Color();
const _ambCol = new THREE.Color();
const _vPos = V3();
const _vLook = V3();
const _camTarget = V3();
const _lookTarget = V3();

let posX = 0;
let posY = 0;
let posZ = 60;
let velX = 0;
let velY = 0;
let velZ = 0;
let yaw = 0; // 0 = North (-Z)
let pitch = 0;
let roll = 0;
let forwardSpeed = 0; // signed m/s along facing direction
let flightMode = false;
let hoverBlend = 0; // 0 = road wheels, 1 = hover flight
let wheelSpin = 0;
let mph = 0;
let chargeLevel = 0;
let mrFusionCharge = 0; // 0..100 required to take off
let mrFusionWarnT = 0;
let statusMsg = '';
let statusTimer = 0;
let hudSyncT = 0;

// Hold states from keyboard & HUD touch buttons
const ctrl = {
  climb: false,
  descend: false,
  brake: false,
  boost: false,
};

// Dual-zone touch controls (left = speed/throttle, right = steering & 3D flight) + mouse fallback
let leftPtrId: number | null = null;
let leftOriginX = 0;
let leftOriginY = 0;
let leftCurY = 0;

let rightPtrId: number | null = null;
let rightOriginX = 0;
let rightOriginY = 0;
let rightCurX = 0;
let rightCurY = 0;

let mousePtrId: number | null = null;
let mouseDragActive = false;
let mouseOriginX = 0;
let mouseOriginY = 0;
let mouseCurX = 0;
let mouseCurY = 0;
let prevTouchMode = false;

function clearAllControls(): void {
  ctrl.climb = false;
  ctrl.descend = false;
  ctrl.brake = false;
  ctrl.boost = false;
  leftPtrId = null;
  rightPtrId = null;
  mousePtrId = null;
  mouseDragActive = false;
}

function showVoyageStatus(msg: string, dur = 2.0): void {
  statusMsg = msg;
  statusTimer = dur;
}

function notifyNeedMrFusion(): void {
  if (mrFusionWarnT <= 0.1) {
    AudioFX.steamLeak(0);
  }
  mrFusionWarnT = 0.85;
  showVoyageStatus(LORE_CONFIG.voyage.fusionNeedMsg, 2.1);
  syncVoyageHud(true);
}

function getHeadingLabel(): string {
  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);
  const deg = (Math.atan2(fwdX, -fwdZ) * 180) / Math.PI;
  const norm = ((deg % 360) + 360) % 360;
  return LORE_CONFIG.voyage.compassLabels[Math.round(norm / 45) % 8];
}

function applySandboxPalette(dt: number, instant: boolean): void {
  const pal = VOYAGE_SANDBOX_PALETTE;
  _skyTop.setHex(pal.skyTop);
  _skyBot.setHex(pal.skyBot);
  _skyFog.setHex(pal.fog);
  _ambCol.setHex(pal.ambient);
  _skyGlow.copy(_skyBot).multiplyScalar(0.32);

  const k = instant ? 1 : 1 - Math.exp(-3.5 * dt);
  skyU.uTop.value.lerp(_skyTop, k);
  skyU.uBot.value.lerp(_skyBot, k);
  skyU.uGlow.value.lerp(_skyGlow, k);
  skyU.uFog.value.lerp(_skyFog, k);
  skyU.uFlash.value = 0;

  if (scene.fog instanceof THREE.FogExp2) {
    scene.fog.color.lerp(_skyFog, k);
    scene.fog.density = U.lerp(scene.fog.density, pal.fogDensity, k);
  }
  hemi.color.lerp(_ambCol, k);
  hemi.groundColor.lerp(_skyFog, k);
  hemi.intensity = 1.05;
  moon.intensity = 1.35;
  starsMat.opacity = U.lerp(starsMat.opacity, pal.stars, k);
  (filmPass.uniforms.uGrade.value as THREE.Vector3).set(1, 1, 1);
}

function syncVoyageHud(force = false): void {
  if (!force && hudSyncT > 0) return;
  hudSyncT = 0.08;
  const cfg = LORE_CONFIG.voyage;
  const pct = Math.round(mrFusionCharge);
  const ready = mrFusionCharge >= 100;
  const lowWarn = mrFusionWarnT > 0 || (flightMode && mrFusionCharge < 20);

  setText('voyageMode', flightMode ? cfg.modeFlight : cfg.modeGround);
  setText('voyageSpeed', `${String(Math.round(Math.abs(mph))).padStart(2, '0')} ${LORE_CONFIG.hudLabels.speedUnit}`);
  setText('voyageAlt', `${Math.max(0, Math.round(posY))} ${cfg.altUnit}`);
  setText('voyageHeading', getHeadingLabel());
  setText('voyageFusion', `${pct}%`);
  setText('voyageHint', G.inputMode === 'touch' ? cfg.hintTouch : cfg.hint);

  const fusionBar = document.getElementById('voyageFusionBar');
  if (fusionBar) {
    fusionBar.style.width = `${U.clamp(mrFusionCharge, 0, 100)}%`;
    fusionBar.classList.toggle('ready', ready);
    fusionBar.classList.toggle('warn', lowWarn);
  }

  const topToggleLabel = flightMode
    ? cfg.toggleLandBtn
    : ready
      ? cfg.toggleFlightBtn
      : fmt(cfg.toggleChargePrefix, { pct });
  setText('voyageToggleBtn', topToggleLabel);

  const padTakeoffLabel = flightMode
    ? cfg.landBtn
    : ready
      ? cfg.takeoffReady
      : fmt(cfg.takeoffChargePrefix, { pct });
  setText('voyTakeoffBtn', padTakeoffLabel);

  const syncTakeoffClasses = (btn: HTMLElement | null): void => {
    if (!btn) return;
    btn.classList.toggle('flying', flightMode);
    btn.classList.toggle('ready', !flightMode && ready);
    btn.classList.toggle('locked', !flightMode && !ready);
    btn.classList.toggle('warn', mrFusionWarnT > 0 && !flightMode && !ready);
  };
  syncTakeoffClasses(document.getElementById('voyageToggleBtn'));
  syncTakeoffClasses(document.getElementById('voyTakeoffBtn'));
}

function spawnTakeoffFx(): void {
  for (let i = 0; i < 14; i++) {
    smoke.spawn(
      posX + U.rand(-1.5, 1.5),
      posY + U.rand(0.1, 0.5),
      posZ + U.rand(-1.5, 1.5),
      U.rand(-3.5, 3.5),
      U.rand(0.2, 1.0),
      U.rand(-3.5, 3.5),
      U.rand(0.45, 0.8),
      U.rand(0.9, 1.6),
      0.86,
      0.92,
      0.98,
      0.1,
      1.6,
      1.4
    );
  }
  _vPos.set(posX, posY + 0.5, posZ);
  flares.fire(_vPos, { width: 14, life: 0.25, intensity: 1.8, color: 0x7fe0ff });
}

export function setVoyageControl(key: VoyageControlKey, active: boolean): void {
  ctrl[key] = active;
}

export function toggleVoyageFlightMode(): void {
  if (G.mode !== MODE.VOYAGE) return;
  if (!flightMode) {
    if (mrFusionCharge < 100) {
      notifyNeedMrFusion();
      return;
    }
    const groundH = getVoyageGroundHeight(posX, posZ, posY);
    flightMode = true;
    if (velY < 4.5) velY = 7.2;
    posY = Math.max(posY, groundH + 0.35);
    spawnTakeoffFx();
    AudioFX.superLog(2, 1, panOf(_vPos.set(posX, posY, posZ)));
  } else {
    flightMode = false;
    AudioFX.ui();
  }
  syncVoyageHud(true);
}

export function enterVoyageMode(): void {
  AudioFX.init();
  clearWorldFx();
  clearAllControls();
  world.visible = false;
  backdrop.visible = false;
  loco.root.visible = false;

  posX = 0;
  posY = 0;
  posZ = 60;
  velX = 0;
  velY = 0;
  velZ = 0;
  yaw = 0;
  pitch = 0;
  roll = 0;
  forwardSpeed = 0;
  flightMode = false;
  hoverBlend = 0;
  wheelSpin = 0;
  mph = 0;
  chargeLevel = 0;
  mrFusionCharge = 0;
  mrFusionWarnT = 0;
  statusMsg = '';
  statusTimer = 0;
  hudSyncT = 0;

  voyageWorld.reset();
  voyageWorld.show();
  applySandboxPalette(0.1, true);
  bloomPass.strength = PARAMS.bloom * 0.85;
  renderer.toneMappingExposure = PARAMS.exposure;

  vehicle.root.visible = true;
  vehicle.root.scale.setScalar(1);
  vehicle.root.position.set(posX, posY, posZ);
  vehicle.root.lookAt(posX, posY, posZ - 14);

  camera.position.set(0, 4.2, posZ + 12.5);
  camLook.set(0, 1.4, posZ - 12);
  camera.lookAt(camLook);
  camera.fov = viewport.W < viewport.H ? 62 : 52;
  camera.updateProjectionMatrix();

  setMode(MODE.VOYAGE);
  syncVoyageHud(true);
  AudioFX.setBonusMusic(false);
}

export function restartVoyage(): void {
  enterVoyageMode();
}

export function exitVoyageMode(): void {
  clearAllControls();
  voyageWorld.hide();
  voyageWorld.reset();
  clearWorldFx();
  AudioFX.engine({ active: false });
  world.visible = true;
  backdrop.visible = true;
  setEraVisuals(G.homeEra, true);
  G.era = G.homeEra;
  camera.fov = 44;
  camera.updateProjectionMatrix();
  renderMenu('title');
  setMode(MODE.TITLE);
}

export function updateVoyage(dt: number): void {
  applySandboxPalette(dt, false);
  if (hudSyncT > 0) hudSyncT -= dt;
  if (mrFusionWarnT > 0) mrFusionWarnT = Math.max(0, mrFusionWarnT - dt);
  if (statusTimer > 0) statusTimer = Math.max(0, statusTimer - dt);

  // Combine keyboard axes + dual-zone touch sticks + mouse fallback
  let steerInput = (G.keys.left ? 1 : 0) - (G.keys.right ? 1 : 0); // +1 left, -1 right
  let throttleInput = (G.keys.up ? 1 : 0) - (G.keys.down ? 1 : 0); // +1 forward, -1 reverse
  let vertInput = (ctrl.climb ? 1 : 0) - (ctrl.descend ? 1 : 0);
  let stickBoost = false;

  if (leftPtrId !== null) {
    const ly = U.clamp((leftOriginY - leftCurY) / 76, -1, 1); // drag up -> positive throttle
    if (Math.abs(ly) > 0.08) throttleInput = ly;
    if (ly > 0.82) stickBoost = true;
  }

  if (rightPtrId !== null) {
    const rx = U.clamp((rightOriginX - rightCurX) / 72, -1, 1); // drag left -> positive steer
    const ry = U.clamp((rightOriginY - rightCurY) / 72, -1, 1); // drag up -> climb in flight
    if (Math.abs(rx) > 0.08) steerInput = rx;
    if (flightMode) {
      if (Math.abs(ry) > 0.1) vertInput = U.clamp(vertInput + ry, -1, 1);
    } else if (ry > 0.72 && mrFusionCharge >= 100) {
      vertInput = 1;
    }
  }

  if (mouseDragActive) {
    const jx = U.clamp((mouseOriginX - mouseCurX) / 72, -1, 1);
    const jy = U.clamp((mouseOriginY - mouseCurY) / 72, -1, 1);
    if (Math.abs(jx) > 0.08) steerInput = jx;
    if (Math.abs(jy) > 0.08) throttleInput = jy;
  }

  const boosting = ctrl.boost || stickBoost;
  const braking = ctrl.brake;

  // Transition between Road Wheels (0) and Folded Hover Thrusters (1)
  hoverBlend = U.damp(hoverBlend, flightMode ? 1 : 0, 8.5, dt);

  // Speed factor slows steering slightly when stationary or helps tight 360 turns when moving
  const absSpd = Math.abs(forwardSpeed);
  const turnSpeed = flightMode
    ? 2.15
    : absSpd > 0.8
      ? (1.55 + Math.min(0.65, absSpd * 0.02)) * (forwardSpeed >= -0.2 ? 1 : -1)
      : 1.05;
  yaw += steerInput * turnSpeed * dt;

  const fwdX = -Math.sin(yaw);
  const fwdZ = -Math.cos(yaw);

  const groundH = getVoyageGroundHeight(posX, posZ, posY);

  if (!flightMode) {
    // ================= GROUND DRIVE MODE =================
    const maxFwd = boosting ? 54 : 44; // ~88 MPH normal, ~105 MPH boost
    const maxRev = -12;
    if (braking) {
      forwardSpeed = U.damp(forwardSpeed, 0, 7.5, dt);
    } else if (throttleInput > 0.05) {
      const accel = (boosting ? 36 : 24) * throttleInput;
      forwardSpeed = Math.min(maxFwd, forwardSpeed + accel * dt);
    } else if (throttleInput < -0.05) {
      if (forwardSpeed > 1.2) {
        forwardSpeed = Math.max(0, forwardSpeed + throttleInput * 38 * dt);
      } else {
        forwardSpeed = Math.max(maxRev, forwardSpeed + throttleInput * 14 * dt);
      }
    } else {
      forwardSpeed = U.damp(forwardSpeed, 0, 2.2, dt);
    }

    // Tire velocity follows car heading tightly (lateral grip)
    const targetVx = fwdX * forwardSpeed;
    const targetVz = fwdZ * forwardSpeed;
    velX = U.damp(velX, targetVx, 11, dt);
    velZ = U.damp(velZ, targetVz, 11, dt);
    posX += velX * dt;
    posZ += velZ * dt;

    const nextGround = getVoyageGroundHeight(posX, posZ, posY + 0.6);
    if (posY > nextGround + 0.25) {
      // Airborne (e.g., launched off West stunt ramp lip)
      velY -= 22 * dt;
      posY += velY * dt;
      if (posY > nextGround + 1.8 && forwardSpeed > 18 && mrFusionCharge >= 100) {
        // High-speed ramp launch automatically unfolds hover mode when Mr. Fusion is charged
        flightMode = true;
        spawnTakeoffFx();
        syncVoyageHud(true);
      } else if (posY <= nextGround) {
        posY = nextGround;
        velY = 0;
      }
    } else {
      posY = nextGround;
      velY = 0;
    }

    // Road pitch follows West stunt ramp slope when climbing/descending
    let rampPitch = 0;
    if (posX >= -150 && posX <= -110 && Math.abs(posZ) <= 10.2 && posY <= 10.6) {
      rampPitch = -fwdX * 0.24;
    }
    pitch = U.damp(pitch, rampPitch, 10, dt);
    roll = U.damp(roll, -steerInput * Math.min(0.12, absSpd * 0.004), 8, dt);
    wheelSpin = (forwardSpeed / 0.4) * dt;

    // Charge Mr. Fusion passively while driving on ground + collecting capsules
    if (absSpd > 3 && mrFusionCharge < 100) {
      const prev = mrFusionCharge;
      const passiveRate = (absSpd / 44) * (boosting ? 22 : 13);
      mrFusionCharge = Math.min(100, mrFusionCharge + passiveRate * dt);
      if (prev < 100 && mrFusionCharge >= 100) {
        AudioFX.locked();
        showVoyageStatus(LORE_CONFIG.voyage.fusionReadyMsg, 2.4);
        syncVoyageHud(true);
      }
    }

    const picked = voyageWorld.collectMrFusionPickup(posX, posY, posZ);
    if (picked) {
      const prev = mrFusionCharge;
      mrFusionCharge = Math.min(100, mrFusionCharge + picked.amount);
      flares.fire(_vPos.set(picked.x, picked.y, picked.z), { width: 10, life: 0.24, intensity: 1.5, color: 0x4ade80 });
      AudioFX.powerup();
      if (prev < 100 && mrFusionCharge >= 100) {
        AudioFX.locked();
        showVoyageStatus(LORE_CONFIG.voyage.fusionReadyMsg, 2.4);
      } else {
        showVoyageStatus(LORE_CONFIG.voyage.fusionPickupMsg, 1.4);
      }
      syncVoyageHud(true);
    }

    // Pressing Climb (Space / E) or strong upward pull when charged initiates takeoff
    if (ctrl.climb || vertInput > 0.65) {
      if (mrFusionCharge >= 100) {
        flightMode = true;
        velY = 8.5;
        posY = Math.max(posY, groundH + 0.3);
        spawnTakeoffFx();
        AudioFX.superLog(2, 1, panOf(_vPos.set(posX, posY, posZ)));
        syncVoyageHud(true);
      } else if (ctrl.climb) {
        notifyNeedMrFusion();
      }
    }
  } else {
    // ================= 360° FREE-FLIGHT MODE =================
    const maxFly = boosting ? 56 : 44;
    const maxFlyRev = -16;
    if (braking) {
      forwardSpeed = U.damp(forwardSpeed, 0, 5.5, dt);
    } else if (throttleInput > 0.05) {
      const accel = (boosting ? 38 : 26) * throttleInput;
      forwardSpeed = Math.min(maxFly, forwardSpeed + accel * dt);
    } else if (throttleInput < -0.05) {
      if (forwardSpeed > 1.5) {
        // Pressing Back slows down smoothly to stationary mid-air hover first
        forwardSpeed = Math.max(0, forwardSpeed + throttleInput * 32 * dt);
      } else {
        forwardSpeed = Math.max(maxFlyRev, forwardSpeed + throttleInput * 14 * dt);
      }
    } else {
      // Gentle aerodynamic damping so releasing controls transitions smoothly to hover
      forwardSpeed = U.damp(forwardSpeed, 0, 1.35, dt);
    }

    const targetVx = fwdX * forwardSpeed;
    const targetVz = fwdZ * forwardSpeed;
    velX = U.damp(velX, targetVx, 5.5, dt);
    velZ = U.damp(velZ, targetVz, 5.5, dt);
    posX += velX * dt;
    posZ += velZ * dt;

    // Drain Mr. Fusion smoothly during flight; sky rings & low-altitude capsules recharge it
    const drainRate = 2.2 + Math.max(0, vertInput) * 1.8 + (boosting ? 1.5 : 0);
    mrFusionCharge = Math.max(0, mrFusionCharge - drainRate * dt);

    const ringHit = voyageWorld.checkSkyRingPass(posX, posY, posZ);
    if (ringHit) {
      mrFusionCharge = Math.min(100, mrFusionCharge + ringHit.amount);
      flares.fire(_vPos.set(ringHit.x, ringHit.y, ringHit.z), { width: 14, life: 0.28, intensity: 1.7, color: 0x38bdf8 });
      AudioFX.fluxRing(0);
      showVoyageStatus(LORE_CONFIG.voyage.ringChargeMsg, 1.8);
      syncVoyageHud(true);
    }
    const lowPicked = voyageWorld.collectMrFusionPickup(posX, posY, posZ);
    if (lowPicked) {
      mrFusionCharge = Math.min(100, mrFusionCharge + lowPicked.amount);
      flares.fire(_vPos.set(lowPicked.x, lowPicked.y, lowPicked.z), { width: 10, life: 0.24, intensity: 1.5, color: 0x4ade80 });
      AudioFX.powerup();
      showVoyageStatus(LORE_CONFIG.voyage.fusionPickupMsg, 1.4);
      syncVoyageHud(true);
    }

    if (mrFusionCharge <= 0) {
      flightMode = false;
      AudioFX.hazard();
      showVoyageStatus(LORE_CONFIG.voyage.fusionEmptyMsg, 2.2);
      syncVoyageHud(true);
    }

    // Vertical climb / descend / zero-gravity hover hold
    const targetVy = vertInput * 18;
    velY = U.damp(velY, targetVy, 7.0, dt);
    posY = Math.min(95, posY + velY * dt);

    const floorY = getVoyageGroundHeight(posX, posZ, posY);
    if (posY <= floorY) {
      posY = floorY;
      velY = 0;
      if (vertInput < -0.25) {
        flightMode = false;
        AudioFX.ui();
        syncVoyageHud(true);
      }
    }

    const targetPitch = U.clamp(velY * 0.025, -0.38, 0.38);
    const targetRoll = -steerInput * (0.24 + Math.min(0.32, absSpd * 0.01));
    pitch = U.damp(pitch, targetPitch, 7, dt);
    roll = U.damp(roll, targetRoll, 7, dt);
    wheelSpin = 0;

    // Hover thrust steam/sparks at low altitude
    if (posY - floorY < 2.4 && Math.random() < 0.45) {
      flames.spawn(
        posX + U.rand(-0.8, 0.8),
        Math.max(0.15, posY - 0.15),
        posZ + U.rand(-0.8, 0.8),
        U.rand(-1, 1),
        U.rand(-2.5, -0.8),
        U.rand(-1, 1),
        0.16,
        0.28,
        1.2,
        1.8,
        2.6,
        0,
        1.2,
        0.2
      );
    }
  }

  // Keep player smoothly inside the 600m x 600m open valley
  const rDist = Math.hypot(posX, posZ);
  if (rDist > VOYAGE_WORLD_LIMIT) {
    const scale = VOYAGE_WORLD_LIMIT / rDist;
    posX *= scale;
    posZ *= scale;
    const nx = posX / VOYAGE_WORLD_LIMIT;
    const nz = posZ / VOYAGE_WORLD_LIMIT;
    const outward = velX * nx + velZ * nz;
    if (outward > 0) {
      velX -= outward * nx;
      velZ -= outward * nz;
      forwardSpeed *= 0.65;
    }
  }

  // Convert m/s to nostalgic 0..105 MPH speedometer scale (44 m/s -> 88 MPH)
  const horizSpd = Math.hypot(velX, velZ);
  mph = Math.round(horizSpd * 2.0 * 10) / 10;
  const targetCharge = boosting || mph >= 84 ? U.clamp((mph - 40) / 48, 0.25, 1) : U.clamp((mph - 58) / 36, 0, 0.75);
  chargeLevel = U.damp(chargeLevel, targetCharge, 5, dt);

  // Subtle idle hover bob when floating stationary in mid-air
  const bob = flightMode && posY > groundH + 0.4 ? Math.sin(G.t * 2.4) * 0.12 : 0;

  vehicle.root.visible = true;
  vehicle.root.scale.setScalar(1);
  vehicle.root.position.set(posX, posY + bob, posZ);
  _vLook.set(posX + fwdX * 14, posY + bob + Math.sin(pitch) * 14, posZ + fwdZ * 14);
  vehicle.root.lookAt(_vLook);
  vehicle.root.rotateZ(roll);

  vehicle.update(dt, G.t, {
    charge: chargeLevel,
    thrust: flightMode ? 0.42 + U.clamp(horizSpd / 44, 0, 0.58) : 0.15 + U.clamp(horizSpd / 44, 0, 0.45),
    hover: hoverBlend,
    wheelSpin,
  });
  voyageWorld.update(dt, G.t);

  // 360° 3rd-Person Chase Camera aligned behind DeLorean heading
  const camDist = 11.2 + Math.min(3.5, horizSpd * 0.06);
  const camHeight = (flightMode ? 3.4 : 2.9) - pitch * 2.2;
  const sh = G.trauma * G.trauma * PARAMS.shake * (PARAMS.effectsReduced ? 0.2 : 1);
  _camTarget.set(
    posX - fwdX * camDist + noise1(G.t * 24) * sh * 0.6,
    Math.max(1.2, posY + camHeight) + noise1(G.t * 27 + 5) * sh * 0.6,
    posZ - fwdZ * camDist
  );
  const camLerp = 1 - Math.exp(-8.5 * dt);
  camera.position.lerp(_camTarget, camLerp);
  _lookTarget.set(posX + fwdX * 16, posY + 1.1 + pitch * 8, posZ + fwdZ * 16);
  camLook.lerp(_lookTarget, 1 - Math.exp(-10 * dt));
  camera.lookAt(camLook);

  const baseFov = viewport.W < viewport.H ? 62 : 52;
  camera.fov = U.damp(camera.fov, baseFov + Math.min(14, horizSpd * 0.25), 5, dt);
  camera.updateProjectionMatrix();

  AudioFX.engine({
    active: true,
    rpm: 950 + Math.min(5400, horizSpd * 115 + Math.max(0, vertInput) * 900 + (boosting ? 1100 : 0)),
    load: U.clamp(0.18 + Math.abs(throttleInput) * 0.55 + (boosting ? 0.27 : 0), 0.1, 1),
    mph: Math.min(105, mph),
    pan: 0,
    ts: 1,
    vol: 0.65,
  });

  syncVoyageHud(false);
}

export function handleVoyageKeyDown(e: KeyboardEvent): boolean {
  if (e.code === 'Escape') {
    e.preventDefault();
    exitVoyageMode();
    return true;
  }
  if (e.code === 'KeyM') {
    AudioFX.toggleMute();
    return true;
  }
  if (e.code === 'KeyR') {
    e.preventDefault();
    restartVoyage();
    return true;
  }
  if (e.code === 'KeyF') {
    e.preventDefault();
    toggleVoyageFlightMode();
    return true;
  }
  if (e.code === 'Space' || e.code === 'KeyE') {
    e.preventDefault();
    ctrl.climb = true;
    return true;
  }
  if (e.code === 'KeyC' || e.code === 'KeyQ' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
    e.preventDefault();
    ctrl.descend = true;
    return true;
  }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    ctrl.boost = true;
    return true;
  }
  return false;
}

export function handleVoyageKeyUp(e: KeyboardEvent): void {
  if (e.code === 'Space' || e.code === 'KeyE') ctrl.climb = false;
  else if (e.code === 'KeyC' || e.code === 'KeyQ' || e.code === 'ControlLeft' || e.code === 'ControlRight') ctrl.descend = false;
  else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') ctrl.boost = false;
}

export function handleVoyagePointerDown(e: PointerEvent): boolean {
  if (e.pointerType === 'touch') {
    prevTouchMode = true;
    if (e.clientX < viewport.W * 0.5) {
      if (leftPtrId !== null) return false;
      leftPtrId = e.pointerId;
      leftOriginX = e.clientX;
      leftOriginY = e.clientY;
      leftCurY = e.clientY;
      return true;
    }
    if (rightPtrId !== null) return false;
    rightPtrId = e.pointerId;
    rightOriginX = e.clientX;
    rightOriginY = e.clientY;
    rightCurX = e.clientX;
    rightCurY = e.clientY;
    return true;
  }

  if (mousePtrId !== null) return false;
  prevTouchMode = false;
  mousePtrId = e.pointerId;
  mouseDragActive = true;
  mouseOriginX = e.clientX;
  mouseOriginY = e.clientY;
  mouseCurX = e.clientX;
  mouseCurY = e.clientY;
  return true;
}

export function handleVoyagePointerMove(e: PointerEvent): boolean {
  if (e.pointerId === leftPtrId) {
    leftCurY = e.clientY;
    return true;
  }
  if (e.pointerId === rightPtrId) {
    rightCurX = e.clientX;
    rightCurY = e.clientY;
    return true;
  }
  if (mouseDragActive && e.pointerId === mousePtrId) {
    mouseCurX = e.clientX;
    mouseCurY = e.clientY;
    return true;
  }
  return false;
}

export function handleVoyagePointerUp(e?: PointerEvent): void {
  if (!e) {
    clearAllControls();
    return;
  }
  if (e.pointerId === leftPtrId) leftPtrId = null;
  if (e.pointerId === rightPtrId) rightPtrId = null;
  if (e.pointerId === mousePtrId) {
    mousePtrId = null;
    mouseDragActive = false;
  }
}

export function handleVoyageBlur(): void {
  clearAllControls();
}

export function drawVoyageOverlay(fxc: CanvasRenderingContext2D): void {
  const { W, H } = viewport;

  // Responsive mini-map: top-right on narrow screens so bottom-left & bottom-right thumb zones stay clear
  const isCompact = W < 780;
  const size = isCompact ? Math.min(112, Math.max(94, W * 0.25)) : Math.min(170, Math.max(132, W * 0.2));
  const pad = isCompact ? 10 : 16;
  const mx = isCompact ? W - size - pad : pad;
  const my = isCompact ? (W < 560 ? 96 : 62) : H - size - 18;
  const rx = mx + 10;
  const ry = my + 24;
  const rw = size - 20;
  const rh = size - 34;

  fxc.save();
  fxc.fillStyle = 'rgba(7, 11, 20, 0.78)';
  fxc.strokeStyle = 'rgba(127, 224, 255, 0.42)';
  fxc.lineWidth = 1.4;
  fxc.beginPath();
  fxc.roundRect(mx, my, size, size, 14);
  fxc.fill();
  fxc.stroke();

  fxc.font = isCompact ? '700 8px "JetBrains Mono", monospace' : '700 9.5px "JetBrains Mono", monospace';
  fxc.textAlign = 'left';
  fxc.fillStyle = '#9fe3ff';
  fxc.fillText(isCompact ? LORE_CONFIG.voyage.miniMapTitleShort : LORE_CONFIG.voyage.miniMapTitle, mx + 10, my + 16);

  // Map box
  fxc.fillStyle = 'rgba(3, 6, 14, 0.78)';
  fxc.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  fxc.lineWidth = 1;
  fxc.fillRect(rx, ry, rw, rh);
  fxc.strokeRect(rx, ry, rw, rh);

  const mapScale = Math.min(rw, rh) / (VOYAGE_WORLD_LIMIT * 2.1);
  const cx = rx + rw * 0.5;
  const cy = ry + rh * 0.5;
  const toMapX = (wx: number): number => cx + wx * mapScale;
  const toMapY = (wz: number): number => cy + wz * mapScale;

  // Crossroads & ring road
  fxc.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  fxc.lineWidth = 2;
  fxc.beginPath();
  fxc.moveTo(rx + 4, cy);
  fxc.lineTo(rx + rw - 4, cy);
  fxc.moveTo(cx, ry + 4);
  fxc.lineTo(cx, ry + rh - 4);
  fxc.stroke();

  fxc.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  fxc.lineWidth = 1.2;
  fxc.beginPath();
  fxc.arc(cx, cy, 135 * mapScale, 0, Math.PI * 2);
  fxc.stroke();

  // Active Mr. Fusion pickups
  const pickups = voyageWorld.getMrFusionPickups();
  fxc.fillStyle = '#4ade80';
  for (let i = 0; i < pickups.length; i++) {
    const p = pickups[i];
    if (p.respawnT > 0) continue;
    fxc.beginPath();
    fxc.arc(toMapX(p.x), toMapY(p.z), isCompact ? 1.8 : 2.3, 0, Math.PI * 2);
    fxc.fill();
  }

  // Landmarks
  fxc.font = isCompact ? '700 7px "JetBrains Mono", monospace' : '700 8px "JetBrains Mono", monospace';
  fxc.textAlign = 'center';
  fxc.textBaseline = 'middle';
  for (let i = 0; i < VOYAGE_LANDMARKS.length; i++) {
    const lm = VOYAGE_LANDMARKS[i];
    const lx = toMapX(lm.x);
    const ly = toMapY(lm.z);
    fxc.fillStyle = lm.color;
    fxc.beginPath();
    fxc.arc(lx, ly, isCompact ? 2.4 : 3.2, 0, Math.PI * 2);
    fxc.fill();
    fxc.fillText(lm.id, lx, ly - 7);
  }

  // Rotating DeLorean blip
  const px = U.clamp(toMapX(posX), rx + 5, rx + rw - 5);
  const py = U.clamp(toMapY(posZ), ry + 5, ry + rh - 5);
  fxc.save();
  fxc.translate(px, py);
  fxc.rotate(-yaw); // yaw=0 faces North (-Y on 2D map)
  fxc.fillStyle = flightMode ? '#7fe0ff' : '#ffffff';
  fxc.beginPath();
  fxc.moveTo(0, -6);
  fxc.lineTo(4.2, 4.5);
  fxc.lineTo(0, 2);
  fxc.lineTo(-4.2, 4.5);
  fxc.closePath();
  fxc.fill();
  fxc.restore();

  // Status banner for Mr. Fusion feedback
  if (statusTimer > 0 && statusMsg) {
    const alpha = U.clamp(statusTimer / 0.35, 0, 1);
    fxc.save();
    fxc.globalAlpha = alpha;
    fxc.font = isCompact ? '700 10.5px "JetBrains Mono", monospace' : '700 12px "JetBrains Mono", monospace';
    const textW = fxc.measureText(statusMsg).width;
    const bw = Math.min(W - 24, textW + 28);
    const bx = (W - bw) * 0.5;
    const by = isCompact ? 62 : 68;
    fxc.fillStyle = 'rgba(7, 11, 20, 0.86)';
    fxc.strokeStyle = mrFusionWarnT > 0 ? 'rgba(255, 93, 115, 0.72)' : 'rgba(74, 222, 128, 0.72)';
    fxc.lineWidth = 1.5;
    fxc.beginPath();
    fxc.roundRect(bx, by, bw, 28, 10);
    fxc.fill();
    fxc.stroke();
    fxc.fillStyle = mrFusionWarnT > 0 ? '#ffc2cb' : '#bbf7d0';
    fxc.textAlign = 'center';
    fxc.textBaseline = 'middle';
    fxc.fillText(statusMsg, W * 0.5, by + 14.5);
    fxc.restore();
  }

  // Dual-zone touch idle hints & active stick feedback
  const showIdleGuides = G.inputMode === 'touch' || prevTouchMode || W < 900;

  if (showIdleGuides && leftPtrId === null) {
    const gx = isCompact ? 48 : 88;
    const gy = H - (isCompact ? 92 : 110);
    fxc.save();
    fxc.fillStyle = 'rgba(7, 11, 20, 0.36)';
    fxc.strokeStyle = 'rgba(127, 224, 255, 0.28)';
    fxc.lineWidth = 1.4;
    fxc.beginPath();
    fxc.roundRect(gx - 22, gy - 54, 44, 108, 22);
    fxc.fill();
    fxc.stroke();
    fxc.fillStyle = 'rgba(159, 227, 255, 0.65)';
    fxc.font = '700 8.5px "JetBrains Mono", monospace';
    fxc.textAlign = 'center';
    fxc.textBaseline = 'middle';
    fxc.fillText('▲', gx, gy - 36);
    fxc.fillText(LORE_CONFIG.voyage.stickSpeedLabel, gx, gy);
    fxc.fillText('▼', gx, gy + 36);
    fxc.restore();
  }

  if (showIdleGuides && rightPtrId === null) {
    const gx = W - (isCompact ? 58 : 96);
    const gy = H - (isCompact ? 92 : 110);
    fxc.save();
    fxc.fillStyle = 'rgba(7, 11, 20, 0.36)';
    fxc.strokeStyle = flightMode ? 'rgba(74, 222, 128, 0.36)' : 'rgba(127, 224, 255, 0.28)';
    fxc.lineWidth = 1.4;
    fxc.beginPath();
    fxc.arc(gx, gy, 44, 0, Math.PI * 2);
    fxc.fill();
    fxc.stroke();
    fxc.fillStyle = flightMode ? 'rgba(187, 247, 208, 0.72)' : 'rgba(159, 227, 255, 0.65)';
    fxc.font = '700 8.5px "JetBrains Mono", monospace';
    fxc.textAlign = 'center';
    fxc.textBaseline = 'middle';
    if (flightMode) {
      fxc.fillText('▲', gx, gy - 28);
      fxc.fillText('▼', gx, gy + 28);
    }
    fxc.fillText('◀', gx - 28, gy);
    fxc.fillText('▶', gx + 28, gy);
    fxc.fillText(flightMode ? LORE_CONFIG.voyage.stickFlightLabel : LORE_CONFIG.voyage.stickSteerLabel, gx, gy);
    fxc.restore();
  }

  if (leftPtrId !== null) {
    const maxR = 76;
    const dy = U.clamp(leftCurY - leftOriginY, -maxR, maxR);
    const ky = leftOriginY + dy;
    const isTurbo = -dy / maxR > 0.82;
    fxc.save();
    fxc.fillStyle = 'rgba(7, 11, 20, 0.42)';
    fxc.strokeStyle = isTurbo ? 'rgba(255, 181, 71, 0.75)' : 'rgba(127, 224, 255, 0.55)';
    fxc.lineWidth = 1.8;
    fxc.beginPath();
    fxc.roundRect(leftOriginX - 24, leftOriginY - maxR, 48, maxR * 2, 24);
    fxc.fill();
    fxc.stroke();
    fxc.fillStyle = isTurbo ? 'rgba(255, 181, 71, 0.9)' : 'rgba(127, 224, 255, 0.86)';
    fxc.beginPath();
    fxc.arc(leftOriginX, ky, 16, 0, Math.PI * 2);
    fxc.fill();
    if (isTurbo) {
      fxc.font = '800 9px "JetBrains Mono", monospace';
      fxc.textAlign = 'center';
      fxc.fillStyle = '#fde68a';
      fxc.fillText(LORE_CONFIG.voyage.stickTurboLabel, leftOriginX, leftOriginY - maxR - 10);
    }
    fxc.restore();
  }

  if (rightPtrId !== null) {
    const maxR = 72;
    const dx = rightCurX - rightOriginX;
    const dy = rightCurY - rightOriginY;
    const dist = Math.hypot(dx, dy);
    const scale = dist > maxR ? maxR / dist : 1;
    const kx = rightOriginX + dx * scale;
    const ky = rightOriginY + dy * scale;
    fxc.save();
    fxc.strokeStyle = flightMode ? 'rgba(74, 222, 128, 0.65)' : 'rgba(127, 224, 255, 0.55)';
    fxc.fillStyle = 'rgba(7, 11, 20, 0.36)';
    fxc.lineWidth = 1.8;
    fxc.beginPath();
    fxc.arc(rightOriginX, rightOriginY, maxR, 0, Math.PI * 2);
    fxc.fill();
    fxc.stroke();
    fxc.fillStyle = flightMode ? 'rgba(74, 222, 128, 0.85)' : 'rgba(127, 224, 255, 0.85)';
    fxc.beginPath();
    fxc.arc(kx, ky, 16, 0, Math.PI * 2);
    fxc.fill();
    fxc.restore();
  }

  if (mouseDragActive) {
    const maxR = 56;
    const dx = mouseCurX - mouseOriginX;
    const dy = mouseCurY - mouseOriginY;
    const dist = Math.hypot(dx, dy);
    const scale = dist > maxR ? maxR / dist : 1;
    const kx = mouseOriginX + dx * scale;
    const ky = mouseOriginY + dy * scale;

    fxc.strokeStyle = 'rgba(127, 224, 255, 0.42)';
    fxc.fillStyle = 'rgba(7, 11, 20, 0.32)';
    fxc.lineWidth = 1.6;
    fxc.beginPath();
    fxc.arc(mouseOriginX, mouseOriginY, maxR, 0, Math.PI * 2);
    fxc.fill();
    fxc.stroke();
    fxc.fillStyle = 'rgba(127, 224, 255, 0.82)';
    fxc.beginPath();
    fxc.arc(kx, ky, 14, 0, Math.PI * 2);
    fxc.fill();
  }

  fxc.restore();
}

export function getVoyageTelemetry() {
  return {
    mode: flightMode ? 'flight' : 'ground',
    x: Number(posX.toFixed(2)),
    y: Number(posY.toFixed(2)),
    z: Number(posZ.toFixed(2)),
    yawDeg: Number(((((-yaw * 180) / Math.PI) % 360 + 360) % 360).toFixed(1)),
    mph: Math.round(mph),
    hoverBlend: Number(hoverBlend.toFixed(2)),
    mrFusion: Math.round(mrFusionCharge),
    heading: getHeadingLabel(),
  };
}
