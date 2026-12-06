import { AudioFX } from '../audio/engine';
import { LORE_CONFIG } from '../config/lore.config';
import { PARAMS } from '../core/params';
import { G, MODE, setMode } from '../core/state';
import { applyQuality } from '../engine/AdaptiveQuality';
import { startLoop } from '../engine/GameLoop';
import { bindInput } from '../engine/InputRouter';
import { setEraVisuals } from '../render/palette';
import { bloomPass, canvas } from '../render/renderer';
import { registerAllScenes } from '../scenes';
import { initCosmicTrainSystem } from '../sim/systems/CosmicTrainSystem';
import { $ } from '../ui/dom';
import { setupGUI } from '../ui/gui';
import { initHudSubscribers, renderLogbook, updateHUD } from '../ui/hud';
import { hydrateUI } from '../ui/hydrate';
import { startIntro } from '../ui/intro';
import { initModeView } from '../ui/modeView';
import { bindUIControls } from '../ui/uiBindings';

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
  initModeView(canvas);
  initHudSubscribers();
  initCosmicTrainSystem();
  registerAllScenes(beginFromBoot);
  AudioFX.refreshIcon();
  setEraVisuals(G.homeEra, true);
  applyQuality(PARAMS.quality);
  bloomPass.strength = PARAMS.bloom;
  setupGUI();
  renderLogbook();
  updateHUD();
  setMode(MODE.BOOT);
  bindUIControls();
  bindInput();
  startLoop();
  G.bootReady = true;
  $('bootMsg').textContent = LORE_CONFIG.bootScreen.readyMsg;
  $('bootBtn').classList.remove('hidden');
  $('bootBtn').addEventListener('click', beginFromBoot);
}
