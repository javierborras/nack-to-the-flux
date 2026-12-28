# Development Guide

## Setup

Requirements: **Node.js 20+** and **npm**.

```bash
npm install
npm run dev
```

## Coding Conventions

- **Language Policy:** All TypeScript identifiers, types, comments, and docs MUST be in English. All player-facing strings belong exclusively in [`src/config/lore.config.ts`](../../src/config/lore.config.ts).
- **Strict TypeScript:** `strict: true` and `noImplicitAny: true` are enabled in `tsconfig.json`. Never suppress errors with `@ts-ignore` or `@ts-expect-error`.
- **Hot-Loop Discipline:** Never allocate `new THREE.Vector3()`, `Color()`, `Quaternion()`, `Matrix4()`, or use `.filter()` / `.splice()` inside `step()`, `render()`, `update*()`, or `drawOverlay()`. Use pre-allocated module scratch vectors and swap-and-pop pools.
- **DOM Updates:** Always use `setText()` and `setStyle()` from `src/ui/hudStore.ts` (`domCache`) for per-frame or repeated HUD updates.
- **Lighting Budget:** Never add or remove `THREE.*Light` instances at runtime. Keep the fixed 5-light rig (`hemi`, `moon`, `fxLight`, `vehicle.spot`, `vehicle.glowLight`).
- **Acyclic Imports:** Keep `ui/` decoupled from `sim/gameCycle.ts` via callbacks (such as `setOnEraSelect`) to avoid circular import TDZ errors.

## Verification Checklist

Run these checks before merging changes:

1. **Typecheck & Production Build:**
   ```powershell
   npm run typecheck; if ($LASTEXITCODE -eq 0) { npm run build }
   ```

   Online session and score sync tests (no API or browser needed):
   ```powershell
   npm test
   ```

2. **Lore Leak & Invariant Check (PowerShell):**
   ```powershell
   $files = @(Get-ChildItem -Path src -Recurse -File -Include *.ts) + @(Get-Item index.html)
   # Must only match src/config/lore.config.ts (excluding code comments/identifiers):
   $files | Select-String -Pattern '[ÁÉÍÓÚáéíóúñ]|Persecuci|Interceptor|Locomotora|Celda|Mantén'
   # Must return 0 hits (1931.0 in FilmShader GLSL noise is the only numeric coincidence):
   $files | Select-String -Pattern 'DeLorean|Biff|Marty|Doc\b|Hill Valley|1889|1931|1969|2088'
   # Must equal 5 lights:
   ($files | Select-String -Pattern 'new THREE\.\w+Light\(').Count
   ```

3. **Static Performance Audit:**
   ```powershell
   powershell -ExecutionPolicy Bypass -File ../gamer-factory/skills/gamedev-qa-release/scripts/audit-game.ps1 -TargetPath src -ProjectDir .
   ```
   To audit a single simulation module (e.g., `src/sim/lock.ts` or `src/core/loop.ts`):
   ```powershell
   powershell -ExecutionPolicy Bypass -File ../gamer-factory/skills/gamedev-qa-release/scripts/audit-game.ps1 -TargetPath src/core/loop.ts -ProjectDir .
   ```
   Note: The static scanner flags any `new THREE.Vector3`/`Color`/`Quaternion` in startup/model-builder files (`models/`, `render/palette.ts`, `core/math.ts`) and `buildSideTrail` in `src/sim/interceptor.ts` (called once per escape); verify that zero new allocations appear inside per-frame `update*`/`step`/`render` paths.
