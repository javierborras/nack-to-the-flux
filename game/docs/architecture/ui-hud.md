# UI, Diegetic HUD & Intro Director

## 1. Zero-Thrash DOM Updates (`src/ui/hudStore.ts`, `src/ui/hud.ts`)

To prevent layout thrashing and style invalidations on every animation frame, all frequent HUD updates pass through `HudStore`:
- `setText(id, v)` checks `domCache.get(id) !== v` before writing `$(id).textContent`.
- `setStyle(id, prop, v)` checks `domCache.get(id + prop) !== v` before mutating `$(id).style[prop]`.
- `fmt(template, tokens)` performs `{token}` substitution for parameterized strings from `LORE_CONFIG`.

## 2. Startup Hydration (`src/ui/hydrate.ts`)

`index.html` contains zero hardcoded narrative or UI text. At startup, `hydrateUI()` populates `document.title`, HUD labels, tooltips, menu tips, stats labels, pause modal strings, boot screen strings, and keyboard hints directly from `LORE_CONFIG`.

## 3. 70%-Clear Diegetic Layout (`src/styles/main.css`)

- **Top-Left:** Score, Streak (`×1`–`×8`), Era chip (`#eraBtn`), and the collapsible **Coordenadas Temporales** drawer (`#drawer`) styled with monospace LED readouts:
  - `Destino` (`.c-dest`, pink/red)
  - `Presente` (`.c-orig`, emerald green)
  - `Última Partida` (`.c-last`, amber)
  - Plus the 6-era temporal logbook grid (`#logGrid`).
- **Top-Right:** Digital `MPH` readout, 5-gear/RPM segmented bars, 3 physical **Celdas Isotópicas** capsules (`#cells`), rift absorption bar (`#riftBar`), and audio mute toggle (`#muteBtn`).
- **Bottom-Center:** 3-segment jump stability meter (`#jumpMeter`) and transient era/anomaly toast (`#toast`).

## 4. 2D Overlay Canvas (`drawOverlay()` in `src/ui/hud.ts`)

Rendered over `#gl` on `#hudfx`:
- Target lock-on corner brackets (`brackets()`) and circular dwell progress arcs for the interceptor, `Locomotora Cronal V-19`, `Celdas Isotópicas`, and `Aero-Tabla Neón`.
- Distance (`m`) and active gear (`G1`–`G5`) telemetry tags, plus optional debug hitboxes (`PARAMS.showHitboxes`).
- Animated rotating pointer reticle with interference scanline glitching and slow-motion border vignette.
- World-projected floating popups (`G.popups`) and full-screen impact flashes (`G.flashA`, attenuated when `prefers-reduced-motion: reduce` is active).

## 5. 4-Act Cinematic Intro (`src/ui/intro.ts`)

`INTRO_ACTS` reads `LORE_CONFIG.introActs` (`ACT_LEN = 2.8 s`, `INTRO_LEN = 11.2 s`), framed by letterbox bars (`body.cine`):

| Act | Era Index | Scenario & Choreography |
| --- | --- | --- |
| **Act I** | `3` (`1985_plaza`) | Hover takeoff over the sodium-lit midnight commercial esplanade |
| **Act II** | `2` (`1955_storm`) | Storm orbit with one-shot `lightning.strike()` (`bolt`), lens flare, particle burst, and dorsal ring charge |
| **Act III** | `0` (`1885`) | Canyon flight alongside `loco.root` (`Locomotora Cronal V-19`) synchronized over the viaduct with whistle audio |
| **Act IV** | `3` (`1985_plaza`) | Head-on 88 MPH flyby with `d0`, `d1`, `d2` plasma discharges (`dischargeFx`) and anamorphic flares |

Players can skip immediately via `#skipBtn`, `Space`, or `Enter` (`endIntro()`).
