import * as THREE from 'three';
import { AudioFX } from '../audio/engine';
import { LORE_CONFIG } from '../config/lore.config';
import { $, noise1, U, V3 } from '../core/math';
import { PARAMS } from '../core/params';
import { resize, setComposerSamples } from '../core/quality';
import { G, MODE } from '../core/state';
import { vehicle } from '../models/interceptor';
import { updateFxLight } from '../render/lights';
import { PAL, setSkyFlash, updatePalette } from '../render/palette';
import {
  camera,
  composer,
  filmPass,
  renderer,
  scene,
  viewport,
} from '../render/renderer';
import {
  flares,
  glow,
  lightning,
  rainLight,
  rifts,
  smoke,
  updateRain,
  updateWakes,
  wakes,
} from '../render/vfx';
import { sky, updateActiveLandscape } from '../render/world';
import { _a, _b, updatePlayCamera } from '../sim/camera';
import { car } from '../sim/drivetrain';
import { updatePlaying } from '../sim/gameCycle';
import { updateCafeArcade } from '../arcade/cafeArcadeController';
import { drawOverlay, tickToast, updateHUD } from '../ui/hud';
import { updateIntro, updateTitle } from '../ui/intro';
import { updateShowcase } from '../ui/showcase';

let last = 0;
let fpsS = 60;
const perf = { t: 0, frames: 0 };
const _stormFrom = V3();
const _stormTo = V3();
const DELAY_CAP = 32;
const delayX = new Float32Array(DELAY_CAP);
const delayY = new Float32Array(DELAY_CAP);
let delayHead = 0;
let delayInit = false;
let delayAcc = 0;

