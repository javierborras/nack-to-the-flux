# Game QA, Memory Leak & Performance Checklist

## 1. Automated Static Checks (`audit-game.ps1`)

Run `scripts/audit-game.ps1` and inspect every reported line:
- **`HOT_LOOP_ALLOC_THREE` (high):** Must be `0` inside `update*`, `step*`, `render*`, or `useFrame`. Startup builders (`models/`, `palette`, `math`) are acceptable only if called once during init/transition.
- **`UNCLAMPED_RAF_DT` (high):** Every module owning `requestAnimationFrame` must clamp `dt` (`Math.min(0.05, ...)` or `Math.min(..., 0.1)`).
- **`REACT_SETSTATE_IN_LOOP` (high):** Never invoke React `setState` setters inside `requestAnimationFrame` or `useFrame`. Route discrete state via throttled callbacks/external store and continuous meters via CSS custom properties or `ref`.
- **`DYNAMIC_LIGHT_ADD` (medium):** Keep a constant light rig initialized at startup; relocate/fade a pooled `fxLight` instead of calling `.add(...Light)` at runtime.
- **`AUDIO_ALLOC_IN_LOOP` (medium):** Only one `AudioContext` instance should exist across the app.
- **`UNSAFE_DPR` (medium):** Always cap `window.devicePixelRatio` with `Math.min(..., 2)`.
- **`VITE_BASE_RELATIVE` (medium):** `vite.config.*` must declare `base: './'` for `itch.io` and subpath compatibility.
- **`WEBGPU_UNINITIALIZED` (high):** Every `new WebGPURenderer()` must call `await renderer.init()` before `render()` or drive frames via `renderer.setAnimationLoop(...)`.
- **`DEPRECATED_POSTPROCESSING` (medium):** `PostProcessing` was deprecated in Three.js r183; migrate to `RenderPipeline` on `WebGPURenderer`.
- **`LEGACY_THREE_JSM_IMPORT` (low):** Prefer official `three/addons/...` specifiers over legacy `three/examples/jsm/...` imports.

## 2. Runtime & Playtest Verification Gate

- **Frame-Rate Independence:** Jump heights, acceleration curves, camera smoothing, and cooldowns behave identically at 60 Hz, 120 Hz, and 144 Hz (verified via fixed timestep or exponential damping).
- **Tab-Switch Stability:** Switching browser tabs for 10+ seconds and returning neither teleports entities (clamped `dt`) nor leaves audio stuck (auto-pause on `visibilitychange` / `blur`).
- **Full Retry Reset:** `GAME_OVER -> RETRY` resets score, timers, entity pools, particles, and active camera trauma with zero leftover entities from the previous run.
- **Mount/Unmount Leak Check (React / SPA):** Navigating away and back (or React StrictMode double-mount) leaves:
  - Only **1** `<canvas>` inside the container.
  - `0` orphaned `requestAnimationFrame` loops or keyboard/resize listeners.
  - Stable GPU memory (`renderer.info.memory.geometries` and `.textures` do not grow after repeated restarts).
- **WebGPU / TSL & VRAM Hygiene:** Large PBR textures use GPU-compressed `KTX2Loader` assets (ORM packed with `NoColorSpace`), repeated or multi-geometry props use `InstancedMesh` / `BatchedMesh`, and heavy passes are profiled with `GPUTimer` or Three.js `Inspector`.
- **Mobile & Accessibility:** Touch pointer snaps cleanly (`touch-action: none`), HUD stays clear of center 70%, `M` / mute button silences master gain, and `prefers-reduced-motion` tones down flashes and camera shake.
- **Target Budgets (`F3` Telemetry):** Sustain `>= 55 FPS` on mid-tier devices, keep draw calls compact via `InstancedMesh` / `BatchedMesh` / sprite batching, and verify zero uncaught console errors or failed network asset requests.
