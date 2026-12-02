# ADR-0002: Lore Config Decoupling

- **Status:** Accepted
- **Date:** 2026-12-01

## Context

Hardcoding vehicle names, license plates, UI copy, era events, and intro captions inside HTML and 3D/simulation modules makes re-theming, localization, and IP/franchise decoupling brittle and error-prone.

## Decision

Centralize 100% of visible strings, vehicle plates (`plateState`, `plateText`), grille badge (`grilleBadge`), item/entity names, era definitions (`eras`), and intro acts (`introActs`) in `src/config/lore.config.ts` (`LORE_CONFIG`). Hydrate `index.html` at boot via `hydrateUI()` (`src/ui/hydrate.ts`), resolve parameterized strings via `fmt()` (`src/ui/hudStore.ts`), and generate dynamic `CanvasTexture`s from `LORE_CONFIG` in `src/render/textures.ts`.

## Consequences

- Zero narrative strings exist in `index.html`, `src/sim/`, `src/models/`, or `src/render/`.
- Re-skinning the entire theme or language requires editing only `src/config/lore.config.ts` (and `makeBackdrop` if adding new `landmarkType` silhouettes).
- Automated PowerShell grep checks can enforce zero lore leaks outside `src/config/lore.config.ts`.