function step(dt: number): void {
  G.t += dt;
  G.trauma = Math.max(0, G.trauma - dt * 1.6);
  if (G.flashA > 0) G.flashA = Math.max(0, G.flashA - dt * 2.2);
  tickToast(dt);

  let fxDt = dt;
  switch (G.mode) {
    case MODE.INTRO:
      updateIntro(dt);
      break;
    case MODE.TITLE:
    case MODE.OVER:
      updateTitle(dt);
      break;
    case MODE.PLAYING:
      fxDt = updatePlaying(dt);
      break;
    case MODE.SHOWCASE:
      updateShowcase(dt);
      updateFxLight(fxDt);
      glow.update(fxDt);
      updateRain(dt, 0, PAL.cur.lamp);
      AudioFX.ambience(0, 0);
      return;
    case MODE.ARCADE:
      updateCafeArcade(dt);
      updateFxLight(fxDt);
      glow.update(fxDt);
      updateRain(dt, 0, PAL.cur.lamp);
      AudioFX.ambience(0, 0);
      return;
    default:
      break;
  }
  if (G.mode === MODE.PAUSED) return;
  if (G.mode === MODE.BOOT) {
    updateTitle(dt);
  }

  if (G.mode === MODE.PLAYING) {
    updatePlayCamera(dt);
    if (car.active) {
      vehicle.root.position.copy(car.pos);
      vehicle.root.position.y += Math.sin(G.t * 2.2) * 0.1;
      vehicle.root.quaternion.copy(car.q);
      const s = car.matT > 0 ? U.easeOutBack(U.clamp(1 - car.matT / 0.4, 0, 1)) : 1;
      const stretch = car.phase === 'escape' ? 1 + (1 - Math.max(0, car.escT) / 0.3) * 2.5 : 1;
      vehicle.root.scale.set(Math.max(0.001, s), Math.max(0.001, s), Math.max(0.001, s * stretch));
      vehicle.update(fxDt, G.t, {
        charge: car.phase === 'escape' ? 1 : car.charge,
        thrust: car.phase === 'run' ? car.load : 1,
      });
    }
  } else {
    vehicle.root.scale.setScalar(1);
  }

  const cosmic = G.mode === MODE.PLAYING && G.trainBonus.active;

  // Ambient storm
  G.stormT -= dt;
  if (G.stormT <= 0) {
    G.stormT = U.rand(7, 15);
    if (!cosmic && PAL.cur.rain > 0.7 && G.mode !== MODE.INTRO) {
      const x = U.rand(-160, 160);
      const z = U.rand(-460, -260);
      lightning.strike(
        _stormFrom.set(x, 170, z),
        _stormTo.set(x + U.rand(-30, 30), U.rand(30, 70), z + U.rand(-20, 20)),
        { dist: U.rand(0.5, 1) }
      );
    }
  }

  setSkyFlash(lightning.update(fxDt));
  updateFxLight(fxDt);
  glow.update(fxDt);
  smoke.update(fxDt);
  flares.update(fxDt);
  rifts.update(fxDt, G.t);
  updateWakes(fxDt);
  updatePalette(dt, cosmic, cosmic ? U.clamp(G.trainBonus.overdrive / 4, 0, 1) : 0);
  updateActiveLandscape(fxDt, G.t);

  // Interceptor headlights illuminating rain
  rainLight.on = vehicle.root.visible;
  if (rainLight.on) {
    _a.set(0, 0.5, 2.6).applyQuaternion(vehicle.root.quaternion).add(vehicle.root.position);
    _b.set(0, -0.12, 1).applyQuaternion(vehicle.root.quaternion).normalize();
    Object.assign(rainLight, { x: _a.x, y: _a.y, z: _a.z, fx: _b.x, fy: _b.y, fz: _b.z, k: 1 });
  }
  updateRain(dt, cosmic ? 0 : PAL.cur.rain * PARAMS.rainDensity, PAL.cur.lamp);
  AudioFX.ambience(cosmic ? 0 : PAL.cur.rain * PARAMS.rainDensity, cosmic ? 0.12 : 0.6);

  for (let i = G.popups.length - 1; i >= 0; i--) {
    G.popups[i].life -= dt;
    if (G.popups[i].life <= 0) {
      G.popups[i] = G.popups[G.popups.length - 1];
      G.popups.pop();
    }
  }

  // Subjective reticle offset + temporal inversion + edge-pressure relaxation + interference jitter
  const inv = G.mode === MODE.PLAYING && G.inversion > 0;
  const mx = inv ? viewport.W - G.pointer.x : G.pointer.x;
  const my = inv ? viewport.H - G.pointer.y : G.pointer.y;

  const edge = 10;
  const slide = 1150 * dt;
  if (G.inputMode !== 'touch') {
    if (mx <= edge && G.retOffset.x > 0) G.retOffset.x = Math.max(0, G.retOffset.x - slide);
    else if (mx >= viewport.W - edge && G.retOffset.x < 0) G.retOffset.x = Math.min(0, G.retOffset.x + slide);
    if (my <= edge && G.retOffset.y > 0) G.retOffset.y = Math.max(0, G.retOffset.y - slide);
    else if (my >= viewport.H - edge && G.retOffset.y < 0) G.retOffset.y = Math.min(0, G.retOffset.y + slide);
  }

  G.retOffset.x = U.clamp(G.retOffset.x, -mx, viewport.W - mx);
  G.retOffset.y = U.clamp(G.retOffset.y, -my, viewport.H - my);
  const tx = mx + G.retOffset.x;
  const ty = my + G.retOffset.y;
  G.retGhost.x = tx;
  G.retGhost.y = ty;

  if (!delayInit || G.mode !== MODE.PLAYING) {
    for (let i = 0; i < DELAY_CAP; i++) {
      delayX[i] = tx;
      delayY[i] = ty;
    }
    delayHead = 0;
    delayAcc = 0;
    delayInit = true;
  } else {
    delayAcc += dt;
    while (delayAcc >= 1 / 60) {
      delayAcc -= 1 / 60;
      delayHead = (delayHead + 1) % DELAY_CAP;
      delayX[delayHead] = tx;
      delayY[delayHead] = ty;
    }
  }

  const paradoxActive = G.mode === MODE.PLAYING && G.paradoxDelay > 0;
  const lagIdx = (delayHead - 14 + DELAY_CAP) % DELAY_CAP;
  const targetX = paradoxActive ? delayX[lagIdx] : tx;
  const targetY = paradoxActive ? delayY[lagIdx] : ty;
  const k = 1 - Math.exp(-(paradoxActive ? 8.5 : 22) * dt);
  G.retPrev.x = G.ret.x;
  G.retPrev.y = G.ret.y;
  G.ret.x += (targetX - G.ret.x) * k;
  G.ret.y += (targetY - G.ret.y) * k;
  if (G.interference > 0) {
    const a = 34 * Math.min(1, G.interference);
    G.ret.x += noise1(G.t * 7) * a * dt * 9;
    G.ret.y += noise1(G.t * 8 + 4) * a * dt * 9;
  }
  G.ret.x = U.clamp(G.ret.x, 0, viewport.W);
  G.ret.y = U.clamp(G.ret.y, 0, viewport.H);
  if (G.retJumpFx.t > 0) G.retJumpFx.t = Math.max(0, G.retJumpFx.t - dt);
}

