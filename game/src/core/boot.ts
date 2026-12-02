import { AudioFX } from '../audio/engine';
import { LORE_CONFIG } from '../config/lore.config';
import { $ } from '../core/math';
import { PARAMS } from '../core/params';
import { applyQuality } from '../core/quality';
import { G, MODE, setMode } from '../core/state';
import { setEraVisuals } from '../render/palette';
import { bloomPass, canvas } from '../render/renderer';
import { bindInput } from '../sim/input';
import { setupGUI } from '../ui/gui';
import { renderLogbook, updateHUD } from '../ui/hud';
import { hydrateUI } from '../ui/hydrate';
import { startIntro } from '../ui/intro';
import { startLoop } from './loop';

export function beginFromBoot(): void {
  if (!G.bootReady) return;
  G.bootReady = false;
  AudioFX.init();
  $('boot').classList.add('out');
  setTimeout(() => $('boot').classList.add('hidden'), 750);
  startIntro();
}

export function init(): void {
  hydrateUI();
  AudioFX.refreshIcon();
  setEraVisuals(G.homeEra, true);
  applyQuality(PARAMS.quality);
  bloomPass.strength = PARAMS.bloom;
  setupGUI();
  renderLogbook();
  updateHUD();
  setMode(MODE.BOOT, canvas);
  bindInput(beginFromBoot);
  startLoop();
  G.bootReady = true;
  $('bootMsg').textContent = LORE_CONFIG.bootScreen.readyMsg;
  $('bootBtn').classList.remove('hidden');
  $('bootBtn').addEventListener('click', beginFromBoot);
}
