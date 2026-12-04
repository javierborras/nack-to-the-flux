import * as THREE from 'three';
import { AudioFX } from '../audio/engine';
import { LORE_CONFIG } from '../config/lore.config';
import { $, U } from '../core/math';
import { ERAS, G, MODE, setMode } from '../core/state';
import { Store } from '../core/store';
import { vehicle } from '../models/interceptor';
import { setEraVisuals } from '../render/palette';
import { CAM_BASE, camera, camLook, canvas, LOOK_BASE, viewport } from '../render/renderer';
import { renderMenu, showToast, updateHUD } from '../ui/hud';
import { fmt } from '../ui/hudStore';
import { panOf } from './camera';
import { car } from './drivetrain';
import {
  clearWorldFx,
  eraJump,
  removePowerup,
  spawnCar,
  spawnNewspaper,
  spawnNextHazard,
  startTrainBonus,
  updateAlmanacs,
  updateCar,
  updateDrones,
  updateInverters,
  updateNewspapers,
  updateTrainBonus,
} from './interceptor';
import { updateLock } from './lock';

export function startGame(eraIdx = G.homeEra): void {
  AudioFX.init();
  clearWorldFx();
  Object.assign(G, {
    score: 0,
    lives: G.maxLives,
    catches: 0,
    combo: 1,
    maxCombo: 1,
    stab: 0,
    slowMo: 0,
    interference: 0,
    inversion: 0,
    paradoxDelay: 0,
    hitStop: 0,
    trauma: 0,
    riftCharge: 0,
    roundDelay: 0.7,
    endTimer: 0,
    newspaperTimer: 6.5,
    hazardTimer: 5.0,
    lastHazard: '',
    randomBonusTimer: U.rand(26, 40),
    newspapers: 0,
    jumpTimer: -1,
    firstCatch: false,
    fovKick: 0,
  });
  G.trainBonus.active = false;
  G.trainBonus.overdrive = false;
  G.trainBonus.redLogs = 0;
  G.trainBonus.speedMult = 1;
  G.superBoiler.tier = 0;
  G.superBoiler.timeLeft = 0;
  G.superBoiler.duration = 0;
  G.lock.target = null;
  G.lock.p = 0;
  G.homeEra = eraIdx;
  Store.set('homeEra', eraIdx);
  G.era = eraIdx;
  G.prevEra = eraIdx;
  setEraVisuals(eraIdx, true);
  car.active = false;
  car.phase = 'idle';
  vehicle.root.visible = false;
  camera.position.copy(CAM_BASE);
  camLook.copy(LOOK_BASE);
  camera.lookAt(camLook);
  if (G.inputMode === 'touch') {
    G.pointer.x = viewport.W / 2;
    G.pointer.y = viewport.H / 2;
  }
  G.touchActive = false;
  G.ret.x = G.pointer.x;
  G.ret.y = G.pointer.y;
  G.retPrev.x = G.ret.x;
  G.retPrev.y = G.ret.y;
  G.retOffset.x = 0;
  G.retOffset.y = 0;
  G.retJumpFx.t = 0;
  $('hint').classList.remove('dim');
  setMode(MODE.PLAYING, canvas);
  updateHUD();
  const e = ERAS[eraIdx];
  showToast(
    e.year,
    fmt(LORE_CONFIG.toasts.chaseStartedTitle, { place: e.place, title: e.title }),
    LORE_CONFIG.toasts.chaseStartedSub
  );
}

export function endGame(): void {
  setMode(MODE.OVER, canvas);
  AudioFX.engine({ active: false });
  AudioFX.setBonusMusic(false);
  AudioFX.gameOver();
  if (G.score > G.best) {
    G.best = G.score;
    Store.set('best', G.best);
  }
  renderMenu('over');
}

export function pauseGame(): void {
  if (G.mode !== MODE.PLAYING) return;
  G.touchActive = false;
  setMode(MODE.PAUSED, canvas);
  AudioFX.engine({ active: false });
  AudioFX.setBonusMusic(false);
}

export function resumeGame(): void {
  if (G.mode === MODE.PAUSED) {
    setMode(MODE.PLAYING, canvas);
    if (G.trainBonus.active) {
      const intensity = G.trainBonus.logs >= 5 ? 2 : G.trainBonus.logs >= 3 ? 1 : 0;
      AudioFX.setBonusMusic(true, intensity);
    }
  }
}

