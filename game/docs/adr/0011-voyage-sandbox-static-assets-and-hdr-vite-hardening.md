# ADR-0011: Voyage 360 Sandbox, Static Asset Amendment, HDR/Vite Hardening, and Test/A11y Suite

> **In one line:** Record the `MODE.VOYAGE` 360° sandbox, `1985_alt` stage, and 7-act intro with 100% `LORE_CONFIG` compliance, formally amend `ADR-0007` for curated 2015 and *Wild Gunman* static assets (removing residual `public/sw.js`), document HDR/bloom calibration and Windows Vite module deduplication plus Worker `fetch` binding fixes, and ship the automated `node:test` unit suite with keyboard/ARIA/reduced-motion accessibility controls.

- **Status**: Done
- **Date**: 2026-12-27
- **Approved by**: Project Operator, 2026-12-27
- **Order**: 11 - after ADR-0010
- **Scope**: game
- **Affects**: `game/src/config/lore.config.ts`, `game/src/voyage/`, `game/src/render/textures.ts`, `game/src/render/palette.ts`, `game/src/core/params.ts`, `game/src/sim/drivetrain.ts`, `game/src/sim/camera.ts`, `game/src/arcade/wildGunmanSim.ts`, `game/src/ui/`, `game/src/scenes/`, `game/src/styles/main.css`, `game/index.html`, `game/tests/`, `game/package.json`, `game/docs/`, `game/README.md`

## Objective

