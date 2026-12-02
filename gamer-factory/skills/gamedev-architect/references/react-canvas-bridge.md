# React <-> Canvas / WebGL Bridge Pattern

## 1. Imperative Engine Mounting & StrictMode Safety

Never pass frame-by-frame coordinates or physics into React props/state. Mount the game engine imperatively inside a single `useEffect(..., [])`:

```tsx
export function GameViewport() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const hudMetersRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const engine = new GameEngine(container, {
      onHudDiscreteChange: (snapshot) => gameHudStore.setState(snapshot),
      onContinuousMeters: (speedPct, boostPct) => {
        // Bypass React completely for 60 Hz bars via CSS custom properties
        const el = hudMetersRef.current;
        if (!el) return;
        el.style.setProperty('--speed-pct', `${speedPct.toFixed(1)}%`);
        el.style.setProperty('--boost-pct', `${boostPct.toFixed(1)}%`);
      },
    });
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy(); // Cancels rAF, removes listeners, disconnects ResizeObserver, disposes WebGL/Audio
      engineRef.current = null;
    };
  }, []);

  return (
    <div className="relative h-dvh w-screen overflow-hidden select-none bg-black">
      <div ref={containerRef} className="fixed inset-0 h-full w-full touch-none" />
      <HudOverlay ref={hudMetersRef} engineRef={engineRef} />
    </div>
  );
}
```

### React 18/19 StrictMode Double-Mount Discipline
In dev mode, React mounts -> unmounts -> remounts every component. Ensure `engine.destroy()` is **100% synchronous and idempotent**:
- Cancel `requestAnimationFrame` and clear `ResizeObserver`.
- Remove all `window` / `document` / `canvas` event listeners.
- Remove the appended `<canvas>` from `container` (`canvas.remove()`).
- Dispose WebGL geometries, materials, textures, and close/suspend owned audio nodes.
- For async init (e.g. PixiJS v8 `await app.init()` or GLTF loading), pass an `AbortSignal` / `disposed` flag checked immediately after every `await`.

## 2. `ResizeObserver` & Capped Device Pixel Ratio

Use `ResizeObserver` on the mount container rather than `window.resize` alone (handles sidebars, CSS layout transitions, and mobile orientation):

```ts
const resizeObserver = new ResizeObserver((entries) => {
  const rect = entries[0]?.contentRect;
  if (!rect || rect.width === 0 || rect.height === 0) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  engine.resize(rect.width, rect.height, dpr);
});
resizeObserver.observe(container);
```

## 3. Discrete vs. Continuous HUD Synchronization

| Data Kind | Examples | Correct Channel |
| --- | --- | --- |
| **Discrete Events** | `score`, `lives`, `wave`, `mode` (`MENU \| PLAYING \| PAUSED \| GAME_OVER`) | External store (`useSyncExternalStore` / Zustand) updated **only** when value changes |
| **60 Hz Continuous Meters** | Speedometer fill, boost bar, lock-on ring, stamina bar | Direct CSS custom properties (`el.style.setProperty('--pct', ...)`) or DOM `ref` mutation with dirty check |
| **React -> Engine Commands** | Start game, pause, retry, mute, change quality preset | Imperative methods on `engineRef.current` (e.g. `engineRef.current?.startRun()`) |

### Minimal Zero-Dep `useSyncExternalStore` Bridge
```ts
type Listener = () => void;

export function createExternalStore<T extends object>(initial: T) {
  let state = initial;
  const listeners = new Set<Listener>();
  return {
    getSnapshot: () => state,
    subscribe: (fn: Listener) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    patch: (next: Partial<T>) => {
      // Only notify subscribers when at least one field actually changed
      let changed = false;
      for (const k in next) {
        if (!Object.is(state[k], next[k])) { changed = true; break; }
      }
      if (!changed) return;
      state = { ...state, ...next };
      listeners.forEach((l) => l());
    },
  };
}
```
Subscribe atomically in React: `const mode = useSyncExternalStore(store.subscribe, () => store.getSnapshot().mode);` (or use Zustand selectors).

## 4. Non-Blocking Overlay Layering (Tailwind / CSS)

- **Canvas Layer:** `fixed inset-0 z-0 h-full w-full block touch-none`
- **HUD Layer:** `fixed inset-0 z-10 pointer-events-none select-none flex flex-col justify-between p-4`
- **Interactive HUD Controls** (pause, mute, mobile buttons): explicitly add `pointer-events-auto` ONLY on the clickable button/panel.
- **Modals (`TITLE`, `PAUSED`, `GAME_OVER`):** `fixed inset-0 z-20 pointer-events-auto flex items-center justify-center bg-black/70 backdrop-blur-sm`
