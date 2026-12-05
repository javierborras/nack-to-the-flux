export interface TiledLayer {
  name: string;
  type: 'tilelayer' | 'objectgroup';
  width?: number;
  height?: number;
  data?: number[];
  objects?: Array<{ name: string; type: string; x: number; y: number }>;
}

export interface TiledMapJson {
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: TiledLayer[];
}

export async function loadTiledMap(url: string): Promise<TiledMapJson> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load map ${url}: ${res.status}`);
  return (await res.json()) as TiledMapJson;
}

type Mode = 'MENU' | 'PLAYING' | 'PAUSED';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const errors: string[] = [];

const state = {
  mode: 'PLAYING' as Mode,
  score: 0,
  player: { x: 160, y: 180, vx: 0, vy: 0, speed: 240 },
  width: 800,
  height: 600,
  dpr: 1,
};

const keys = new Set<string>();

function resize(): void {
  state.width = window.innerWidth;
  state.height = window.innerHeight;
  state.dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(state.width * state.dpr);
  canvas.height = Math.floor(state.height * state.dpr);
  ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
}

window.addEventListener('resize', resize);
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Escape' || e.code === 'KeyP') {
    state.mode = state.mode === 'PLAYING' ? 'PAUSED' : state.mode === 'PAUSED' ? 'PLAYING' : 'PLAYING';
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('error', (e) => errors.push(e.message));

resize();

(window as unknown as { render_game_to_text: () => string }).render_game_to_text = () =>
  JSON.stringify({
    state: state.mode,
    player: { x: Math.round(state.player.x), y: Math.round(state.player.y) },
    entities: { count: 1 },
    score: { current: state.score },
    errors,
  });

let last = 0;
function loop(ts: number): void {
  requestAnimationFrame(loop);
  const now = ts / 1000;
  const dt = last ? Math.min(0.05, now - last) : 0.016;
  last = now;

  if (state.mode === 'PLAYING') {
    const dx = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    const dy = (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0);
    state.player.x = Math.max(20, Math.min(state.width - 20, state.player.x + dx * state.player.speed * dt));
    state.player.y = Math.max(20, Math.min(state.height - 20, state.player.y + dy * state.player.speed * dt));
  }

  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, state.width, state.height);
  ctx.fillStyle = '#5fd4ff';
  ctx.fillRect(state.player.x - 16, state.player.y - 16, 32, 32);
}

requestAnimationFrame(loop);
