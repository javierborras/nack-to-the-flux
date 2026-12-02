# Lore & Content Configuration Guide

All visible text, narrative identities, dynamic textures, era palettes, and intro act captions live in a single typed file: [`src/config/lore.config.ts`](../src/config/lore.config.ts).

## Core Rule

**Zero narrative or UI strings may exist outside `src/config/lore.config.ts`.**
- Simulation (`src/sim/`), 3D builders (`src/models/`), rendering (`src/render/`), and HTML (`index.html`) must remain theme-agnostic and read everything from `LORE_CONFIG`.
- Code comments, identifiers, and types remain in English; visible game text lives in `LORE_CONFIG` (currently Spanish).

## `GameLoreConfig` Overview

- **Identity & Vehicle Plates:**
  - `appTitle`, `subtitleBadge`, `heroTitleMain`, `heroTitleAccent`, `heroDescriptionHtml`, `vehicleName`
  - `grilleBadge` (`"FX-88"`), `plateState` (`"SECTOR CRONAL"`), `plateText` (`"FLUX-88"`) — rendered dynamically into `CanvasTexture`s by `createGrilleBadgeTexture()` and `createPlateTexture()` in `src/render/textures.ts`.
- **Entities & Panel:**
  - `fuelName` (`"Celdas Isotópicas"`), `slowMoName` (`"Aero-Tabla Neón"`), `droneName` (`"Drones Centinela"`), `trainName` (`"Locomotora Cronal V-19"`)
  - `panelTitle` (`"Coordenadas Temporales"`), `panelRows` (`destination: "Destino"`, `present: "Presente"`, `lastDeparture: "Última Partida"`)
- **UI Templates (`hudLabels`, `pauseModal`, `bootScreen`, `menuTips`, `toasts`, `popups`, `overlayLabels`, `guiLabels`, `debugLabels`):**
  - Parameterized strings use `{token}` placeholders resolved by `fmt()` in `src/ui/hudStore.ts` (for example, `'Salto a {year}'` or `'{train} cruzando · fíjala para +1000'`).
- **Eras (`eras`) & Base Era (`baseEraId`):**
  - 6 eras (`1885`, `1955_night`, `1955_storm`, `1985_plaza`, `2015_neon`, `2026_horizon`), each defining `year`, `dateLabel`, `place`, `title`, `event`, `landmarkType`, `palette` (colors, fog, rain, stars, wetness, color grade), and `backdrop` colors.
  - `baseEraId` (`'2026_horizon'`) sets the default unlocked starting era (`BASE_ERA`).
- **Intro Acts (`introActs`):**
  - 4-tuple `[IntroActConfig, IntroActConfig, IntroActConfig, IntroActConfig]` mapping each act's `badge`, `caption`, and `eraIndex` into `LORE_CONFIG.eras`.

## Persistence Keys (`fluxchase.v3.*`)

`LORE_CONFIG.storagePrefix` is set to `'fluxchase.v3.'` and consumed by `Store` (`src/core/store.ts`). Persisted keys:
- `fluxchase.v3.quality` (`'alta' | 'media' | 'baja'`)
- `fluxchase.v3.muted` (`boolean`)
- `fluxchase.v3.best` (`number`)
- `fluxchase.v3.unlocked` (`string[]` of unlocked `era.id` values)
- `fluxchase.v3.homeEra` (`number` index of selected starting era)

## How to Add or Customize an Era

1. Add or update an `EraConfig` entry inside `LORE_CONFIG.eras` in `src/config/lore.config.ts` with a unique `id`, `palette`, and `backdrop`.
2. Choose an existing `landmarkType` (`'canyon_viaduct' | 'suburban_night' | 'civic_storm' | 'commercial_plaza' | 'elevated_neon' | 'horizon_stable'`) or add a new union member to `EraConfig['landmarkType']` and implement its procedural painter branch in `makeBackdrop(era)` inside `src/render/textures.ts`.
3. Update `introActs[i].eraIndex` if the intro sequence references shifted indices.
4. Run `npm run typecheck` and the lore leak check in [Development Guide](development/guide.md).
