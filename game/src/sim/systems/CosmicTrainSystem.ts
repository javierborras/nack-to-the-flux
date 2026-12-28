import type * as THREE from 'three';
import { AudioFX } from '../../audio/engine';
import {
  type CosmicTierCounts,
  FLUX_PROGRESS_VALUE,
  FLUX_STREAK_STEP,
  FLUX_TIME_BONUS,
  getBoilerPhase,
  getCosmicClearBonus,
  getCosmicImpulseTier,
  getCosmicRingScale,
  getCosmicRingSpeed,
  getCosmicSpawnInterval,
  getCosmicSpeedMult,
  getCosmicTierCounts,
  getCosmicTierDuration,
  TIME_BANK_MAX,
  TIME_BANK_RATIO,
} from '../../config/cosmicImpulse.config';
import { LORE_CONFIG } from '../../config/lore.config';
import { eventBus } from '../../core/eventBus';
import { U, V3 } from '../../core/math';
import { ERAS, G, resetTrainBonusState } from '../../core/state';
import { vehicle } from '../../models/interceptor';
import { loco } from '../../models/locomotive';
import { cosmos, type CosmicRingKind } from '../../render/cosmos';
import { pulseLight } from '../../render/lights';
import { CAM_BASE, camera, camLook, LOOK_BASE, viewport } from '../../render/renderer';
import { burstAt, flares, glow, rifts, smoke, wakes } from '../../render/vfx';
import { backdrop, setCosmicEnvironment, world } from '../../render/world';
import { fmt } from '../../ui/hudStore';
import { _a, addTrauma, flash, panOf, popup } from '../camera';
import { car } from '../drivetrain';
import { clearCollectibles } from './CollectibleSystem';
import { clearHazards } from './HazardSystem';

const _sparkOff = V3();
const _missPopPos = V3();
const _tierCounts: CosmicTierCounts = { yellow: 2, orange: 2, red: 3, total: 7 };
export const trainCenter = V3();

let bonusInitialized = false;

export function initCosmicTrainSystem(): void {
  if (bonusInitialized) return;
  bonusInitialized = true;
  eventBus.on('bonus:requestStart', ({ isRandom }) => {
    startTrainBonus(isRandom);
  });
}

function onCosmicFluxSpawned(): void {
  G.trainBonus.fluxReady = false;
}

function onCosmicRingMiss(ringPos: THREE.Vector3, kind: CosmicRingKind): void {
  const B = G.trainBonus;
  if (!B.active) return;
  B.streak = 0;
  B.fluxReady = false;
  const tier = getCosmicImpulseTier(B.overdrive);
  if (kind === 'log' && tier.missPenaltySec > 0) {
    B.timeLeft = Math.max(0, B.timeLeft - tier.missPenaltySec);
    B.missFlash = 1.0;
    AudioFX.steamLeak(panOf(ringPos));
    _missPopPos.set(U.clamp(ringPos.x, -9.5, 9.5), U.clamp(ringPos.y, 7.5, 17.5), -6);
    popup(
      _missPopPos,
      fmt(LORE_CONFIG.popups.steamLeak, { sec: tier.missPenaltySec.toFixed(1) }),
      '#fb923c',
      13,
      -18
    );
  }
}

