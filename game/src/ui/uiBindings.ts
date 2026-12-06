import { enterCafeArcade } from '../arcade/cafeArcadeController';
import { AudioFX } from '../audio/engine';
import { G } from '../core/state';
import { resumeGame, startGame } from '../sim/gameCycle';
import { $, byId } from './dom';
import { renderLogbook, setOnEraSelect } from './hud';
import { endIntro, startIntro } from './intro';
import { initShowcaseUI } from './showcase';

/** Binds all DOM HUD/menu buttons and UI callbacks outside the input router. */
export function bindUIControls(): void {
  setOnEraSelect((idx) => startGame(idx));
  initShowcaseUI();

  $('eraBtn').addEventListener('click', () => {
    G.drawerOpen = !G.drawerOpen;
    $('drawer').classList.toggle('open', G.drawerOpen);
    $('eraArrow').textContent = G.drawerOpen ? '▴' : '▾';
    renderLogbook();
  });
  $('muteBtn').addEventListener('click', () => {
    AudioFX.init();
    AudioFX.toggleMute();
  });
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
  $('introBtn').addEventListener('click', () => startIntro());
  $('resumeBtn').addEventListener('click', () => resumeGame());
  $('restartBtn').addEventListener('click', () => startGame(G.homeEra));
  $('pauseIntroBtn').addEventListener('click', () => startIntro());
}
