import { PARAMS, type QualityPreset } from '../core/params';
import { Store } from '../core/store';
import { moon } from '../render/lights';
import {
  bloomPass,
  camera,
  composer,
  fx,
  fxc,
  gameCam,
  isWebGL2,
  renderer,
  viewport,
} from '../render/renderer';
import { setRainCount } from '../render/vfx';

const adaptivePerf = { t: 0, frames: 0 };

export function resize(): void {
  const W = window.innerWidth;
  const H = window.innerHeight;
  viewport.W = W;
  viewport.H = H;
  const DPR = Math.max(0.75, Math.min(window.devicePixelRatio || 1, viewport.maxDpr) * viewport.dprScale);
  viewport.DPR = DPR;

  renderer.setPixelRatio(DPR);
  renderer.setSize(W, H, false);
  composer.setPixelRatio(DPR);
  composer.setSize(W, H);
  bloomPass.setSize(
    Math.max(1, Math.floor(W * DPR * 0.5)),
    Math.max(1, Math.floor(H * DPR * 0.5))
  );

  camera.aspect = W / H;
  camera.updateProjectionMatrix();

  gameCam.aspect = W / H;
  gameCam.fov = W < H ? 62 : 50;
  gameCam.updateProjectionMatrix();
  gameCam.updateMatrixWorld(true);

  const fxDpr = PARAMS.quality === 'baja' ? 1 : Math.min(window.devicePixelRatio || 1, viewport.maxDpr);
  viewport.fxDpr = fxDpr;
  fx.width = Math.floor(W * fxDpr);
  fx.height = Math.floor(H * fxDpr);
  fxc.setTransform(fxDpr, 0, 0, fxDpr, 0, 0);
}

export function setComposerSamples(samples: number): void {
  const target = isWebGL2 ? samples : 0;
  [composer.renderTarget1, composer.renderTarget2].forEach((t) => {
    if (t.samples !== target) {
      t.samples = target;
      t.dispose();
    }
  });
}

export function applyQuality(q: QualityPreset): void {
  PARAMS.quality = q;
  Store.set('quality', q);
  const hi = q === 'alta';
  const lo = q === 'baja';
  viewport.useComposer = !lo;
  setComposerSamples(hi ? 2 : 0);
  moon.castShadow = !lo;
  const ms = hi ? 1024 : 512;
  if (moon.shadow.mapSize.x !== ms) {
    moon.shadow.mapSize.set(ms, ms);
    if (moon.shadow.map) {
      moon.shadow.map.dispose();
      moon.shadow.map = null;
    }
  }
  setRainCount(Math.floor((hi ? 1800 : lo ? 600 : 1200) * PARAMS.rainDensity));
  viewport.maxDpr = hi ? 1.5 : lo ? 1 : 1.25;
  viewport.dprScale = 1;
  resize();
}

export function tickAdaptiveQuality(dt: number, active: boolean): void {
  if (!PARAMS.adaptive || !active) return;
  adaptivePerf.t += dt;
  adaptivePerf.frames++;
  if (adaptivePerf.t <= 1.5) return;

  const fps = adaptivePerf.frames / adaptivePerf.t;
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
  adaptivePerf.t = 0;
  adaptivePerf.frames = 0;
}
