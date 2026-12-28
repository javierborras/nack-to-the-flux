# ADR-0010: Main Menu Hub Viewport Polish, Vendor Chunking, and Production QA

> **In one line:** Eliminate desktop vertical overflow and bright OS scrollbars on the Command Hub (`#hubCard`) and avatar picker (`#avatarGrid`), clip white corner bleed on the Google GIS pill iframe, split `three` into a cacheable vendor chunk, and verify both multi-viewport local UI and live production (`https://volveralfuturo.javierborras.ar/`) with zero app errors.

- **Status**: Done
- **Date**: 2026-12-26
- **Approved by**: Project Operator, 2026-12-26
- **Order**: 10 - after ADR-0009
- **Scope**: game
- **Affects**: `game/src/styles/main.css`, `game/index.html`, `game/vite.config.ts`, `game/docs/README.md`

## Objective

1. Fit the entire Main Menu Command Hub (`#hubCard`) cleanly inside desktop widescreen viewports (`1850x745` and `1366x768`) with zero vertical scrollbar while keeping all 3 guide cards visible.
2. Render dark, retro-glass scrollbars globally (`color-scheme: dark` + thin custom track/thumb styling) and display all 12 procedural SVG avatars in `#profileModal` cleanly on desktop without clipping row 3.
3. Clip white corner bleed behind the Google GIS `pill` iframe (`.gis-mount`) and add missing `name` attributes on form inputs (`#usernameInput`, `#showcaseColorPicker`).
4. Split `three` into its own cacheable vendor chunk via Vite `manualChunks`, clearing the `> 500 kB` build warning noted in `game/docs/development/roadmap.md`.
5. Verify the polished layout across desktop (`1850x745`) and mobile (`390x844`) viewports plus the live production site (`https://volveralfuturo.javierborras.ar/`) with zero application errors.

## No-goals

- Do not modify backend Cloudflare Worker routes, D1 schema, or `shared/` contracts.
- Do not modify 3D gameplay rendering, bloom strength, or post-processing shaders (tracked separately).
- Do not bypass Windows UAC to write directly into `C:\inetpub\volveralfuturo.javierborras.ar`.
- Do not commit or push directly on protected branch `develop`.

## Context

Interactive browser QA at the end of `ADR-0009` passed functionally (`0` app errors) but flagged concrete visual and packaging defects:

- **Vertical overflow on `#hubCard`:** At `1850x745`, `#hubCard` measured `scrollHeight: 736` vs. `clientHeight: 711` (`+25px`), rendering a bright white native Windows scrollbar and slightly clipping the bottom guide cards (`Fijar objetivo`, `Grieta residual`, `Equipo y amenazas`).
- **Bright OS scrollbar & clipped row in `#avatarGrid`:** In `#profileModal`, the 4-column avatar grid scrolled inside `max-height: 220px`, clipping row 3 behind a bright white native scrollbar.
- **Google GIS iframe corner bleed:** The embedded dark Google Sign-In pill button sits inside a square iframe box with tiny light-colored corner triangles visible against the dark glass topbar.
- **Single oversized JS chunk:** `vite build` emitted a single `~1,031 kB` bundle (`index-*.js`), slowing cache invalidation when only UI/gameplay code changes.
- **DevTools form-field notice:** `#usernameInput` and `#showcaseColorPicker` lacked `name` attributes.

## Decision

Apply focused CSS, HTML, and bundler refinements without altering any runtime simulation or backend contract:

1. **Global dark color scheme & thin themed scrollbars:** Add `color-scheme: dark;` in `:root` and custom 6 px cyan-tinted dark scrollbars for `.card`, `.lb-list`, and `.avatar-grid`.
2. **Compact Command Hub grid:** Tighten `#hubCard` vertical rhythm and switch desktop `.hub-card .era-grid` from 3 columns (3 rows for 7 eras) to 4 columns (2 rows, saving ~52 px vertically), reverting to 3 columns below `560px` mobile width.
3. **Full 2-row avatar picker on desktop:** Switch desktop `.avatar-grid` to `repeat(6, 1fr)` (12 presets = 2 crisp unclipped rows) with `max-height: 264px` (reverting to `repeat(3, 1fr)` below `860px`).
4. **Rounded GIS mount clip:** Apply `border-radius: 999px; overflow: hidden; line-height: 0; background: #131314;` to `.gis-mount`.
5. **Form field `name` attributes:** Add `name="username"` to `#usernameInput` and `name="showcaseColor"` to `#showcaseColorPicker`.
6. **Vendor chunk split:** Configure `build.rollupOptions.output.manualChunks = { three: ['three'] }` and `chunkSizeWarningLimit: 700` in `game/vite.config.ts` while keeping `base: './'`.

