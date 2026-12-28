import GUI from 'lil-gui';
import { LORE_CONFIG } from '../config/lore.config';
import { PARAMS, type HolomaxMode, type QualityPreset } from '../core/params';
import { Store } from '../core/store';
import { applyQuality } from '../engine/AdaptiveQuality';
import { bloomPass, filmPass, renderer } from '../render/renderer';

export function setupGUI(): void {
  try {
    const L = LORE_CONFIG.guiLabels;
    const gui = new GUI({ title: L.title });
    gui.close();

    const gfx = gui.addFolder(L.graphicsFolder);
    const qualityMap: Record<string, QualityPreset> = {
      [L.qualityOptions.alta]: 'alta',
      [L.qualityOptions.media]: 'media',
      [L.qualityOptions.baja]: 'baja',
    };
    gfx
      .add(PARAMS, 'quality', qualityMap)
      .name(L.quality)
      .onChange((v: QualityPreset) => applyQuality(v));
    gfx.add(PARAMS, 'adaptive').name(L.adaptive);
    gfx
      .add(PARAMS, 'bloom', 0, 2, 0.05)
      .name(L.bloom)
      .onChange((v: number) => {
        bloomPass.strength = v;
      });
    gfx
      .add(PARAMS, 'exposure', 0.6, 1.8, 0.01)
      .name(L.exposure)
      .onChange((v: number) => {
        renderer.toneMappingExposure = v;
      });
    gfx
      .add(PARAMS, 'grain', 0, 0.12, 0.005)
      .name(L.grain)
      .onChange((v: number) => {
        filmPass.uniforms.uGrain.value = v;
      });
    gfx
      .add(PARAMS, 'rainDensity', 0, 1.5, 0.05)
      .name(L.rainDensity)
      .onChange(() => applyQuality(PARAMS.quality));
    const holomaxMap: Record<string, HolomaxMode> = {
      [L.holomaxOptions.full]: 'full',
      [L.holomaxOptions.subtle]: 'subtle',
      [L.holomaxOptions.off]: 'off',
    };
    gfx
      .add(PARAMS, 'holomaxMode', holomaxMap)
      .name(L.holomaxMode)
      .onChange((v: HolomaxMode) => Store.set('holomaxMode', v));

    const gp = gui.addFolder(L.gameplayFolder);
    gp.add(PARAMS, 'powerBase', 10, 40, 1).name(L.powerBase);
    gp.add(PARAMS, 'lockTime', 0.15, 1.0, 0.01).name(L.lockTime);
    gp.add(PARAMS, 'agility', 0.5, 2, 0.05).name(L.agility);
    gp.add(PARAMS, 'riftRate', 0.3, 3, 0.1).name(L.riftRate);
    gp.add(PARAMS, 'shake', 0, 1.5, 0.05).name(L.shake);
    gp.add(PARAMS, 'touchSensitivity', 0.6, 3.0, 0.05)
      .name(L.touchSensitivity)
      .onChange((v: number) => Store.set('touchSensitivity', v));
    gp.add(PARAMS, 'showHitboxes').name(L.showHitboxes);
    gp.close();
  } catch {
    /* optional GUI */
  }
}