1. Complete `ADR-0002` compliance across `MODE.VOYAGE` (`VOYAGE_LANDMARKS`, compass labels, speed/altitude units, touch stick labels, and fusion progress copy) and audio mute labels.
2. Eliminate the faint horizontal top seam of the 1885 Monument Valley backdrop glow (`makeBackdrop`) and feather top/lateral edges across all era backdrops.
3. Remove the residual `game/public/sw.js` file since `game/index.html` explicitly unregisters Service Workers and purges caches at boot.
4. Formally amend `ADR-0007` to reflect curated static assets (`public/assets/hill-valley-2015/` and `public/assets/wild-gunman/`) while keeping core 3D pursuit geometry and engine Web Audio DSP procedural.
5. Document HDR/bloom calibration (`bloom: 0.62`, `exposure: 0.98`, `threshold: 0.98`, updating `ADR-0003`'s `0.86` baseline), dark initial `skyU` uniforms, Windows Vite path-casing module deduplication (`realpathSync.native` + `preventDuplicateProjectModules()`), elevated `#toast.modal-toast` (`z-index: 55`), and Cloudflare Worker `workerd` global `fetch` `this`-binding fixes.
6. Ship an automated `node:test` + Vite `ssrLoadModule` unit test suite (`5` suites covering `onlineController`, `math`/`hudStore`/`params`, `drivetrain`, `wildGunmanSim`, and `lore.config.ts`) and accessibility polish (`:focus-visible`, ARIA attributes, and persisted user-controlled Reduced Motion toggle independent of OS `prefers-reduced-motion`).

## No-goals

- Do not alter backend Cloudflare Worker API routes, D1 schema, or `shared/` wire contracts.
- Do not change gameplay balance of the 5-gear pursuit curve, duel timing windows, or Voyage world boundaries.
- Do not introduce new npm test frameworks (`vitest`/`jest`); reuse Node's built-in `node:test` runner alongside Vite `ssrLoadModule` already established in `tests/online-controller.test.mjs`.

## Context

Following the `ADR-0009` and `ADR-0010` releases, several architectural decisions and technical gaps remained undocumented or partially resolved:

- **Voyage & 7-act intro drift:** `game/README.md` and `game/docs/README.md` still described a 4-act intro and omitted `MODE.VOYAGE`, `MODE.ARCADE`, `MODE.SHOWCASE`, and `1985_alt`. `voyageWorld.ts` and `voyageController.ts` still contained inline Spanish labels (`Plaza`, `Skyway`, `Cañón`, `Anillos`, `Rampa`, compass bearings, and stick guides).
- **Static asset divergence from `ADR-0007`:** The 2015 plaza signage and NES *Wild Gunman* CRT cabinet rely on curated static media under `public/assets/hill-valley-2015/` and `public/assets/wild-gunman/`, while `public/sw.js` remained on disk even though `index.html` actively unregisters Service Workers.
- **1885 backdrop edge artifact:** Visual QA of Act IV (`1885`) flagged a faint horizontal edge above the central mesa caused by `canyon_viaduct`'s radial sun gradient (`cy=360, r=460`) being clipped by `fillRect(0, 140, 2048, 372)`.
- **HDR, Vite, toast, and Worker fixes:** Recent production hardening lowered bloom/exposure (`0.62` / `0.98`), initialized `skyU` dark before first frame, added `preventDuplicateProjectModules()` in `vite.config.ts` for Windows path-casing duplicates, elevated `#toast.modal-toast` above modals (`z-index: 55`), and fixed `TypeError: Illegal invocation` in Cloudflare `workerd` OIDC/Steam `fetch` verifiers.
- **Testing & accessibility gaps:** Only `tests/online-controller.test.mjs` ran under `npm test`, leaving `math`, `hudStore`, `drivetrain`, `wildGunmanSim`, and `lore.config` untested. Interactive controls lacked consistent `:focus-visible` rings, ARIA roles/states, keyboard-safe `Space`/`Enter` handling inside `#menu`, and a user-facing Reduced Motion toggle.

## Decision

1. **100% `LORE_CONFIG` compliance for Voyage & Audio (`ADR-0002`):** Move landmark names, compass labels, altitude/charge templates, mini-map short title, touch stick captions, mute labels, and accessibility button labels into `game/src/config/lore.config.ts`.
2. **Feathered era backdrops & residual SW cleanup:** Fit the `canyon_viaduct` radial sun gradient cleanly inside the canvas (`cy=376, r=332`, `fillRect(0, 0, 2048, 512)`) and apply a `destination-in` alpha feather across the top `64px` and outer `4%` left/right edges of every `makeBackdrop()` texture. Delete `game/public/sw.js`.
3. **Amendment to `ADR-0007` (Hybrid Asset Policy):** Core 3D pursuit vehicles, buildings, VFX, and Web Audio engine synthesis remain 100% procedural. Curated static textures, audio clips, and retro fonts under `game/public/assets/hill-valley-2015/` and `game/public/assets/wild-gunman/` are formally permitted for era signage and the *Cafe 80's · Wild Gunman* CRT arcade cabinet.
4. **Canonical HDR, Bundler, Toast & Worker Hardening Baseline:**
   - Supersede `ADR-0003`'s initial `bloom: 0.86` reference with the calibrated runtime baseline: `bloom: 0.62`, `exposure: 0.98`, `threshold: 0.98`, plus dark initial `skyU` uniforms and calibrated daytime `dayScale`.
   - Enforce canonical native casing via `realpathSync.native` and `preventDuplicateProjectModules()` in `game/vite.config.ts` to prevent duplicate TypeScript module instances on Windows.
   - Keep `#toast.modal-toast` at `z-index: 55` (`top: 14px`) so auth/system errors remain readable over open modals.
   - Keep stateless `GoogleOidcVerifier` and `SteamTicketVerifier` `fetch` calls safely bound to `globalThis` in Cloudflare Workers (`workerd`).
5. **Automated Unit Tests (`node:test` + Vite SSR):** Extract pure zero-GC `stepDrivetrain()` and `resetCarDrivetrain()` in `game/src/sim/drivetrain.ts` and a read-only `getDuelSnapshot()` helper in `WildGunmanSim`. Share minimal DOM/Canvas2D/localStorage stubs in `game/tests/_viteHarness.mjs` and expand `npm test` to execute `tests/*.test.mjs`.
6. **Accessibility & Mobile Ergonomics:**
   - Add persisted `effectsReduced` (`fluxchase.v3.effectsReduced`, defaulting to OS `prefers-reduced-motion`) in `game/src/core/params.ts`, exposed via `#homeMotionBtn` inside `.hub-top-actions` (zero vertical growth of `#hubCard`) and `#pauseMotionBtn` inside `#pause`.
   - Attenuate camera trauma shake (`×0.35` gain / `×0.2` amplitude), full-screen flashes (`×0.22`), sky lightning flashes (`×0.25`), and disable intro warp streaks when `effectsReduced` is active.
   - Add global `:focus-visible` outlines, modal `role="dialog" aria-modal="true"`, tab/list/radiogroup ARIA semantics (`aria-selected`, `aria-pressed`, `aria-checked`, `aria-expanded`, `aria-current`), and native button activation guard in `TitleScene` / `GameOverScene` so `Space`/`Enter` on focused menu buttons activates that button instead of always starting the chase.

| Rejected alternative | Why not |
| --- | --- |
| Add `vitest` / `jsdom` devDependencies | Adds heavy dependencies when Node's built-in `node:test` + Vite `ssrLoadModule` already passes reliably and shares zero runtime overhead. |
| Place the Reduced Motion toggle in a new `#hubCard` row | Would violate `ADR-0010`'s zero-overflow `625px` height budget at `1850x745`; placing it inline inside `.hub-top-actions` and `#pause` preserves the exact viewport fit. |
| Remove `public/assets/wild-gunman/` to satisfy strict `ADR-0007` | Degrades the *Cafe 80's · Wild Gunman* CRT arcade authenticity; formally amending `ADR-0007` keeps documentation honest. |

## Consequences

### Upsides

- Zero hardcoded Spanish strings in `game/src/voyage/` and `game/src/audio/engine.ts`.
- Seamless horizon sky transition across Act IV (`1885`) and all other eras with zero rectangular backdrop edge.
- Residual `sw.js` eliminated from both `public/` and `dist/`.
- Five automated unit test suites verify critical math, HUD caching, drivetrain physics, Wild Gunman duel FSM, lore schema integrity, and online controller sync.
- Full keyboard focus clarity, screen-reader ARIA semantics, and user-controlled shake/flash reduction.

### Downsides / tradeoffs

- `game/tests/lore-config.test.mjs` checks `voyageWorld.ts` bindings statically to avoid booting a WebGL renderer in Node.
- Adding `#homeMotionBtn` increases topbar width slightly on narrow phones; mitigated via compact `@media (max-width: 560px)` padding.

### Accepted debt

- Explicit `destroy()`/`dispose()` lifecycle cleanup and `webglcontextlost` recovery remain tracked in `game/docs/development/roadmap.md`.
- Optional `AssetRegistry` `.glb` override slots and self-hosted font fallbacks remain future enhancements.

### Consumer surfaces

- `game/src/config/lore.config.ts`, `game/src/voyage/`, `game/src/render/textures.ts`, `game/src/render/palette.ts`, `game/src/core/params.ts`, `game/src/sim/drivetrain.ts`, `game/src/sim/camera.ts`, `game/src/arcade/wildGunmanSim.ts`, `game/src/ui/`, `game/src/scenes/`, `game/src/styles/main.css`, `game/index.html`, `game/tests/`, `game/docs/`, `game/README.md`.

## Phases

- [x] **Phase 1 — `LORE_CONFIG` Decoupling & Residual Asset Cleanup**: Centralize Voyage/audio/a11y copy, feather `makeBackdrop()`, and remove `game/public/sw.js`.
- [x] **Phase 2 — Accessibility & Reduced Motion**: Add persisted `effectsReduced`, shake/flash attenuation wiring, `:focus-visible`, ARIA attributes, and keyboard-safe `Space`/`Enter` routing.
- [x] **Phase 3 — Pure Drivetrain Seam & Unit Test Suite**: Extract `stepDrivetrain()` / `resetCarDrivetrain()`, add `getDuelSnapshot()`, add `tests/_viteHarness.mjs` and 4 new test files, and update `npm test`.
- [x] **Phase 4 — Documentation & ADR Sync**: Author `ADR-0011` and synchronize `game/docs/README.md`, `game/docs/development/roadmap.md`, and `game/README.md`.

## Exit criteria

- `npm --prefix game test` passes across all 5 test suites (`0` failures).
- `npm --prefix backend test` passes (`4/4` tests).
- `npm --prefix game run build` exits `0` with split `three-*.js` and `index-*.js` chunks, `0` warnings, and `game/dist/sw.js` absent.
- `audit-game.ps1` reports `0` high/medium hot-loop regressions on `game/src/voyage` and `game/src/ui`.
- Zero personal git identity strings in `ADR-0011` and modified files.

## Result

Implemented on branch `feat/improve-and-testing` on 2026-12-27. Verification results are recorded in the session closeout report (`npm --prefix game test`, `npm --prefix backend test`, `npm --prefix game run build`, and `audit-game.ps1`).
