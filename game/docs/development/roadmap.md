# Roadmap & Known Gaps

## Resolved Baseline Milestones

- **Vendor Chunk Splitting (`ADR-0010`):** `vite.config.ts` splits `three` into a dedicated cacheable chunk (`three-*.js`) alongside `index-*.js`, eliminating the previous `> 500 kB` single-bundle warning.
- **Automated Browser QA & Introspection (`web-game-qa`):** `window.render_game_to_text()` is wired and verified across multi-viewport desktop (`1850x745` / `1440x820`) and mobile (`390x844`) sessions, checking `0` runtime/WebGL errors, balanced 1985/1885/2026 brightness, unoccluded `#toast.modal-toast`, and live API health.
- **Automated Unit Test Suite (`ADR-0011`):** `npm test` runs 5 `node:test` + Vite SSR suites covering `onlineController`, `math` / `hudStore` / `params`, 5-gear `drivetrain`, *Wild Gunman* duel state machine, and `LORE_CONFIG` schema + Voyage bindings.
- **Accessibility & Reduced Motion (`ADR-0011`):** Global `:focus-visible` outlines, dialog/tab/list/radiogroup ARIA semantics, keyboard-safe `Space`/`Enter` routing inside menus, and a persisted user toggle (`effectsReduced`) independent of OS `prefers-reduced-motion` are live in the Command Hub and Pause modal.
- **Residual Service Worker Cleanup (`ADR-0011`):** Removed `game/public/sw.js` while keeping legacy SW unregistration in `game/index.html`.
- **1885 Horizon Backdrop Feathering (`ADR-0011`):** Fixed radial sun clipping in `canyon_viaduct` and applied soft top/lateral alpha feathering across all era backdrops.

## Open Technical Notes

1. **Static Performance Audit Init-Time Matches:**
   Line-level regex audits across `src/` can flag init-time `new THREE.Color()` / `Vector3()` allocations in model factories, `render/palette.ts`, and rare one-shot paths such as `buildSideTrail()`.
   - *Next step:* Optionally pool `buildSideTrail` node vectors into pre-allocated `Vector3` slots if zero-alloc compliance across non-loop functions is desired.

2. **Explicit Teardown & WebGL Context Recovery:**
   Global event listeners and the `requestAnimationFrame` loop do not yet expose a full `destroy()`/`dispose()` API or `webglcontextlost` / `webglcontextrestored` recovery flow.
   - *Next step:* Add graceful context-loss UI and teardown hooks before embedding the engine inside host shells.

## Planned Enhancements

- **Hybrid `AssetRegistry` GLB Override Slots:** Introduce an optional `GLTFLoader` `AssetRegistry` layer so artists can drop local `.glb` overrides in `public/models/` while falling back cleanly to the procedural hard-surface builders in `src/models/`.
- **Self-Hosted Font Fallback:** Optionally bundle local subsets of `Inter` and `JetBrains Mono` to eliminate runtime calls to `fonts.googleapis.com` in fully offline environments.
- **Expanded Mobile Touch Playtesting:** Continue tuning portrait touch ergonomics across *Cafe 80's · Wild Gunman* and *Vuelo Libre 360°* dual-zone sticks on physical iOS/Android devices.
