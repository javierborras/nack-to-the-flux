import * as THREE from 'three';
import { AudioFX } from '../audio/engine';
import { U, V3 } from '../core/math';
import { PARAMS } from '../core/params';
import { G, MODE } from '../core/state';
import { vehicle } from '../models/interceptor';
import { updateFxLight } from '../render/lights';
import { PAL, setSkyFlash, updatePalette } from '../render/palette';
import {
  camera,
  composer,
  filmPass,
  fxc,
  renderer,
  scene,
  viewport,
} from '../render/renderer';
import {
  flames,
  flares,
  glow,
  jumpBursts,
  lightning,
  rainLight,
  rifts,
  smoke,
  updateRain,
  updateWakes,
} from '../render/vfx';
import { sky, updateActiveLandscape } from '../render/world';
import { _a, _b, updatePlayCamera } from '../sim/camera';
import { car } from '../sim/drivetrain';
import { updateDebugOverlay } from '../ui/debugOverlay';
import { tickToast, updateHUD } from '../ui/hud';
import { tickAdaptiveQuality } from './AdaptiveQuality';
import { updateReticle } from './ReticleController';
import { sceneManager } from './SceneManager';

let last = 0;
let fpsS = 60;
let rafId = 0;
let running = false;
const _stormFrom = V3();
const _stormTo = V3();

function step(dt: number): void {
  G.t += dt;
  G.trauma = Math.max(0, G.trauma - dt * 1.6);
  if (G.flashA > 0) G.flashA = Math.max(0, G.flashA - dt * 2.2);
  tickToast(dt);

  const activeScene = sceneManager.getActive();
  const sceneDt = activeScene?.update(dt);
  const fxDt = typeof sceneDt === 'number' ? sceneDt : dt;

  if (activeScene?.isolatesWorld) {
    updateFxLight(fxDt);
    glow.update(fxDt);
    flames.update(fxDt);
    smoke.update(fxDt);
    flares.update(fxDt);
    jumpBursts.update(fxDt);
    updateWakes(fxDt);
    updateRain(dt, 0, PAL.cur.lamp);
    AudioFX.ambience(0, 0);
    return;
  }

  if (G.mode === MODE.PAUSED) return;

  if (G.mode === MODE.PLAYING) {
    updatePlayCamera(dt);
    if (car.active) {
      vehicle.root.position.copy(car.pos);
      vehicle.root.position.y += Math.sin(G.t * 2.2) * 0.1;
      vehicle.root.quaternion.copy(car.q);
      const s = car.matT > 0 ? U.easeOutBack(U.clamp(1 - car.matT / 0.4, 0, 1)) : 1;
      vehicle.root.scale.setScalar(Math.max(0.001, s));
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
  flames.update(fxDt);
  smoke.update(fxDt);
  flares.update(fxDt);
  jumpBursts.update(fxDt);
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

  updateReticle(dt);
}

function render(): void {
  if (sky.visible) sky.position.copy(camera.position);
  const sc =
    (viewport.DPR * viewport.H) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)));
  glow.mat.uniforms.uScale.value = sc;
  flames.mat.uniforms.uScale.value = sc;
  smoke.mat.uniforms.uScale.value = sc;
  filmPass.uniforms.uTime.value = G.t;
  if (viewport.useComposer) composer.render();
  else renderer.render(scene, camera);

  fxc.clearRect(0, 0, viewport.W, viewport.H);
  sceneManager.getActive()?.renderOverlay?.(fxc);
}

export function startLoop(): void {
  if (running) return;
  running = true;
  rafId = requestAnimationFrame(frame);
}

export function stopLoop(): void {
  running = false;
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = 0;
  }
}

export function frame(ts: number): void {
  if (!running) return;
  rafId = requestAnimationFrame(frame);
  const now = ts / 1000;
  const dt = last ? Math.min(0.05, now - last) : 0.016;
  last = now;
  fpsS = U.damp(fpsS, 1 / Math.max(dt, 1e-4), 3, dt);

  step(dt);
  if (sceneManager.getActive()?.syncsHud) {
    updateHUD();
  }
  render();

  tickAdaptiveQuality(dt, G.mode === MODE.PLAYING);
  updateDebugOverlay(fpsS, dt);
}