| Rejected alternative | Why not |
| --- | --- |
| Hide the 3 guide cards on desktop | Keeps helpful onboarding visible; tightening `.era-grid` from 3 rows to 2 rows achieves zero overflow without sacrificing content. |
| Hide scrollbars entirely (`scrollbar-width: none`) | Hurts discoverability when users have shorter viewports or 15+ leaderboard entries; thin themed dark scrollbars stay subtle and usable. |
| Replace Google GIS iframe with custom OAuth button | GIS button follows Google brand/policy and avoids custom popup OAuth complexity. Clipping `.gis-mount` cleanly removes corner bleed. |

## Consequences

### Upsides

- Zero vertical scrollbar on `#hubCard` and `#avatarGrid` at `1850x745` desktop viewport.
- Consistent dark aesthetic across scrollbars and embedded Google button.
- Smaller app bundle (`index-*.js`) cached independently from `three-*.js` across deploys.

### Downsides / tradeoffs

- Changing `vite.config.ts` produces a new chunk hash (`three-*.js` + `index-*.js`); updating live IIS requires running elevated `game/scripts/deploy-iis-le.ps1`.

### Accepted debt

- Road glare / bloom tuning in gameplay (`steps/153/media_0.png`) remains out of scope for this UI/packaging ADR.

### Consumer surfaces

- `game/index.html`, `game/src/styles/main.css`, `game/vite.config.ts`, `game/dist/`.

## Phases

- [x] **Phase 1 — Author `ADR-0010` & Index**: Record the ADR and link it in `game/docs/README.md`.
- [x] **Phase 2 — UI Polish, Chunk Splitting & Static Build**: Update `index.html`, `main.css`, and `vite.config.ts`; verify `npm run build` (0 warnings, split `three` chunk) and `audit-game.ps1`.
- [x] **Phase 3 — Local Multi-Viewport & Live Production Browser QA**: Inspect `#hubCard` (`1850x745` + `390x844`), `#profileModal`, and live `https://volveralfuturo.javierborras.ar/` via `browser` subagent; fix any remaining overflow or app error.
- [x] **Phase 4 — Cleanup & Closeout**: Stop local dev daemons, mark `ADR-0010` `Done`, record verified `## Result`, and report results to the operator.

## Exit criteria

- `npm --prefix game run build` exits `0` with separate `three-*.js` and `index-*.js` chunks and zero chunk-size warnings.
- `audit-game.ps1` on `game/src/online` exits `0` (`ok: true`, `highIssues: 0`, `mediumIssues: 0`).
- Local QA at `1850x745` confirms `#hubCard.scrollHeight <= #hubCard.clientHeight` and `#avatarGrid.scrollHeight <= #avatarGrid.clientHeight`, with clean dark GIS pill corners.
- Local QA at `390x844` confirms visible mobile hub tabs and zero horizontal overflow (`document.documentElement.scrollWidth <= 390`).
- Live production QA on `https://volveralfuturo.javierborras.ar/` confirms `ONLINE` mode, HTTP `200` API responses, and `errors: []`.

## Result

Completed `ADR-0010` on 2026-12-26 across `game/index.html`, `game/src/styles/main.css`, and `game/vite.config.ts`:
- Dark `color-scheme: dark` + thin cyan custom scrollbars, `.gis-mount` pill corner clipping, `name` attributes on `#usernameInput` and `#showcaseColorPicker`, 4-column desktop `.era-grid` (3-column below `560px`), and 6-column desktop `.avatar-grid`.
- Vendor chunk split (`three` separate): `dist/assets/three-BRVGQQoT.js` `525.50 kB` (`134.88 kB` gzip) + `dist/assets/index-DuXqDzlm.js` `533.09 kB` (`167.26 kB` gzip), `0` build warnings. `audit-game.ps1` on `game/src/online`: `ok: true` (`0` high, `0` medium).
- Local browser QA (`http://localhost:5173/`): at `1850x745`, `#hubCard` measured `scrollHeight: 625 / clientHeight: 625` (`overflowY: 0`, all 7 eras in 2 rows + all 3 guide tips visible) and `#avatarGrid` measured `scrollHeight: 144 / clientHeight: 144` (`overflowY: 0`, 12 avatars in 2x6 rows). At `390x844` mobile, `.hub-tabs` visible with `scrollWidth: 390` (`0` horizontal overflow).
- Live production QA (`https://volveralfuturo.javierborras.ar/`): `/api/v1/health` HTTP `200` (`google: true`, `devLogin: false`), `/api/v1/leaderboards/flux_chase` HTTP `200`, Google GIS button rendered with zero origin error (`[GSI_LOGGER]` absent), `0` console errors/warnings, `errors: []`. Publish updated `game/dist/` to IIS via elevated `game/scripts/deploy-iis-le.ps1`.
