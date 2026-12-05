import { Application, Graphics, TextureStyle } from 'pixi.js';

TextureStyle.defaultOptions.scaleMode = 'nearest';

const errors: string[] = [];
let mode: 'BOOT' | 'PLAYING' | 'PAUSED' = 'BOOT';
let score = 0;

window.addEventListener('error', (e) => errors.push(e.message));

async function boot(): Promise<void> {
  const app = new Application();
  await app.init({
    background: '#0b1020',
    resizeTo: window,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
  });
  document.body.appendChild(app.canvas);

  const player = new Graphics().rect(-16, -16, 32, 32).fill(0x5fd4ff);
  player.position.set(app.screen.width * 0.5, app.screen.height * 0.5);
  app.stage.addChild(player);

  const keys = new Set<string>();
  window.addEventListener('keydown', (e) => {
    keys.add(e.code);
    if (e.code === 'Escape' || e.code === 'KeyP') mode = mode === 'PLAYING' ? 'PAUSED' : 'PLAYING';
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  mode = 'PLAYING';
  app.ticker.add((ticker) => {
    if (mode !== 'PLAYING') return;
    const dt = Math.min(0.05, ticker.deltaMS / 1000);
    const dx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    const dy = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
    player.x += dx * 240 * dt;
    player.y += dy * 240 * dt;
  });

  (window as unknown as { render_game_to_text: () => string }).render_game_to_text = () =>
    JSON.stringify({
      state: mode,
      player: { x: Math.round(player.x), y: Math.round(player.y) },
      entities: { count: 1 },
      score: { current: score },
      errors,
    });
}

void boot();
