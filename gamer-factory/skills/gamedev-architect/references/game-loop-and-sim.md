# Game Loop, Timestep & Zero-GC Simulation Reference

## 1. Clamped `realDt`, Fixed Physics Accumulator & Time Dilation

Never integrate physics or hit-stop against unclamped `requestAnimationFrame` deltas, and never assume a 60 Hz monitor.

### Mode A: Fixed-Timestep Accumulator (Recommended for Platformers, Physics & Deterministic Sim)
```ts
const FIXED_DT = 1 / 60;
const MAX_ACCUM = 0.25;

let lastMs = performance.now();
let accumulator = 0;

function frame(nowMs: number): void {
  const realDt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
  lastMs = nowMs;

  if (state.mode === 'PLAYING') {
    const simDt = advanceTimeScale(realDt); // handles hit-stop & slow-mo
    accumulator = Math.min(MAX_ACCUM, accumulator + simDt);

    while (accumulator >= FIXED_DT) {
      stepPhysics(FIXED_DT);
      accumulator -= FIXED_DT;
    }
    const alpha = accumulator / FIXED_DT;
    updatePresentation(realDt, alpha);
  } else {
    updateMenuPresentation(realDt);
  }

  render(alphaOrZero);
  rafId = requestAnimationFrame(frame);
}
```

### Mode B: Variable Clamped `simDt` vs `realDt` (Continuous Arcade / 3D Pursuit)
```ts
const realDt = Math.min(0.05, (nowMs - lastMs) / 1000);

let simDt = realDt;
if (state.hitStop > 0) {
  state.hitStop = Math.max(0, state.hitStop - realDt);
  simDt = realDt * 0.04; // Near-freeze simulation while camera & HUD stay alive
}
const timeScale = state.slowMo > 0 ? 0.35 : 1.0;
const physicsDt = simDt * timeScale;
```

- **`realDt` systems:** Camera damping, trauma shake decay, HUD lock-on/reticle inertia, toast timers, pause transitions.
- **`physicsDt` systems:** Entity movement, gravity, steering, cooldowns, projectile advection, particle simulation.

## 2. Frame-Rate Independent Exponential Damping

Never write `value += (target - value) * 0.1` per frame—that runs 2.4x faster at 144 Hz than 60 Hz. Always use `damp()`:

```ts
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function dampFactor(lambda: number, dt: number): number {
  return 1 - Math.exp(-lambda * dt);
}
```

## 3. Centralized Finite State Machine (FSM)

All HUD visibility, cursor lock, audio gating, and simulation resets must flow through one `setMode(nextMode)` function:

```ts
export const GameMode = {
  BOOT: 'BOOT',
  INTRO: 'INTRO',
  TITLE: 'TITLE',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  GAME_OVER: 'GAME_OVER',
} as const;
export type GameModeType = (typeof GameMode)[keyof typeof GameMode];

export function setMode(next: GameModeType): void {
  if (state.mode === next) return;
  state.mode = next;
  // Toggle UI visibility, cursor mode, and audio state in one place
  onModeChanged?.(next);
}
```

### Mandatory Auto-Pause Safety
```ts
const onVisibilityChange = (): void => {
  if (document.hidden && state.mode === GameMode.PLAYING) {
    setMode(GameMode.PAUSED);
    audio.suspendOnHide();
  }
};
const onBlur = (): void => {
  if (state.mode === GameMode.PLAYING) {
    setMode(GameMode.PAUSED);
  }
};
```

## 4. Zero-GC Swap-and-Pop Object Pool

Never allocate or call `.filter()` / `.splice()` inside `stepPhysics()` or `render()`. Pre-allocate typed slots once at startup:

```ts
export class StructPool<T> {
  public count = 0;
  public readonly items: T[];

  constructor(capacity: number, factory: () => T, private copySlot: (dst: T, src: T) => void) {
    this.items = Array.from({ length: capacity }, factory);
  }

  acquire(): T | null {
    if (this.count >= this.items.length) return null;
    return this.items[this.count++];
  }

  releaseAt(index: number): void {
    this.count--;
    if (index !== this.count) {
      this.copySlot(this.items[index], this.items[this.count]);
    }
  }

  clear(): void {
    this.count = 0;
  }
}
```

- **Module-level scratch objects:** Declare `_vA`, `_vB`, `_rectA`, `_m4` at module scope outside functions and reuse them cleanly without re-entering across nested helper calls.
- **Avoid per-frame closures:** Do not pass inline arrow callbacks like `enemies.forEach(e => ...)` or `bullets.filter(...)` inside hot loops if they capture locals every frame; prefer indexed `for (let i = 0; i < pool.count; i++)`.
