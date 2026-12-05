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
