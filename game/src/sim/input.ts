import { AudioFX } from '../audio/engine';
import { $ } from '../core/math';
import { resize } from '../core/quality';
import { G, MODE } from '../core/state';
import { canvas } from '../render/renderer';
import { renderLogbook, setOnEraSelect } from '../ui/hud';
import { endIntro, startIntro } from '../ui/intro';
import { pauseGame, resumeGame, startGame } from './gameCycle';
import { viewport } from '../render/renderer';

function setPointer(x: number, y: number): void {
  G.pointer.x = x;
  G.pointer.y = y;
}

export function bindInput(beginFromBoot: () => void): void {
  setOnEraSelect((idx) => startGame(idx));

  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', (e: PointerEvent) => setPointer(e.clientX, e.clientY));
  canvas.addEventListener('pointerdown', (e: PointerEvent) => {
    AudioFX.init();
    setPointer(e.clientX, e.clientY);
    if (e.pointerType === 'touch') {
      G.retOffset.x = 0;
      G.retOffset.y = 0;
      const inv = G.mode === MODE.PLAYING && G.inversion > 0;
      G.ret.x = inv ? viewport.W - e.clientX : e.clientX;
      G.ret.y = inv ? viewport.H - e.clientY : e.clientY;
    }
  });

  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') G.keys.left = true;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') G.keys.right = true;
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') G.keys.up = true;
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') G.keys.down = true;
    if (e.code === 'F3') {
      e.preventDefault();
      G.debug = !G.debug;
      $('dbg').classList.toggle('hidden', !G.debug);
      return;
    }
    if (G.mode === MODE.BOOT) {
      if ((e.code === 'Space' || e.code === 'Enter') && G.bootReady) {
        e.preventDefault();
        beginFromBoot();
      }
      return;
    }
    if (e.code === 'KeyM') {
      AudioFX.toggleMute();
    } else if (e.code === 'Escape' || e.code === 'KeyP') {
      if (G.mode === MODE.PLAYING) pauseGame();
      else if (G.mode === MODE.PAUSED) resumeGame();
    } else if (e.code === 'Space' || e.code === 'Enter') {
      if (G.mode === MODE.INTRO) {
        e.preventDefault();
        endIntro();
      } else if (G.mode === MODE.TITLE || G.mode === MODE.OVER) {
        e.preventDefault();
        startGame(G.homeEra);
      }
    }
  });

  window.addEventListener('keyup', (e: KeyboardEvent) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') G.keys.left = false;
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') G.keys.right = false;
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') G.keys.up = false;
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') G.keys.down = false;
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseGame();
  });
  window.addEventListener('blur', () => {
    G.keys.left = G.keys.right = G.keys.up = G.keys.down = false;
    pauseGame();
  });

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
  $('introBtn').addEventListener('click', () => startIntro());
  $('resumeBtn').addEventListener('click', () => resumeGame());
  $('restartBtn').addEventListener('click', () => startGame(G.homeEra));
  $('pauseIntroBtn').addEventListener('click', () => startIntro());
}