function onCosmicRingHit(ringPos: THREE.Vector3, kind: CosmicRingKind): void {
  const B = G.trainBonus;
  if (!B.active) return;
  B.logs++;
  B.streak++;
  const streakMult = B.streak >= 6 ? 2.0 : B.streak >= 3 ? 1.5 : 1.0;
  const hitPhase = B.phase;
  const phaseColor = hitPhase === 3 ? '#ff6b8b' : hitPhase === 2 ? '#fb923c' : '#fde047';
  const pan = panOf(ringPos);

  _a.set(B.pos.x, B.pos.y + 1.8, B.pos.z);

  if (kind === 'flux') {
    B.tierProgress += FLUX_PROGRESS_VALUE;
    if (hitPhase === 3) B.redLogs += FLUX_PROGRESS_VALUE;
    B.timeLeft = Math.min(B.duration, B.timeLeft + FLUX_TIME_BONUS);
    const bonus = Math.round(600 * (B.overdrive + 1) * streakMult);
    G.score += bonus;
    B.credits += bonus;
    G.hitStop = 0.035;
    addTrauma(0.32);
    G.fovKick = 11;
    AudioFX.fluxRing(pan);
    flares.fire(ringPos, { width: 32, life: 0.52, intensity: 2.0, color: 0xffe066 });
    burstAt(ringPos, 38, {
      speed: [3, 10],
      life: [0.3, 0.6],
      size: [0.24, 0.52],
      colors: [
        [2.4, 2.0, 0.5],
        [1.2, 2.2, 2.4],
      ],
    });
    pulseLight(ringPos, 0xffe066, 1700);
    popup(
      _a,
      fmt(LORE_CONFIG.popups.fluxRingHit, { sec: FLUX_TIME_BONUS.toFixed(1), bonus }),
      '#ffe066',
      17,
      -38
    );
  } else {
    B.tierProgress++;
    if (hitPhase === 3) B.redLogs++;
    if (
      B.streak > 0 &&
      B.streak % FLUX_STREAK_STEP === 0 &&
      (B.overdrive >= 1 || B.tierProgress >= 2)
    ) {
      B.fluxReady = true;
    }
    const baseVal =
      B.overdrive > 0
        ? 550 + B.overdrive * 180
        : hitPhase === 3
          ? 550
          : hitPhase === 2
            ? 420
            : 320;
    const bonus = Math.round(baseVal * streakMult);
    const popTpl =
      hitPhase === 3
        ? LORE_CONFIG.popups.superLogRed
        : hitPhase === 2
          ? LORE_CONFIG.popups.superLogOrange
          : LORE_CONFIG.popups.superLogYellow;

    G.score += bonus;
    B.credits += bonus;
    AudioFX.superLog(B.streak, hitPhase, pan);
    addTrauma(0.18);
    G.fovKick = 6;
    flares.fire(ringPos, {
      width: 26,
      life: 0.45,
      intensity: 1.45,
      color: hitPhase === 3 ? 0xff4560 : hitPhase === 2 ? 0xfb923c : 0xfde047,
    });
    burstAt(ringPos, 34, {
      speed: [3, 9],
      life: [0.3, 0.55],
      size: [0.22, 0.48],
      colors: [
        [2.1, 1.6, 0.55],
        [1.4, 0.9, 2.2],
      ],
    });
    pulseLight(ringPos, hitPhase === 3 ? 0xff4560 : 0xffb547, 1500);
    popup(_a, fmt(popTpl, { n: B.logs, bonus }), phaseColor, 16, -34);
  }

  // Completed full Amarillo -> Naranja -> Rojo cycle -> Escalate Super Impulso!
  if (B.tierProgress >= B.tierTotal) {
    const timeBank = Math.min(TIME_BANK_MAX, Math.max(0, B.timeLeft) * TIME_BANK_RATIO);
    B.overdrive++;
    getCosmicTierCounts(B.overdrive, _tierCounts);
    B.tierProgress = 0;
    B.redLogs = 0;
    B.fluxReady = false;
    B.phase = 1;
    B.phaseYellow = _tierCounts.yellow;
    B.phaseOrange = _tierCounts.orange;
    B.phaseRed = _tierCounts.red;
    B.tierTotal = _tierCounts.total;
    B.duration = getCosmicTierDuration(B.overdrive);
    B.timeLeft = B.duration + timeBank;
    B.ringScale = getCosmicRingScale(B.overdrive);

    const odBonus = getCosmicClearBonus(B.overdrive);
    const nextMult = getCosmicSpeedMult(B.overdrive).toFixed(2);
    G.score += odBonus;
    B.credits += odBonus;

    loco.setBoilerTier(1);
    cosmos.setPhase(1);
    AudioFX.setBonusMusic(true, Math.min(6, B.overdrive));

    flash('#ff4560', 0.3);
    G.hitStop = 0.055;
    addTrauma(0.45);
    G.fovKick = 14;
    AudioFX.whistle(Math.min(6, B.overdrive));
    AudioFX.boilerActivate(3);
    flares.fire(_a, { width: 38, life: 0.65, intensity: 1.9, color: 0xff4560 });
    burstAt(_a, 44, {
      speed: [4, 14],
      life: [0.38, 0.72],
      size: [0.26, 0.56],
      colors: [
        [1.9, 0.45, 0.55],
        [1.8, 1.25, 0.45],
        [1.5, 1.6, 1.9],
      ],
    });
    pulseLight(_a, 0xff4560, 2200);
    if (timeBank >= 0.1) {
      popup(
        _a,
        fmt(LORE_CONFIG.popups.superLogOverdriveBank, {
          level: B.overdrive,
          bonus: odBonus,
          bank: timeBank.toFixed(1),
        }),
        '#ff6b8b',
        18,
        -58
      );
    } else {
      popup(
        _a,
        fmt(LORE_CONFIG.popups.superLogOverdrive, { level: B.overdrive, bonus: odBonus }),
        '#ff6b8b',
        18,
        -58
      );
    }
    eventBus.emit('toast:show', {
      year: ERAS[G.era].year,
      title: fmt(LORE_CONFIG.toasts.trainOverdriveTitle, { level: B.overdrive }),
      sub: fmt(LORE_CONFIG.toasts.trainOverdriveSub, {
        total: B.tierTotal,
        dur: B.duration.toFixed(1),
        mult: nextMult,
      }),
      warn: true,
      top: true,
    });
  } else {
    const nextPhase = getBoilerPhase(B.tierProgress, B.phaseYellow, B.phaseOrange);
    B.phase = nextPhase;
    loco.setBoilerTier(nextPhase);
    cosmos.setPhase(nextPhase);
    AudioFX.setBonusMusic(true, Math.min(6, B.overdrive + nextPhase - 1));
  }
  eventBus.emit('hud:dirty', undefined);
}

