import { AudioFX } from '../audio/engine';
import { $, U } from '../core/math';
import { PARAMS } from '../core/params';
import { resize } from '../core/quality';
import { G, type InputMode, MODE } from '../core/state';
import { canvas, viewport } from '../render/renderer';
import { renderLogbook, setOnEraSelect } from '../ui/hud';
import { syncInputHint } from '../ui/hydrate';
import { endIntro, startIntro } from '../ui/intro';
import { pauseGame, resumeGame, startGame } from './gameCycle';

let activeTouchId: number | null = null;
let lastTouchX = 0;
let lastTouchY = 0;
let lastTouchTime = 0;

function setPointer(x: number, y: number): void {
  G.pointer.x = x;
  G.pointer.y = y;
}

function setInputMode(mode: InputMode): void {
  if (G.inputMode !== mode) {
    G.inputMode = mode;
    syncInputHint();
  }
}

function releaseTouch(pointerId?: number): void {
  if (pointerId === undefined || pointerId === activeTouchId) {
    activeTouchId = null;
    G.touchActive = false;
  }
}

export function bindInput(beginFromBoot: () => void): void {
  setOnEraSelect((idx) => startGame(idx));

  window.addEventListener('resize', resize);
  window.addEventListener('pointerdown', (e: PointerEvent) => {
    setInputMode(e.pointerType === 'touch' ? 'touch' : 'pointer');
  });

  window.addEventListener('pointermove', (e: PointerEvent) => {
    if (e.pointerType === 'touch') {
      if (e.pointerId !== activeTouchId) return;
      const dx = e.clientX - lastTouchX;
      const dy = e.clientY - lastTouchY;
      const dtMove = Math.max(0.004, (e.timeStamp - lastTouchTime) / 1000);
      lastTouchX = e.clientX;
      lastTouchY = e.clientY;
      lastTouchTime = e.timeStamp;
      const speed = Math.hypot(dx, dy) / dtMove;
      const accel = 1 + U.clamp((speed - 260) / 1200, 0, 0.75);
      const gain = PARAMS.touchSensitivity * accel;
      G.pointer.x = U.clamp(G.pointer.x + dx * gain, 0, viewport.W);
      G.pointer.y = U.clamp(G.pointer.y + dy * gain, 0, viewport.H);
      return;
    }
    releaseTouch();
    setInputMode('pointer');
    setPointer(e.clientX, e.clientY);
  });

  canvas.addEventListener('pointerdown', (e: PointerEvent) => {
    AudioFX.init();
    if (e.pointerType === 'touch') {
      setInputMode('touch');
      if (activeTouchId !== null) return;
      if (G.retOffset.x !== 0 || G.retOffset.y !== 0) {
        const inv = G.mode === MODE.PLAYING && G.inversion > 0;
        const curTx = U.clamp(
          (inv ? viewport.W - G.pointer.x : G.pointer.x) + G.retOffset.x,
          0,
          viewport.W
        );
        const curTy = U.clamp(
          (inv ? viewport.H - G.pointer.y : G.pointer.y) + G.retOffset.y,
          0,
          viewport.H
        );
        G.pointer.x = inv ? viewport.W - curTx : curTx;
        G.pointer.y = inv ? viewport.H - curTy : curTy;
        G.retOffset.x = 0;
        G.retOffset.y = 0;
      }
      activeTouchId = e.pointerId;
      lastTouchX = e.clientX;
      lastTouchY = e.clientY;
      lastTouchTime = e.timeStamp;
      G.touchActive = true;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* pointer capture optional */
      }
      return;
    }
    releaseTouch();
    setInputMode('pointer');
    setPointer(e.clientX, e.clientY);
  });

  window.addEventListener('pointerup', (e: PointerEvent) => releaseTouch(e.pointerId));
  window.addEventListener('pointercancel', (e: PointerEvent) => releaseTouch(e.pointerId));
  canvas.addEventListener('lostpointercapture', (e: PointerEvent) => releaseTouch(e.pointerId));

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
    if (document.hidden) {
      releaseTouch();
      pauseGame();
    }
  });
  window.addEventListener('blur', () => {
    releaseTouch();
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
