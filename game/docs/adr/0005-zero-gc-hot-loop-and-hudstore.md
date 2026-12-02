# ADR-0005: Zero-GC Hot Loop and HudStore Cache

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

Per-frame object allocations (`new THREE.Vector3()`, `Array.filter`, `splice`) and unconditional DOM writes (`textContent`, `style.*`) cause garbage-collection pauses and browser layout/style recalculation spikes at 60+ FPS.

## Decision

- Pre-allocate module-level scratch vectors/objects (`_a`, `_b`, `_c`, `_d`, `_o`, `_ndc`, `_stormFrom`, `_stormTo`, etc.) for all per-frame math in `sim/`, `core/loop.ts`, and `render/vfx.ts`.
- Pre-allocate fixed particle buffers (`glow`, `smoke`), `flares` (8), `rifts` (3), and item/drone pools, recycling active slots with swap-and-pop (`G.popups`, `Particles`).
- Route frequent DOM mutations through `domCache` (`setText`, `setStyle` in `src/ui/hudStore.ts`) so DOM nodes are touched only when values change.

## Consequences

- Smooth frame pacing without GC stalls or DOM thrash during gameplay.
- **Known static audit note:** `audit-game-perf.ps1` uses regex scanning and flags `new THREE.*` calls inside startup/model builders (`models/`, `render/palette.ts`, `core/math.ts`) as well as `new THREE.Vector3` inside `buildSideTrail()` in `src/sim/interceptor.ts` (which runs once per 88 MPH escape, not per frame). Those are non-hot-loop allocations and are documented rather than suppressed.