/** Keeps the city out of the galactic tunnel for as long as the bonus runs. */
function hideCityDuringBonus(): void {
  world.visible = false;
  backdrop.visible = false;
}

export function startTrainBonus(isRandom = false): void {
  const B = G.trainBonus;
  car.active = false;
  car.phase = 'idle';
  vehicle.root.visible = false;
  AudioFX.engine({ active: false });

  clearHazards();
  clearCollectibles();
  rifts.clear();
  wakes.length = 0;

  G.interference = 0;
  G.inversion = 0;
  G.paradoxDelay = 0;
  G.retOffset.x = 0;
  G.retOffset.y = 0;
  if (G.inputMode === 'touch') {
    G.pointer.x = viewport.W / 2;
    G.pointer.y = viewport.H / 2;
  }
  G.roundDelay = 0;
  G.lock.target = null;
  G.lock.p = 0;

  resetTrainBonusState(B);
  getCosmicTierCounts(0, _tierCounts);
  const tier0 = getCosmicImpulseTier(0);
  B.active = true;
  B.duration = tier0.duration;
  B.timeLeft = tier0.duration;
  B.speedMult = tier0.speedMult;
  B.ringScale = tier0.ringScale;
  B.phaseYellow = _tierCounts.yellow;
  B.phaseOrange = _tierCounts.orange;
  B.phaseRed = _tierCounts.red;
  B.tierTotal = _tierCounts.total;
  B.phase = 1;
  B.pos.set(0, 11.2, 0);
  B.chuff = 0.1;

  hideCityDuringBonus();
  setCosmicEnvironment(true);
  loco.setCosmicContrast(true);
  cosmos.start(tier0);
  cosmos.setPhase(1);
  AudioFX.setBonusMusic(true, 0);

  loco.root.rotation.order = 'YZX';
  loco.root.rotation.set(0, Math.PI / 2, 0);
  loco.root.position.copy(B.pos);
  loco.root.scale.setScalar(0.82);
  loco.root.visible = true;
  loco.setRailOpacity(0.88);
  loco.setBoilerTier(1);
  trainCenter.set(B.pos.x, B.pos.y + 1.8, B.pos.z);

  flash('#9b5cff', 0.45);
  addTrauma(0.32);
  AudioFX.whistle();
  eventBus.emit('toast:show', {
    year: ERAS[0].year,
    title: isRandom ? LORE_CONFIG.toasts.trainBonusRandomTitle : LORE_CONFIG.toasts.trainBonusStartTitle,
    sub: isRandom ? LORE_CONFIG.toasts.trainBonusRandomSub : LORE_CONFIG.toasts.trainBonusStartSub,
    warn: true,
    top: true,
  });
  eventBus.emit('hud:dirty', undefined);
}

