---
description: Scaffold, verify, and audit a new 2D or 3D browser game slice using the global gamer-factory skills
---

# New Web Game Slice Workflow

1. **Activate Core Architecture Skill:**
   Load global `gamedev-architect` and inspect `package.json` to pick the matching reference modules (`game-loop-and-sim.md`, `react-canvas-bridge.md` if React is present, `input-and-hud.md`, `design-and-data.md`).
2. **Activate Engine, Audio & Asset Skills:**
   - **2D (`Canvas 2D`, `PixiJS`, `Phaser`):** Load global `gamedev-2d-engine`.
   - **3D (`Three.js`, `R3F`):** Load global `gamedev-3d-engine`.
   - **Audio & Game Feel:** Load global `gamedev-audio-feel`.
   - **Photos, Sketches & UI Mockups -> Assets:** Load global `gamedev-asset-forge`.
3. **Bootstrap & Decouple Lore/Data:**
   - Ensure `vite.config.ts` sets `base: './'`.
   - Keep 100% of player-facing strings and era/balance tables in `src/config/lore.config.ts` and typed config modules.
4. **Verify & Package:**
   Load global `gamedev-qa-release`, run `audit-game.ps1` against `src/`, fix any high issues, and run `pack-web-release.ps1` when preparing a web/itch.io build.