function render(): void {
  if (sky.visible) sky.position.copy(camera.position);
  const sc =
    (viewport.DPR * viewport.H) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)));
  glow.mat.uniforms.uScale.value = sc;
  smoke.mat.uniforms.uScale.value = sc;
  filmPass.uniforms.uTime.value = G.t;
  if (viewport.useComposer) composer.render();
  else renderer.render(scene, camera);
  drawOverlay();
}

export function startLoop(): void {
  requestAnimationFrame(frame);
}

export function frame(ts: number): void {
  requestAnimationFrame(frame);
  const now = ts / 1000;
  const dt = last ? Math.min(0.05, now - last) : 0.016;
  last = now;
  fpsS = U.damp(fpsS, 1 / Math.max(dt, 1e-4), 3, dt);

  step(dt);
  if (
    G.mode === MODE.PLAYING ||
    G.mode === MODE.TITLE ||
    G.mode === MODE.OVER ||
    G.mode === MODE.PAUSED
  ) {
    updateHUD();
  }
  render();

  if (PARAMS.adaptive && G.mode === MODE.PLAYING) {
    perf.t += dt;
    perf.frames++;
    if (perf.t > 1.5) {
      const fps = perf.frames / perf.t;
      if (fps < 48) {
        if (composer.renderTarget1.samples > 0) {
          setComposerSamples(0);
        } else if (viewport.dprScale > 0.55) {
          viewport.dprScale = Math.max(0.55, viewport.dprScale - 0.15);
          resize();
        }
      } else if (fps > 57 && viewport.dprScale < 1) {
        viewport.dprScale = Math.min(1, viewport.dprScale + 0.1);
        resize();
      }
      perf.t = 0;
      perf.frames = 0;
    }
  }

  if (G.debug) {
    const info = renderer.info.render;
    const D = LORE_CONFIG.debugLabels;
    const lockLabel = G.lock.target
      ? typeof G.lock.target === 'string'
        ? G.lock.target
        : G.lock.target.type
      : D.none;
    $('dbg').textContent =
      `${D.header}\n` +
      `${D.fps} ${Math.round(fpsS)}  ${D.dt} ${(dt * 1000).toFixed(1)} ms  ${D.dpr} ${viewport.DPR.toFixed(2)}\n` +
      `${D.mode} ${G.mode}  ${D.quality} ${PARAMS.quality}  ${D.trauma} ${G.trauma.toFixed(2)}\n` +
      `${D.draw} ${info.calls}  ${D.tris} ${(info.triangles / 1000).toFixed(1)}k\n` +
      `${D.particles} ${glow.n}/${glow.max}  ${D.smoke} ${smoke.n}  ${D.wakes} ${wakes.length}\n` +
      `${D.vehicle} ${car.phase}  ${car.mph.toFixed(1)} ${LORE_CONFIG.hudLabels.speedUnit}  ${LORE_CONFIG.overlayLabels.gearPrefix}${car.gear}  ${Math.round(car.rpm)} ${LORE_CONFIG.hudLabels.rpm}\n` +
      `${D.lock} ${lockLabel} ${(G.lock.p * 100).toFixed(0)}%`;
  }
}