export function endTrainBonus(): void {
  const B = G.trainBonus;
  if (!B.active) return;
  const totalLogs = B.logs;
  const totalCredits = B.credits;
  const reachedOverdrive = B.overdrive;

  resetTrainBonusState(B);
  world.visible = true;
  backdrop.visible = true;
  setCosmicEnvironment(false);
  cosmos.stop();
  AudioFX.setBonusMusic(false);

  loco.root.visible = false;
  loco.root.rotation.order = 'XYZ';
  loco.root.rotation.set(0, 0, 0);
  loco.setRailOpacity(0);
  loco.setBoilerTier(0);
  loco.setCosmicContrast(false);
  G.lock.target = null;
  G.lock.p = 0;

  camera.position.copy(CAM_BASE);
  camLook.copy(LOOK_BASE);
  camera.lookAt(camLook);

  if (totalLogs <= 0) {
    eventBus.emit('toast:show', {
      year: ERAS[G.era].year,
      title: LORE_CONFIG.toasts.trainBonusMissTitle,
      sub: LORE_CONFIG.toasts.trainBonusMissSub,
      warn: true,
    });
  } else {
    const tier: 1 | 2 | 3 = reachedOverdrive >= 1 || totalLogs >= 5 ? 3 : totalLogs >= 3 ? 2 : 1;
    const duration = tier === 3 ? 17 : tier === 2 ? 15 : 13;
    const perk =
      tier === 3
        ? LORE_CONFIG.overlayLabels.boilerPerkT3
        : tier === 2
          ? LORE_CONFIG.overlayLabels.boilerPerkT2
          : LORE_CONFIG.overlayLabels.boilerPerkT1;

    G.superBoiler.tier = tier;
    G.superBoiler.duration = duration;
    G.superBoiler.timeLeft = duration;

    if (tier === 3) {
      if (G.lives < G.maxLives) {
        G.lives++;
        popup(trainCenter, LORE_CONFIG.popups.boilerCellRestored, '#fde047', 15, -30);
      } else {
        G.score += 600;
        popup(trainCenter, LORE_CONFIG.popups.boilerCellBonus, '#fde047', 15, -30);
      }
    }

    AudioFX.boilerActivate(tier);
    flash('#ffd08a', 0.45);
    addTrauma(0.3);
    eventBus.emit('toast:show', {
      year: ERAS[G.era].year,
      title: fmt(LORE_CONFIG.toasts.trainBonusEndTitle, { tier }),
      sub: fmt(LORE_CONFIG.toasts.trainBonusEndSub, {
        logs: totalLogs,
        credits: totalCredits,
        perk,
      }),
    });
  }

  G.roundDelay = 0.85;
  G.newspaperTimer = U.rand(9.0, 12.0);
  G.hazardTimer = U.rand(5.0, 7.5);
  G.randomBonusTimer = U.rand(32, 48);
  eventBus.emit('hud:dirty', undefined);
}

