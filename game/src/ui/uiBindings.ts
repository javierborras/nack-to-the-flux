import { enterCafeArcade } from '../arcade/cafeArcadeController';
import { AudioFX } from '../audio/engine';
import { toggleEffectsReduced } from '../core/params';
import { G } from '../core/state';
import { resumeGame, startGame } from '../sim/gameCycle';
import {
  enterVoyageMode,
  exitVoyageMode,
  restartVoyage,
  toggleVoyageFlightMode,
} from '../voyage/voyageController';
import { $, byId } from './dom';
import { renderLogbook, setOnEraSelect } from './hud';
import { syncMotionButtonsUI } from './hydrate';
import { endIntro, startIntro } from './intro';
import { initShowcaseUI } from './showcase';

/** Binds all DOM HUD/menu buttons and UI callbacks outside the input router. */
export function bindUIControls(): void {
  setOnEraSelect((idx) => startGame(idx));
  initShowcaseUI();

  $('eraBtn').addEventListener('click', () => {
    G.drawerOpen = !G.drawerOpen;
    $('drawer').classList.toggle('open', G.drawerOpen);
    $('eraBtn').setAttribute('aria-expanded', String(G.drawerOpen));
    $('eraArrow').textContent = G.drawerOpen ? '▴' : '▾';
    renderLogbook();
  });
  $('muteBtn').addEventListener('click', () => {
    AudioFX.init();
    AudioFX.toggleMute();
  });
  byId('homeMuteBtn')?.addEventListener('click', () => {
    AudioFX.init();
    AudioFX.toggleMute();
  });
  const onToggleMotion = (): void => {
    AudioFX.init();
    AudioFX.ui();
    toggleEffectsReduced();
    syncMotionButtonsUI();
  };
  byId('homeMotionBtn')?.addEventListener('click', onToggleMotion);
  byId('pauseMotionBtn')?.addEventListener('click', onToggleMotion);
  $('skipBtn').addEventListener('click', () => endIntro());
  $('startBtn').addEventListener('click', () => {
    AudioFX.ui();
    startGame(G.homeEra);
  });
  byId('arcadeBtn')?.addEventListener('click', () => {
    AudioFX.init();
    AudioFX.ui();
    enterCafeArcade();
  });
  byId('voyageBtn')?.addEventListener('click', () => {
    AudioFX.init();
    AudioFX.ui();
    enterVoyageMode();
  });
  const stopBtnDown = (id: string, onClick: () => void): void => {
    const el = byId(id);
    if (!el) return;
    el.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation();
    });
    el.addEventListener('click', () => {
      onClick();
    });
  };
  stopBtnDown('voyageToggleBtn', () => {
    toggleVoyageFlightMode();
  });
  stopBtnDown('voyTakeoffBtn', () => {
    toggleVoyageFlightMode();
  });
  byId('voyageRestartBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    restartVoyage();
  });
  byId('voyageExitBtn')?.addEventListener('click', () => {
    AudioFX.ui();
    exitVoyageMode();
  });
  $('introBtn').addEventListener('click', () => startIntro());
  $('resumeBtn').addEventListener('click', () => resumeGame());
  $('restartBtn').addEventListener('click', () => startGame(G.homeEra));
  $('pauseIntroBtn').addEventListener('click', () => startIntro());
}
