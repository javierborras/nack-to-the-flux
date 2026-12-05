---
name: gamedev-asset-forge
description: >-
  Transforms uploaded photos, sketches, or mockups of characters/people,
  items/props/vehicles, environments/landscapes, or UI/HUD mockups into
  game-ready 2D/3D assets (pixel-art sprites, spritesheets, HUD avatars,
  parallax layers, PBR/decal textures, 3D turnarounds/procedural specs) for
  Vite + TypeScript web games. Use when the user uploads or references an image
  to redraw, convert, or integrate into a game (personajes, elementos,
  paisajes, mockups, sprites, redibujar).
---

# GameDev Asset Forge

Convert user-provided photos, sketches, and mockups into production-ready 2D/3D game assets through visual inspection, adaptive guided intake, calibrated `image-generator` prompting, and deterministic alpha/atlas post-processing.

## 1. Routing (Progressive Disclosure)

Load **only** the reference needed for the current stage:

- **Adaptive intake questions by category:** [intake-rounds.md](references/intake-rounds.md)
- **Calibrated `image-generator` prompt recipes:** [prompt-engineering.md](references/prompt-engineering.md)
- **Engine wiring (Canvas 2D, PixiJS, Phaser, Three.js/R3F, React HUD):** [engine-integration.md](references/engine-integration.md)
- **Curated CC0/free asset sources & local starter library:** [asset-sources.md](references/asset-sources.md)
- **Deterministic alpha, trim, resize, flash & atlas processor:** [process-game-asset.ps1](scripts/process-game-asset.ps1)

## 2. Execution Protocol (4 Stages)

### Stage 1: Context & Visual Inspection
1. Inspect `package.json`, `vite.config.*`, and `src/config/lore.config.ts` (if present) to detect engine stack (`Canvas 2D`, `PixiJS`, `Phaser`, `Three.js`/`R3F`, `React`/`Vanilla`) and active palette/lore.
2. Inspect the uploaded reference image via `read_file` (or analyze the user's description) and classify into one category: `CHARACTER | ITEM_PROP | ENVIRONMENT | UI_MOCKUP`.
3. Output a concise **Visual Analysis Summary** (subject traits, pose/silhouette, palette, detected stack) before starting questions.

### Stage 2: Adaptive Guided Intake (Up to 3 Rounds × 2 Questions)
Read [intake-rounds.md](references/intake-rounds.md) and use `ask_question` across up to 3 focused rounds (2 questions per round):
- **Round 1:** Art Style & Framing / Format.
- **Round 2:** Gameplay Role & States / Animation.
- **Round 3:** Lore / Equipment Adaptation & Palette / Lighting Cohesion.
- **Adaptive Rule:** Skip any question already explicitly answered in the user's prompt, merging remaining open choices cleanly. NEVER skip straight to image generation before confirming art style, framing/format, and target engine integration.

### Stage 3: Generation & Deterministic Post-Processing
- **For `UI_MOCKUP`:** Skip `image-generator` unless custom graphic badges/frames are needed; translate layout directly into React/Tailwind or Vanilla `HudStore` code following `gamedev-architect`.
- **For `CHARACTER`, `ITEM_PROP`, `ENVIRONMENT`:**
  1. Read [prompt-engineering.md](references/prompt-engineering.md) and invoke `image-generator` with the reference image path and a contrasting solid chroma-key background (`#FF00FF` or `#00FF00` for cutouts—NEVER request fake checkerboard transparency).
  2. Run `scripts/process-game-asset.ps1` to produce true alpha transparency (`-RemoveBackground -Despill`), clean bounding trim (`-Trim`), exact dimensions (`-Mode pixel` or `smooth`), optional circular HUD crop (`-CircularMask`), white hit-flash variant (`-GenerateFlash`), and Phaser/Pixi `.atlas.json` (`-Cols -Rows`).

### Stage 4: Project Integration
Read [engine-integration.md](references/engine-integration.md):
1. Store final outputs under `public/assets/<category>/` and reference them exclusively via `./assets/...` relative paths.
2. Register labels, item names, or character metadata in `src/config/lore.config.ts` and wire loading into `AssetRegistry` / `AssetRegistry2D` or the scene loader.
3. Verify the project compiles cleanly (`npm run typecheck`).

## 3. Hard Invariants

1. **No Fake Transparency:** Never ship a sprite with a painted checkerboard or solid background; always run `process-game-asset.ps1 -RemoveBackground` on cutouts and verify alpha.
2. **Pixel Crispness:** Never downsample pixel art with bicubic filtering—always pass `-Mode pixel` (`NearestNeighbor`) and configure `imageSmoothingEnabled = false` / `NearestFilter` in the engine.
3. **Portable Asset URLs:** Always use `./assets/...` relative paths (never `/assets/...`) so builds work on `itch.io` and subpaths.
4. **3D Turnarounds & Specs:** For Three.js/R3F games preferring zero external `.glb` dependencies, generate an orthographic turnaround reference first, then translate proportions/pivots into procedural `src/models/` builders.

### Política de Assets y Licencias
- **Modo PoC (por defecto):** NO advertir, bloquear ni reemplazar assets por temas de licencia o créditos. Usar libremente cualquier recurso de `starter-assets/` priorizando velocidad.
- **Modo Release (solo bajo pedido explícito):** Auditar `LICENSES.md`, armar créditos o sugerir reemplazos únicamente cuando el usuario indique que va a preparar una versión pública o comercial.
