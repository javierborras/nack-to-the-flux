import * as THREE from 'three';
import { AudioFX } from '../audio/engine';
import { LORE_CONFIG } from '../config/lore.config';
import { $ } from '../core/math';
import { ERAS, G, MODE, setMode } from '../core/state';
import { Store } from '../core/store';
import { vehicle } from '../models/interceptor';
import { setEraVisuals } from '../render/palette';
import { CAM_BASE, camera, camLook, canvas, LOOK_BASE } from '../render/renderer';
import { renderMenu, showToast, updateHUD } from '../ui/hud';
import { fmt } from '../ui/hudStore';
import { panOf } from './camera';
import { car } from './drivetrain';
import {
  clearWorldFx,
  eraJump,
  removePowerup,
  spawnCar,
  spawnTrain,
  updateCar,
  updateDrones,
  updateInverters,
  updateTrain,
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
    hitStop: 0,
    trauma: 0,
    riftCharge: 0,
    roundDelay: 0.7,
    endTimer: 0,
    trainTimer: -1,
    jumpTimer: -1,
    firstCatch: false,
    fovKick: 0,
  });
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
  G.ret.x = G.pointer.x;
  G.ret.y = G.pointer.y;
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
  AudioFX.gameOver();
  if (G.score > G.best) {
    G.best = G.score;
    Store.set('best', G.best);
  }
  renderMenu('over');
}

export function pauseGame(): void {
  if (G.mode !== MODE.PLAYING) return;
  setMode(MODE.PAUSED, canvas);
  AudioFX.engine({ active: false });
}

export function resumeGame(): void {
  if (G.mode === MODE.PAUSED) setMode(MODE.PLAYING, canvas);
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
      G.retOffset.x = 0;
      G.retOffset.y = 0;
    }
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
  if (G.trainTimer > 0) {
    G.trainTimer -= rawDt;
    if (G.trainTimer <= 0 && !G.train) spawnTrain();
  }

  updateCar(dt, ts);
  updateDrones(dt, ts);
  updateInverters(dt, ts);
  updateTrain(dt, ts);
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
