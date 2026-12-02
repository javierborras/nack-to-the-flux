# Unified Input, Diegetic HUD, Cinematics & Live Debug Reference

## 1. Unified Input Manager (Keyboard, Pointer, Touch, Gamepad)

Normalize all input sources into a single frame-sampled `InputSnapshot` so gameplay logic never branches per device:

- **Pointer + Touch Unification:** Listen to `pointermove`, `pointerdown`, `pointerup`, and `pointercancel` on the canvas/window with `touch-action: none` on the canvas. On `pointerdown` with `e.pointerType === 'touch'`, snap aim/reticle coordinates immediately so touch players do not fight pointer inertia.
- **Keyboard Discipline:** Track `keysDown` (`Set<string>`) and `keysJustPressed` (cleared at the end of each fixed physics tick, **never** inside `render()`). Ignore `e.repeat` for jump/action triggers.
- **Prevention of Page Scroll:** Call `e.preventDefault()` on `Space`, `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight` when `state.mode === 'PLAYING'`.
- **Virtual Touch Controls:** Render virtual stick/action buttons only when `matchMedia('(pointer: coarse)').matches` or after the first touch event, inside the `pointer-events-auto` HUD layer.

## 2. The 70% Clear Viewport Rule & Zero-Thrash Vanilla `HudStore`

Keep the central 70% of the viewport clear for gameplay readability:
- **Top-Left:** Score, combo/streak, wave, collapsible lore/era drawer.
- **Top-Right:** Speedometer / resources (`font-variant-numeric: tabular-nums`), audio mute toggle, pause button.
- **Bottom-Center:** Compact stability/stamina meter and transient story/objective toasts.

### Zero-Thrash Vanilla DOM Cache (`HudStore`)
Never assign `el.textContent` or `el.style.*` unconditionally inside `requestAnimationFrame`:

```ts
export class HudStore {
  private cache = new Map<string, string>();

  setText(id: string, value: string): void {
    if (this.cache.get(id) === value) return;
    this.cache.set(id, value);
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  setStyle(id: string, prop: 'width' | 'color' | 'opacity' | 'transform', value: string): void {
    const key = `${id}:${prop}`;
    if (this.cache.get(key) === value) return;
    this.cache.set(key, value);
    const el = document.getElementById(id);
    if (el) el.style[prop] = value;
  }
}
```

## 3. Declarative Multi-Act Cinematic Director (`TimelineTrack`)

Drive intro/cutscene sequences declaratively from `LORE_CONFIG.introActs`:
- **Letterbox Bars:** Smooth CSS transform (`#lbTop`, `#lbBot`) toggled by `body.cine`.
- **Clean Cut Transitions:** Flash alpha (`0.9`, reduced under `prefers-reduced-motion`) when switching acts (`ai !== intro.act`) and swap environment palettes behind the flash.
- **One-Shot Cue Gates:** Use a `fired` boolean map so audio stingers, lightning bolts, and camera cuts run exactly once per act.
- **Instant Skip:** Always bind `Space` / `Enter` and a visible `#skipBtn` corner pill to `endIntro()`.

```ts
export interface TimelineCue {
  id: string;
  atSeconds: number;
  fired: boolean;
  run: () => void;
}
```

## 4. Accessibility, `F3` Telemetry & Collapsed `lil-gui`

- **`prefers-reduced-motion: reduce`:** Scale camera trauma shake down (`0.25x`), cap full-screen flash alpha (`0.4x`), and disable rapid strobing.
- **`F3` Live Telemetry Overlay:** Toggle a compact monospace readout (`z-30 pointer-events-none`) displaying FPS, frame `dt` (ms), active DPR, draw calls / triangle count (3D) or active entity/pool counts (2D), and FSM mode.
- **Collapsed `lil-gui` Calibrator:** For rapid physics/shader tuning, mount `new GUI({ title: 'Engine Tuning' })` and immediately call `.close()` so players see a clean viewport while designers can tune live parameters.
