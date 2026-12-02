---
name: gamedev-architect
description: >-
  Master architect for browser games in Vite + TypeScript (Vanilla TS or React).
  Use when starting, architecting, or refactoring any HTML5 web game, designing
  the game loop, state machine, input system, React-to-Canvas bridge, HUD, or
  decoupled data/lore configuration.
---

# GameDev Architect

Direct the core architecture of 60+ FPS browser games across Vanilla TypeScript and React + TypeScript stacks, enforcing strict separation between simulation, rendering, UI, and theme data.

## 1. Routing (Progressive Disclosure)

Inspect `package.json` first and load **only** the modules required by the project:

- **Simulation loop, FSM & zero-GC pools (always read first):** [game-loop-and-sim.md](references/game-loop-and-sim.md)
- **If `react` is in `package.json`:** [react-canvas-bridge.md](references/react-canvas-bridge.md)
- **Input, diegetic HUD, cinematics & `F3`/`lil-gui` debug:** [input-and-hud.md](references/input-and-hud.md)
- **Game design slice, data tables, save schema & lore config:** [design-and-data.md](references/design-and-data.md)
- **Typed lore template:** [lore.config.template.ts](assets/lore.config.template.ts)
- **Pair with sibling skills as needed:**
  - `gamedev-2d-engine` for Canvas 2D, PixiJS, or Phaser 3.
  - `gamedev-3d-engine` for Three.js or React Three Fiber (`@react-three/fiber`).
  - `gamedev-audio-feel` for procedural Web Audio DSP, SFX, hit-stop, and trauma shake.
  - `gamedev-asset-forge` for transforming uploaded photos, sketches, or mockups (characters, items, landscapes, UI) into game-ready assets.
  - `gamedev-qa-release` for static performance audits and `itch.io` / static web packaging.

## 2. Universal Hard Invariants

1. **Simulation Isolated from UI/React:** NEVER store frame positions, velocities, timers, particle arrays, or physics state in `React.useState` or `useReducer`. The `requestAnimationFrame` loop lives in pure TypeScript modules outside React reconciliation.
2. **Clamped & Fixed Timestep:** Always clamp `realDt = Math.min(dt, 0.05)`. Drive deterministic physics/platforming from a fixed-step accumulator (`FIXED_DT = 1 / 60`), separate `simDt` (hit-stop/slow-mo scaled) from `realDt` (camera, HUD, reticle), and use frame-rate-independent exponential damping `1 - Math.exp(-lambda * dt)`.
3. **Zero-GC Hot Loops:** Never allocate vectors, matrices, colors, closures, or call `.filter()` / `.splice()` inside `update()` or `render()`. Pre-allocate module scratch objects and swap-and-pop pools.
4. **Centralized FSM & Safety Pause:** Route all visibility, input capture, and audio gating through a single `setMode()` transition (`BOOT -> INTRO/MENU -> PLAYING -> PAUSED -> GAME_OVER`). Auto-pause on `document.visibilitychange` (`hidden`) and `window.blur`.
5. **Strict Data & Lore Decoupling:** Keep 100% of player-facing strings, eras, palettes, and tuning tables in `src/config/lore.config.ts` and typed data modules—never hardcode narrative text or magic constants inside engine loops.
6. **Deterministic Cleanup:** Every mount (`useEffect` or engine `.destroy()`) must cancel `requestAnimationFrame`, disconnect `ResizeObserver`, remove `window`/`document` listeners, and dispose GPU and audio resources.
