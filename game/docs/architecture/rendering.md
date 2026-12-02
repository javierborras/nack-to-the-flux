# Rendering, PBR, VFX & Procedural Models

## 1. HDR Postprocessing Pipeline (`src/render/renderer.ts`)

- `WebGLRenderer`: `antialias: false`, `SRGBColorSpace`, `ACESFilmicToneMapping`, `PCFSoftShadowMap`, `powerPreference: 'high-performance'`.
- `WebGLRenderTarget`: `THREE.HalfFloatType` with `samples: isWebGL2 ? 4 : 0` (MSAA in HDR space).
- `EffectComposer` pass chain:
  1. `RenderPass(scene, camera)`
  2. `UnrealBloomPass(res, strength=0.85, radius=0.55, threshold=0.86)`
  3. `ShaderPass(FilmShader)` — applies radial chromatic aberration (`uAberr = 0.0035`), vignette (`uVig = 0.55`), per-era 3-channel color grading (`uGrade`), and animated film grain (`uGrain = 0.03`, `uTime`)
  4. `OutputPass()` — applies ACES Filmic tone mapping and linear-to-sRGB conversion

HDR emissive materials use `toneMapped: false` with color multipliers `> 1.0` (typically `2.2`–`6.0`) so only high-energy elements trigger bloom.

## 2. Constant 5-Light Budget

Lights are pre-allocated once at startup and never added or removed at runtime to prevent Three.js shader recompilations:

| Light | Location | Role |
| --- | --- | --- |
| `hemi` (`HemisphereLight`) | `src/render/lights.ts` | Sky/ground ambient bounce driven by active era palette & lightning flash |
| `moon` (`DirectionalLight`) | `src/render/lights.ts` | Casts soft shadows (`2048x2048` on `alta`, `1024x1024` on `media`, off on `baja`) |
| `fxLight` (`PointLight`) | `src/render/lights.ts` | Pooled flash light relocated via `pulseLight()` and exponentially decayed |
| `spot` (`SpotLight`) | `src/models/interceptor.ts` | Vehicle forward headlights attached to `vehicle.root` |
| `glowLight` (`PointLight`) | `src/models/interceptor.ts` | Vehicle underglow / charge light attached to `vehicle.root` |

## 3. World, Instancing & Dynamic PMREM (`src/render/world.ts`, `src/render/palette.ts`)

- **Sky Dome & Stars:** Custom shader sky dome (`uTop`, `uBot`, `uGlow`, `uFog`, `uFlash`) centered on `camera.position` each frame, plus a 700-point starfield.
- **Wet Asphalt:** `MeshStandardMaterial` combining procedural `TEX.asphalt` (`map`) and `TEX.puddles` (`roughnessMap`), with road roughness modulated per era wetness (`1 - c.wet * 0.32`).
- **Instanced Streetlamps & Reflections:** `InstancedMesh` batches for poles, arms, heads, bulbs, additive ground pools (`TEX.pool`), and elongated wet-road reflections (`TEX.reflect`).
- **Instanced Cityscape:** `BoxGeometry(1, 1, 1)` scaled per building instance, with `buildingMat.onBeforeCompile` projecting `TEX.windows` in world space (`vBW`, `vBN`) so windows never stretch across varying building heights, plus instanced blinking aviation beacons on tall buildings (`h > 48`).
- **Dynamic PMREM:** `envScene` contains a mini sky dome and 8 light strips. `rebuildEnv(pal)` regenerates `scene.environment` via `pmrem.fromScene(envScene, 0.035)` on era change and disposes the previous `WebGLRenderTarget`.

## 4. Procedural VFX (`src/render/vfx.ts`)

- **`Particles` (`glow` = 2600 additive, `smoke` = 420 normal-blended):** Pre-allocated `Float32Array` attribute buffers with `DynamicDrawUsage`, `setDrawRange(0, n)`, and swap-and-pop slot recycling.
- **`flares`:** Pool of 8 anamorphic horizontal streak sprites + soft cores (`depthTest: false`, `toneMapped: false`).
- **`lightning`:** Pre-allocated 120-segment `LineSegments` buffer generating midpoint-displaced primary and branched bolts on storm strikes or Act II intro hit.
- **`rifts`:** Pool of 3 absorbable space-time rifts, each combining glow/core sprites with a 9-bolt dynamic `LineSegments` ring regenerated every 50 ms.
- **`wakes`:** Node-based fire trails spawned on 88 MPH escape, burning progressively from origin to tail (`burn = prog * 0.96`) over `4.4 s`, emitting additive fire and smoke particles.
- **`rain`:** Up to `3000` (`2600` on `alta`) CPU-updated line segments lit periodically by streetlamps and dynamically by a dot-product cone test against `rainLight` (the interceptor's forward `SpotLight`).

## 5. Procedural 3D Models & Era Backdrops

- **Interceptor (`src/models/interceptor.ts`):**
  - Wedge chassis extruded via `ExtrudeGeometry` (`bevelEnabled: true`) with brushed stainless steel (`TEX.brushed`, `metalness: 0.9`, `roughness: 0.2`).
  - Wedge glass cabin, brushed roof, and 5-slat stepped black rear louver.
  - 4 horizontally folded hover wheels with downward `AdditiveBlending` HDR cyan plasma cones.
  - Orange and black braided conduits arcing over front and rear wheel wells (`TorusGeometry` / `TubeGeometry`).
  - Front HDR cyan bumper bar (`toneMapped: false`), front grille badge (`TEX.grilleBadge`), quad headlights, white cylindrical micro-reactor with red cap, dorsal flux core with 3 counter-rotating gyroscopic rings, rear plumes, and rear license plate (`TEX.plate`).
  - 12 pre-ignition electrical arc segments active from `74` MPH and 3 `discharges` anchor points.
- **Items & Locomotive (`src/models/items.ts`, `src/models/locomotive.ts`):**
  - `createCell()`: brushed metal caps, glass cylinder, HDR yellow core.
  - `createAeroBoard()`: neon magenta deck, HDR cyan stripe, 2 glowing thruster discs.
  - `createDrone()`: dark metallic sphere, HDR red equatorial ring, blinking eye sprite.
  - `createLocomotive()`: 19th-century steam locomotive in black iron with brass/gold trim, animated wheels and side rods, cyan glowing rail, and HDR cyan plasma headlamp.
- **Era Backdrops (`src/render/textures.ts` `makeBackdrop`):** 2048×512 procedural panoramas dispatched by `era.landmarkType`: `canyon_viaduct`, `suburban_night`, `civic_storm`, `commercial_plaza`, `elevated_neon`, `horizon_stable`.

## 6. Quality Presets (`src/core/quality.ts`)

| Preset | Postprocessing (`useComposer`) | MSAA Samples | Shadow Map | Rain Drops (`rainCount`) | Max DPR |
| --- | --- | --- | --- | --- | --- |
| `alta` | ON | 4 (WebGL2) | `2048x2048` | `2600 * rainDensity` | `2.0` |
| `media` | ON | 0 | `1024x1024` | `1700 * rainDensity` | `1.5` |
| `baja` | OFF (direct render) | 0 | OFF | `900 * rainDensity` | `1.0` |