export function updatePlaying(rawDt: number): number {
  let dt = rawDt;
  if (G.hitStop > 0) {
    G.hitStop -= rawDt;
    dt = rawDt * 0.04;
  }
  const ts = G.slowMo > 0 ? 0.4 : 1;
  if (G.slowMo > 0) G.slowMo = Math.max(0, G.slowMo - rawDt);
  if (G.interference > 0) G.interference = Math.max(0, G.interference - rawDt);
  if (G.inversion > 0) {
    G.inversion = Math.max(0, G.inversion - rawDt);
    if (G.inversion === 0) {
      if (G.inputMode === 'touch') {
        G.pointer.x = U.clamp(viewport.W - G.pointer.x, 0, viewport.W);
        G.pointer.y = U.clamp(viewport.H - G.pointer.y, 0, viewport.H);
      }
      G.retOffset.x = 0;
      G.retOffset.y = 0;
    }
  }
  if (G.paradoxDelay > 0) G.paradoxDelay = Math.max(0, G.paradoxDelay - rawDt);

  if (G.superBoiler.timeLeft > 0) {
    G.superBoiler.timeLeft = Math.max(0, G.superBoiler.timeLeft - rawDt);
    if (G.superBoiler.timeLeft === 0) G.superBoiler.tier = 0;
  }

  if (G.trainBonus.active) {
    updateTrainBonus(dt, rawDt);
    AudioFX.engine({ active: false });
    return dt;
  }

  if (G.roundDelay > 0) {
    G.roundDelay -= dt;
    if (G.roundDelay <= 0 && G.lives > 0 && !car.active) spawnCar();
  }
  if (G.endTimer > 0) {
    G.endTimer -= rawDt;
    if (G.endTimer <= 0) {
      endGame();
      return dt;
    }
  }
  if (G.jumpTimer > 0) {
    G.jumpTimer -= rawDt;
    if (G.jumpTimer <= 0) eraJump();
  }
  if (G.lives > 0 && G.newspaperEntities.length === 0) {
    G.newspaperTimer -= dt;
    if (G.newspaperTimer <= 0) {
      spawnNewspaper();
      G.newspaperTimer = U.rand(8.5, 12.5);
    }
  }
  if (G.catches >= 3 && G.lives > 0) {
    G.hazardTimer -= dt;
    if (G.hazardTimer <= 0) {
      spawnNextHazard();
      G.hazardTimer = Math.max(3.8, U.rand(6.2, 9.2) - G.catches * 0.14);
    }
  }
  if (G.catches >= 2 && G.lives > 0 && G.superBoiler.timeLeft <= 0 && !G.trainBonus.active) {
    G.randomBonusTimer -= dt;
    if (G.randomBonusTimer <= 0) {
      if (Math.random() < 0.55) {
        startTrainBonus(true);
        return dt;
      }
      G.randomBonusTimer = U.rand(14, 22);
    }
  }

  updateCar(dt, ts);
  updateDrones(dt, ts);
  updateInverters(dt, ts);
  updateAlmanacs(dt, ts);
  updateNewspapers(dt, ts);
  for (let i = G.powerups.length - 1; i >= 0; i--) {
    const p = G.powerups[i];
    p.life -= dt;
    p.phase += dt * 2;
    if (p.life <= 0) {
      removePowerup(p);
      continue;
    }
    p.mesh.position.set(p.pos.x, p.pos.y + Math.sin(p.phase) * 0.25, p.pos.z);
    p.mesh.rotation.y += dt * 1.6;
    p.mesh.rotation.x = 0.35;
    if (p.mesh.userData.discs) {
      const discs = p.mesh.userData.discs as THREE.Mesh[];
      const pulse = 0.9 + Math.sin(G.t * 14 + p.phase) * 0.14;
      for (let d = 0; d < discs.length; d++) discs[d].scale.set(pulse, 1, pulse);
    }
    const blink = p.life < 2 ? (Math.sin(p.life * 20) > 0 ? 1 : 0.4) : 1;
    p.mesh.scale.setScalar(blink);
  }
  updateLock(rawDt);

  const c = car;
  AudioFX.engine({
    active: c.active && c.phase === 'run',
    rpm: c.rpm,
    load: c.load,
    mph: c.mph,
    pan: c.active ? panOf(c.pos) : 0,
    ts,
  });
  return dt;
}
