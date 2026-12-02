# 88 MPH: Flux Chase

High-performance cinematic 3D browser pursuit game built with **Vite 5**, **strict TypeScript**, **Three.js 0.160**, **HDR postprocessing**, **procedural Web Audio DSP**, and zero external asset dependencies.

## Tech Stack

- **Build & Tooling:** Vite `^5.4.0`, TypeScript `^5.4.5` (`strict: true`, `noImplicitAny: true`)
- **3D Engine & Postprocessing:** Three.js `0.160.0` (`EffectComposer`, `HalfFloatType` MSAA render target, `UnrealBloomPass`, custom `FilmShader`, `OutputPass`, dynamic `PMREMGenerator`)
- **Live Calibrator:** `lil-gui` `0.19.2` (collapsed by default)
- **Audio:** Procedural Web Audio API DSP graph (zero audio files)

## Scripts

```bash
npm install        # Install dependencies
npm run dev        # Start Vite dev server
npm run typecheck  # Run tsc --noEmit
npm run build      # Typecheck + production bundle into dist/
npm run preview    # Preview production build
```

## Controls

- **Pointer / Touch:** Move reticle to dwell-lock onto the interceptor, power-ups, or chronal locomotive, and absorb space-time rifts.
- **`Space` / `Enter`:** Skip intro / start or retry pursuit.
- **`Esc` / `P`:** Pause / resume gameplay.
- **`M`:** Mute / unmute audio.
- **`F3`:** Toggle live engine telemetry overlay.

## Project Structure

```text
src/
  config/   -> lore.config.ts (100% of visible strings, plates, badges, eras, intro acts)
  core/     -> math, store, params, FSM state, quality presets, main loop, boot
  sim/      -> 5-gear drivetrain, interceptor steering/containment, camera, lock-on, input
  models/   -> procedural hard-surface 3D builders (interceptor, items, locomotive)
  render/   -> HDR composer, procedural textures/backdrops, lights, world, VFX, era palettes
  audio/    -> persistent Web Audio DSP synth and SFX
  ui/       -> zero-thrash HudStore, DOM hydration, 2D overlay, 4-act intro, lil-gui
  styles/   -> glassmorphic diegetic HUD & LED drawer styles
docs/       -> architecture docs, lore guide, development guide, roadmap, and ADRs
```

See [docs/README.md](docs/README.md) for the complete architecture and decision documentation index.
