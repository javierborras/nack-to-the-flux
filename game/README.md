# 88 MPH: Flux Chase

High-performance cinematic 3D browser game built with **Vite 5**, **strict TypeScript**, **Three.js 0.160**, **HDR postprocessing**, **procedural Web Audio DSP**, a **cross-platform Command Hub & Cloudflare D1 leaderboard backend**, and curated static media only for 2015 signage and the *Wild Gunman* arcade cabinet (`ADR-0011`).

## Game Modes

- **88 MPH: Flux Chase (`MODE.PLAYING`):** Core 5-gear pursuit across **7 eras** (`1885`, `1955` Suburban Night, `1955` Civic Storm, `1985`, `1985A`, `2015`, `2026`) with a **7-act cinematic intro**, dwell-lock targeting, hazards, *Cosmic Impulse* bonus flight, and global leaderboard sync.
- **Vuelo Libre 360° (`MODE.VOYAGE`):** Open 600 m valley sandbox — drive on roads and ramps, collect *Mr. Fusion* capsules, fly through aerial rings, and cruise freely in 360°.
- **Cafe 80's · Wild Gunman (`MODE.ARCADE`):** Walkable 3D 2015 diner featuring a playable NES-inspired *Wild Gunman* CRT duel cabinet with global scoring.
- **Go-Ku 3D Studio (`MODE.SHOWCASE`):** Secret inspection studio (`goku`) with `OrbitControls`, 5 background presets, custom color picker, and 88 MPH charge preview.

## Tech Stack

- **Build & Tooling:** Vite `^5.4.0`, TypeScript `^5.4.5` (`strict: true`, `noImplicitAny: true`), vendor chunk split (`three`), Windows module-casing deduplication guard.
- **3D Engine & Postprocessing:** Three.js `0.160.0` (`EffectComposer`, `HalfFloatType` MSAA render target, `UnrealBloomPass`, custom `FilmShader`, `OutputPass`, dynamic `PMREMGenerator`).
- **Testing:** Node built-in test runner (`node:test`) with Vite `ssrLoadModule` (`5` suites in `tests/`).
- **Audio:** Procedural Web Audio API DSP graph for core pursuit and Voyage modes, plus curated arcade SFX under `public/assets/wild-gunman/sound/`.

## Scripts

```bash
npm install        # Install dependencies
npm run dev        # Start Vite dev server
npm run typecheck  # Run tsc --noEmit
npm test           # Run all unit test suites (tests/*.test.mjs)
npm run build      # Typecheck + production bundle into dist/
npm run preview    # Preview production build
```

## Controls

- **Pointer / Touch:** Move reticle to dwell-lock onto the interceptor, power-ups, newspapers, or chronal locomotive, and absorb space-time rifts.
- **`Space` / `Enter`:** Skip intro / activate focused menu button / start or retry pursuit.
- **`WASD` / Arrows / `F` / `Shift` / `C`:** Drive, fly, toggle hover flight, boost, and descend in `MODE.VOYAGE`.
- **`Esc` / `P`:** Pause / resume gameplay or exit sub-modes.
- **`M`:** Mute / unmute audio.
- **`F3`:** Toggle live engine telemetry overlay.

## Project Structure

```text
src/
  arcade/   -> Cafe 80's 3D scene, Marty controller, Wild Gunman CRT simulator & assets
  audio/    -> persistent Web Audio DSP synth and SFX
  config/   -> lore.config.ts (100% of visible strings, eras, 7 intro acts, HUD/a11y copy)
  core/     -> math, eventBus, store, params (incl. effectsReduced), FSM state, telemetry, boot
  engine/   -> GameLoop, InputRouter, ReticleController, SceneManager, AdaptiveQuality
  models/   -> procedural hard-surface 3D builders (interceptor, items, locomotive, traffic)
  online/   -> Google GIS auth, HTTP backend adapter, local fallback, offline score queue
  render/   -> HDR composer, textures/backdrops, lights, world, era landscapes, VFX, palettes
  scenes/   -> FSM scene adapters (Boot, Intro, Title, Playing, Paused, GameOver, Arcade, Voyage, Showcase)
  sim/      -> pure 5-gear drivetrain, camera/shake/flash, lock-on, spatial math, gameCycle, systems
  styles/   -> dark glassmorphic HUD, Command Hub, focus-visible rings & responsive rules
  ui/       -> HudStore, hydration, menuHub, avatar SVG, overlayRenderer, intro director, lil-gui
  voyage/   -> 360 open-world valley sandbox & flight/drive controller
tests/      -> node:test + Vite SSR unit suites (online, core/UI, drivetrain, Wild Gunman, lore)
docs/       -> architecture docs, lore guide, dev guide, roadmap, and ADR-0000..ADR-0011
```

See [docs/README.md](docs/README.md) for the complete architecture and decision documentation index.
