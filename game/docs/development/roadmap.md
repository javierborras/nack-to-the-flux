# Roadmap & Known Gaps

## Known Issues & Technical Notes

1. **Production Bundle Size (> 500 kB warning):**
   `vite build` emits a single JS chunk around `~657 kB` (`~179 kB` gzipped) because `three` and `lil-gui` are bundled together.
   - *Next step:* Add `build.rollupOptions.output.manualChunks` in `vite.config.ts` to split `three` and `lil-gui` into vendor chunks.

2. **Static Performance Audit False Positives:**
   `audit-game-perf.ps1` uses line-level regex matching across `src/` (`highIssues: 44` across 30 files on initial audit) because it flags init-time `new THREE.Color()` / `Vector3()` calls in `models/` and `render/palette.ts`, plus `buildSideTrail()` in `src/sim/interceptor.ts` (which executes once per 88 MPH escape).
   - *Next step:* Optionally pool `buildSideTrail` node vectors into pre-allocated `Vector3` slots if zero-alloc compliance across all non-loop functions is desired.

3. **Automated Browser Verification Pending:**
   Headless/automated Chrome DevTools QA timed out waiting for Chrome remote debugging approval (`chrome://inspect/#remote-debugging`).
   - *Next step:* Run end-to-end browser QA across the boot screen, 4-act intro (including Act III with `Locomotora Cronal V-19`), title menu, active gameplay, 88 MPH twin fire trails, and console error inspection.

## Planned Enhancements

- **Hybrid `AssetRegistry` GLB Override Slots:** Introduce an optional `GLTFLoader` `AssetRegistry` layer so artists can drop local `.glb` overrides in `public/models/` while falling back cleanly to the procedural hard-surface builders in `src/models/`.
- **Automated Unit Tests (`vitest`):** Add unit tests for `gearFor` / 5-gear drivetrain transitions (`src/sim/drivetrain.ts`), `fmt()` token replacement (`src/ui/hudStore.ts`), `U.damp` / `U.wrap` (`src/core/math.ts`), and `LORE_CONFIG` schema completeness.
- **Mobile & Touch Ergonomics:** Tune touch reticle offset/sensitivity and validate portrait (`W < H`) FOV (`62°`) and HUD drawer wrapping on small viewports.
- **Accessibility Polish:** Add keyboard/ARIA focus indicators on `#eraGrid`, `#logGrid`, and modal buttons, plus a user toggle for reduced screen-shake/flash intensity independent of OS `prefers-reduced-motion`.
