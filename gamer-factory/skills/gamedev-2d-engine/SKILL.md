---
name: gamedev-2d-engine
description: >-
  2D browser game engine specialist for HTML5 Canvas 2D, PixiJS v8, and Phaser 3
  with Vite + TypeScript (Vanilla or React HUD). Use when building 2D games,
  platformers, top-down shooters, arcade games, 2D cameras, AABB/spatial-hash
  collisions, tilemaps, or procedural OffscreenCanvas sprites and VFX.
---

# GameDev 2D Engine

Build crisp, 60+ FPS 2D browser games across HTML5 Canvas 2D, PixiJS v8, and Phaser 3. Pair with `gamedev-architect` for loop isolation, fixed timestep, FSM, and React bridge rules.

## 1. Engine Selection Heuristic

Inspect `package.json` or choose the lightest engine that fits the game's bottleneck:

| Stack | Choose When | Reference |
| --- | --- | --- |
| **Native HTML5 `<canvas>` 2D** | Zero-dependency arcade/retro, procedural vector/pixel graphics, < 1,500 sprites/frame | [canvas-2d-core.md](references/canvas-2d-core.md) |
| **PixiJS v8** | High sprite counts (2,000–50,000), WebGL blend modes, custom shaders/filters, dynamic 2D lighting | [pixi-and-phaser.md](references/pixi-and-phaser.md) |
| **Phaser 3** | Built-in Tiled JSON tilemaps, Arcade/Matter physics, multi-scene asset pipeline | [pixi-and-phaser.md](references/pixi-and-phaser.md) |

## 2. Routing (Progressive Disclosure)

- **Canvas 2D setup, DPR scaling, pixel-art crispness & 2D camera:** [canvas-2d-core.md](references/canvas-2d-core.md)
- **AABB, swept collisions, spatial hash & platformer game-feel:** [physics-and-collisions.md](references/physics-and-collisions.md)
- **PixiJS v8 & Phaser 3 lifecycle + cleanup:** [pixi-and-phaser.md](references/pixi-and-phaser.md)
- **Zero-asset procedural sprites, tiles & 2D VFX pools:** [procedural-2d-art-vfx.md](references/procedural-2d-art-vfx.md)

## 3. Mandatory 2D Invariants

1. **Update / Render Separation:** Never mutate physics, timers, or spawn logic inside `render(ctx)`. Read state and interpolation `alpha` only.
2. **DPR Cap & Pixel Crispness:** Clamp `dpr = Math.min(window.devicePixelRatio || 1, 2)`. Disable smoothing (`ctx.imageSmoothingEnabled = false`) and use integer scaling or an offscreen virtual framebuffer for pixel-art games.
3. **Camera Offsets Without Entity Mutation:** Apply camera pan, zoom, and trauma shake via `ctx.translate()` / `ctx.scale()` (or stage transforms in Pixi/Phaser) inside `save()/restore()`, never by mutating world coordinates.
4. **Squared-Distance & Broadphase Discipline:** Avoid `Math.sqrt` inside inner collision loops (`dx*dx + dy*dy < rSum*rSum`). Switch from `O(n²)` checks to a uniform Spatial Hash Grid once entity count exceeds ~60 active colliders.
5. **Context & GPU Cleanup:** In PixiJS/Phaser, execute `.destroy(true, ...)` synchronously on unmount/restart and abort pending async `init()` calls via `AbortSignal` / `disposed` guards.