export function updateTrainBonus(dt: number, rawDt: number): void {
  const B = G.trainBonus;
  if (!B.active) return;

  B.timeLeft -= rawDt;
  if (B.timeLeft <= 0) {
    endTrainBonus();
    return;
  }
  hideCityDuringBonus();

  if (B.missFlash > 0) B.missFlash = Math.max(0, B.missFlash - rawDt * 3.8);
  if (B.timeLeft < 3.5) {
    B.clockTickT -= rawDt;
    if (B.clockTickT <= 0) {
      const urgent = B.timeLeft < 1.5;
      B.clockTickT = urgent ? 0.25 : 0.5;
      AudioFX.clockTick(urgent);
    }
  } else {
    B.clockTickT = 0;
  }

  // Viewport-normalized keyboard steering scaled with impulse level alongside mouse/touch
  const keySpdX = viewport.W * (0.52 + Math.min(6, B.overdrive) * 0.065) * rawDt;
  const keySpdY = viewport.H * (0.62 + Math.min(6, B.overdrive) * 0.07) * rawDt;
  if (G.keys.left) G.pointer.x -= keySpdX;
  if (G.keys.right) G.pointer.x += keySpdX;
  if (G.keys.up) G.pointer.y -= keySpdY;
  if (G.keys.down) G.pointer.y += keySpdY;
  G.pointer.x = U.clamp(G.pointer.x, 0, viewport.W);
  G.pointer.y = U.clamp(G.pointer.y, 0, viewport.H);

  const targetX = U.clamp((G.pointer.x / viewport.W - 0.5) * 24, -11.5, 11.5);
  const targetY = U.clamp(11.5 - (G.pointer.y / viewport.H - 0.5) * 14, 5.5, 17.5);

  const tier = getCosmicImpulseTier(B.overdrive);
  const od = B.overdrive > 0;
  const targetSpeed = getCosmicSpeedMult(B.overdrive);
  B.speedMult = U.damp(B.speedMult, targetSpeed, 3.2, rawDt);

  const prevX = B.pos.x;
  const prevY = B.pos.y;
  B.pos.x = U.damp(B.pos.x, targetX, tier.steerDamp, rawDt);
  B.pos.y = U.damp(B.pos.y, targetY, tier.steerDamp, rawDt);

  const invDt = 1 / Math.max(rawDt, 0.001);
  const vx = (B.pos.x - prevX) * invDt;
  const vy = (B.pos.y - prevY) * invDt;
  if (Math.hypot(vx, vy) < 1.2) B.idleTime += rawDt;
  else B.idleTime = 0;

  B.bank = U.damp(B.bank, U.clamp(vx * 0.026, -0.45, 0.45), 10, rawDt);
  B.pitch = U.damp(B.pitch, U.clamp(vy * 0.022, -0.3, 0.3), 10, rawDt);
  const yaw = Math.PI / 2 - U.clamp(vx * 0.012, -0.2, 0.2);

  const bobY =
    B.pos.y + Math.sin(G.t * (od ? Math.min(16, 8 + B.overdrive * 1.8) : 4.5)) * (od ? 0.22 : 0.16);
  loco.root.position.set(B.pos.x, bobY, B.pos.z);
  loco.root.rotation.set(B.bank, yaw, B.pitch);
  loco.root.scale.setScalar(0.82);
  loco.setRailOpacity(od ? 1.0 : 0.88);
  loco.update(dt, 32 * B.speedMult, G.t);
  trainCenter.set(B.pos.x, bobY + 1.8, B.pos.z);

  cosmos.update(
    dt,
    G.t,
    B.pos,
    tier,
    B.speedMult,
    getCosmicRingSpeed(B.overdrive),
    getCosmicSpawnInterval(B.overdrive),
    B.ringScale,
    B.idleTime,
    G.inputMode === 'touch',
    B.fluxReady,
    onCosmicFluxSpawned,
    onCosmicRingHit,
    onCosmicRingMiss
  );

  B.gravFx -= dt;
  if (B.gravFx <= 0) {
    if (od) {
      B.gravFx = Math.max(0.026, 0.036 - Math.min(B.overdrive, 5) * 0.002);
      const exhaustVz = Math.min(68, 28 + Math.max(0, B.speedMult - 1) * 14);
      const side = Math.random() < 0.5 ? -1 : 1;
      // Twin-nozzle lateral/lower plasma plumes that decay before reaching camera lens
      glow.spawn(
        B.pos.x + side * U.rand(0.95, 1.45),
        bobY - U.rand(0.35, 0.85),
        B.pos.z + U.rand(4.2, 5.6),
        side * U.rand(0.4, 1.2),
        U.rand(-0.6, 0.3),
        exhaustVz,
        U.rand(0.18, 0.24),
        U.rand(0.24, 0.44),
        1.65,
        U.rand(0.32, 0.78),
        0.22,
        0,
        1
      );
      glow.spawn(
        B.pos.x - side * U.rand(0.85, 1.25),
        bobY - U.rand(0.25, 0.7),
        B.pos.z + U.rand(4.2, 5.4),
        -side * U.rand(0.3, 0.8),
        U.rand(-0.4, 0.3),
        exhaustVz,
        U.rand(0.18, 0.22),
        U.rand(0.16, 0.28),
        1.85,
        1.15,
        0.42,
        0,
        1
      );
    } else {
      B.gravFx = 0.04;
      glow.spawn(
        B.pos.x + U.rand(-1.2, 1.2),
        bobY - 1.0,
        B.pos.z + U.rand(-3.5, 4.5),
        U.rand(-0.5, 0.5),
        U.rand(-0.8, 0.4),
        18,
        0.45,
        U.rand(0.22, 0.42),
        1.1,
        1.0,
        2.6,
        0,
        1
      );
    }
  }

  B.smoke -= dt;
  if (B.smoke <= 0) {
    B.smoke = od ? 0.045 : 0.045;
    loco.root.updateMatrixWorld(false);
    const stackIdx = Math.random() < 0.5 ? 0 : 1;
    loco.root.localToWorld(_sparkOff.copy(loco.stackOffsets[stackIdx]));
    const sr = od ? 0.95 : B.phase === 3 ? 0.95 : B.phase === 2 ? 0.95 : B.logs >= 1 ? 0.92 : 0.55;
    const sg = od ? 0.36 : B.phase === 3 ? 0.38 : B.phase === 2 ? 0.65 : B.logs >= 1 ? 0.85 : 0.78;
    const sb = od ? 0.2 : B.logs >= 1 ? 0.24 : 0.95;
    smoke.spawn(
      _sparkOff.x,
      _sparkOff.y,
      _sparkOff.z,
      U.rand(-1.2, 1.2),
      U.rand(1.6, 2.8),
      od ? 22 : 18,
      od ? U.rand(0.75, 1.15) : U.rand(1.2, 2.0),
      od ? U.rand(0.55, 0.95) : U.rand(0.8, 1.4),
      sr,
      sg,
      sb,
      od ? 0.24 : 0.25,
      0.4,
      2.0
    );
  }

  B.chuff -= dt;
  if (B.chuff <= 0) {
    B.chuff = Math.max(0.06, 0.22 / B.speedMult);
    AudioFX.chuff(panOf(trainCenter));
  }
}
