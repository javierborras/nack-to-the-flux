import { PARAMS, type QualityPreset } from '../core/params';
import { Store } from '../core/store';
import { moon } from '../render/lights';
import {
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

  camera.aspect = W / H;
  camera.updateProjectionMatrix();

  gameCam.aspect = W / H;
  gameCam.fov = W < H ? 62 : 50;
  gameCam.updateProjectionMatrix();
  gameCam.updateMatrixWorld(true);

  const fxDpr = Math.min(window.devicePixelRatio || 1, 2);
  viewport.fxDpr = fxDpr;
  fx.width = Math.floor(W * fxDpr);
  fx.height = Math.floor(H * fxDpr);
  fxc.setTransform(fxDpr, 0, 0, fxDpr, 0, 0);
}

export function applyQuality(q: QualityPreset): void {
  PARAMS.quality = q;
  Store.set('quality', q);
  const hi = q === 'alta';
  const lo = q === 'baja';
  viewport.useComposer = !lo;
  const samples = hi && isWebGL2 ? 4 : 0;
  [composer.renderTarget1, composer.renderTarget2].forEach((t) => {
    if (t.samples !== samples) {
      t.samples = samples;
      t.dispose();
    }
  });
  moon.castShadow = !lo;
  const ms = hi ? 2048 : 1024;
  if (moon.shadow.mapSize.x !== ms) {
    moon.shadow.mapSize.set(ms, ms);
    if (moon.shadow.map) {
      moon.shadow.map.dispose();
      moon.shadow.map = null;
    }
  }
  setRainCount(Math.floor((hi ? 2600 : lo ? 900 : 1700) * PARAMS.rainDensity));
  viewport.maxDpr = hi ? 2 : lo ? 1 : 1.5;
  viewport.dprScale = 1;
  resize();
}
