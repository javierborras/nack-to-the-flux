# System Overview

**88 MPH: Flux Chase** is structured as a layered,acyclic ES module graph designed to preserve deterministic physics, a constant GPU shader state, and strict decoupling between narrative content and engine code.

## Layered Module Architecture

```text
src/
  config/   -> lore.config.ts (data-only narrative, eras, intro acts, UI strings)
  core/     -> math.ts, store.ts, params.ts, state.ts, quality.ts, loop.ts, boot.ts
  audio/    -> engine.ts (Web Audio DSP graph)
  render/   -> renderer.ts, textures.ts, lights.ts, world.ts, vfx.ts, palette.ts
  models/   -> interceptor.ts, locomotive.ts, items.ts
  sim/      -> drivetrain.ts, camera.ts, interceptor.ts, lock.ts, gameCycle.ts, input.ts
  ui/       -> hudStore.ts, hydrate.ts, hud.ts, intro.ts, gui.ts
```

### Dependency Flow

```mermaid
flowchart TD
  Main["src/main.ts"] --> Boot["core/boot.ts"]
  Boot --> Hydrate["ui/hydrate.ts"]
  Boot --> Quality["core/quality.ts"]
  Boot --> GUI["ui/gui.ts"]
  Boot --> Input["sim/input.ts"]
  Boot --> Loop["core/loop.ts"]
  Loop --> Intro["ui/intro.ts"]
  Loop --> GameCycle["sim/gameCycle.ts"]
  Loop --> HUD["ui/hud.ts"]
  Loop --> VFX["render/vfx.ts"]
  Loop --> Palette["render/palette.ts"]
  GameCycle --> SimCar["sim/interceptor.ts"]
  GameCycle --> Lock["sim/lock.ts"]
  SimCar --> Drivetrain["sim/drivetrain.ts"]
  SimCar --> Models["models/*"]
  Models --> Render["render/renderer.ts & textures.ts"]
  Palette --> World["render/world.ts & lights.ts"]
  Hydrate --> Lore["config/lore.config.ts"]
  HUD --> HudStore["ui/hudStore.ts"]
```

To prevent Temporal Dead Zone (TDZ) issues across modules, `ui/hud.ts` uses an injected callback `setOnEraSelect()` wired by `sim/input.ts` rather than importing `sim/gameCycle.ts` directly.

## Boot Sequence

1. `src/main.ts` imports `src/styles/main.css` and invokes `init()` from `src/core/boot.ts`.
2. `hydrateUI()` populates all static DOM text nodes, `document.title`, tooltips, and modal templates from `LORE_CONFIG`.
3. `AudioFX.refreshIcon()` syncs the initial mute SVG state.
4. `setEraVisuals(G.homeEra, true)` applies the starting era palette and generates the initial `PMREMGenerator` environment map.
5. `applyQuality(PARAMS.quality)` configures MSAA samples, shadow map size, rain count, and `maxDpr`, and calls `resize()` (which runs `gameCam.updateMatrixWorld(true)`).
6. `bloomPass.strength` is applied and `setupGUI()` creates the collapsed `lil-gui` calibrator.
7. `renderLogbook()`, `updateHUD()`, `setMode(MODE.BOOT, canvas)`, `bindInput(beginFromBoot)`, and `startLoop()` complete startup and reveal `#bootBtn`.

## Finite State Machine (FSM)

All mode transitions flow through `setMode(m, canvas)` in `src/core/state.ts`, which toggles `body.cine`, HUD visibility, menus, and cursor locking.

```mermaid
stateDiagram-v2
  [*] --> BOOT
  BOOT --> INTRO: Click #bootBtn or Space/Enter
  INTRO --> TITLE: 4 acts complete (11.2s) or Skip
  TITLE --> PLAYING: Start pursuit or select era
  PLAYING --> PAUSED: Esc, P, blur, or hidden tab
  PAUSED --> PLAYING: Esc, P, or Resume
  PAUSED --> INTRO: Replay intro
  PLAYING --> OVER: Lives reach 0 after escape
  OVER --> PLAYING: Retry pursuit or Space/Enter
  TITLE --> INTRO: Replay intro button
```

## Frame Loop & Adaptive DPR

Each `requestAnimationFrame` callback executes `frame(ts)` in `src/core/loop.ts`:

1. **Delta Clamping:** `dt = last ? Math.min(0.05, now - last) : 0.016`.
2. **Simulation (`step(dt)`):** Updates `G.t`, decays `G.trauma` and `G.flashA`, ticks toast timers, dispatches active `MODE` update (`updateIntro`, `updateTitle`, or `updatePlaying`), updates ambient storm lightning, `fxLight`, particle/flare/rift/wake/palette/rain systems, popup decay (swap-and-pop), and reticle inertia.
3. **HUD Sync:** Calls `updateHUD()` for `PLAYING`, `TITLE`, `OVER`, or `PAUSED` modes via dirty-checked `HudStore` writes.
4. **Render (`render()`):** Centers `sky` on `camera.position`, updates particle `uScale`, updates `filmPass.uniforms.uTime`, runs `composer.render()` (or `renderer.render(scene, camera)` on `'baja'`), and draws the 2D `hudfx` canvas overlay (`drawOverlay()`).
5. **Adaptive Resolution:** When `PARAMS.adaptive` is enabled during `MODE.PLAYING`, average FPS is sampled over `2.5 s` windows: if `< 44` FPS, `dprScale` drops by `0.15` (floor `0.6`); if `> 58` FPS, it recovers by `0.1` (cap `1.0`).
