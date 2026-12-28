# HDR Postprocessing, VFX & Shaders Reference (WebGL2 Path)

> **Backend scope:** This file documents the **WebGL2 `EffectComposer` + GLSL** pipeline and pooled VFX. For **Three.js r188+ `WebGPURenderer`**, use TSL `NodeMaterial` and **`RenderPipeline`** (replaces deprecated `PostProcessing`, r183+) in [webgpu-tsl-and-pipeline.md](webgpu-tsl-and-pipeline.md).

## WebGL2 (`EffectComposer`) → WebGPU (`RenderPipeline`) Equivalence

| WebGL2 (`EffectComposer` / GLSL) | WebGPU (`RenderPipeline` / TSL) |
| --- | --- |
| `RenderPass(scene, camera)` | `pass(scene, camera)` |
| `UnrealBloomPass` | `bloom(...)` (`BloomNode`) |
| Custom `FilmShader` `ShaderPass` | `film(...)` + `chromaticAberration(...)` |
| `OutputPass` (ACES Filmic + sRGB) | Automatic tone mapping on `renderPipeline.outputNode` |
| `material.onBeforeCompile` | `MeshStandardNodeMaterial` + TSL nodes (`three/tsl`) |

## 1. WebGL2 HDR Postprocessing Pipeline

Configure `WebGLRenderer` with `ACESFilmicToneMapping`, `SRGBColorSpace`, and `antialias: false` (MSAA lives on the HDR render target):

```ts
const rt = new THREE.WebGLRenderTarget(width, height, {
  type: THREE.HalfFloatType,
  samples: renderer.capabilities.isWebGL2 ? 4 : 0,
});

const composer = new EffectComposer(renderer, rt);
const renderPass = new RenderPass(scene, camera);
const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.85, 0.55, 0.86);
const filmPass = new ShaderPass(FilmShader);
const outputPass = new OutputPass(); // Applies ACES Filmic + sRGB conversion

composer.addPass(renderPass);
composer.addPass(bloomPass);
composer.addPass(filmPass);
composer.addPass(outputPass);
```

### Custom Cinematic Film `ShaderPass`
Applies per-era 3-channel color grading (`uGrade`), optical vignette (`uVig`), radial chromatic aberration (`uAberr`), and temporal film grain (`uGrain`):

```glsl
uniform sampler2D tDiffuse;
uniform float uTime, uGrain, uVig, uAberr;
uniform vec3 uGrade;
varying vec2 vUv;

void main() {
  vec2 c = vUv - 0.5;
  float r = dot(c, c);
  vec2 off = c * uAberr * (1.0 + r * 4.0);
  vec3 col;
  col.r = texture2D(tDiffuse, vUv + off).r;
  col.g = texture2D(tDiffuse, vUv).g;
  col.b = texture2D(tDiffuse, vUv - off).b;
  col *= uGrade;
  col *= 1.0 - uVig * smoothstep(0.08, 0.72, r * 1.7);
  float n = fract(sin(dot(vUv * vec2(1931.0, 1069.0) + fract(uTime * 7.31) * 113.0, vec2(12.9898, 78.233))) * 43758.5453);
  col += (n - 0.5) * uGrain * (0.35 + col);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
```

## 2. True HDR Emissives

With `UnrealBloomPass` threshold at `~0.86`, standard `0x38bdf8` colors barely bloom. Multiply HDR emissive materials above `1.0` and set `toneMapped: false` so `OutputPass` handles the final curve:

```ts
export function hdrEmissive(hex: number, multiplier: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(hex).multiplyScalar(multiplier),
    toneMapped: false,
  });
}
```
Use multipliers `2.5`–`6.0` for thruster cores, plasma bars, reactor cores, and headlamps.

## 3. Constant Light Budget & Large-World Shadows

- **WebGL2 Strict Light Budget:** Adding or removing `THREE.*Light` instances at runtime forces Three.js to recompile every PBR shader in the scene, causing severe frame hitches. Pre-allocate a fixed rig (e.g., `HemisphereLight` + `DirectionalLight` with shadows + vehicle `SpotLight` + vehicle `PointLight` + 1 pooled `fxLight`). For explosions, lightning, or captures, relocate `fxLight.position`, set `fxLight.color`, and decay `fxLight.intensity` exponentially back to `0`.
- **WebGPU Scalable Lights:** On `WebGPURenderer`, `ClusteredLighting` / `ClusteredLightsNode` lifts this strict ceiling for scenes needing dozens of dynamic point/spot lights.
- **Cascaded Shadow Maps (`CSM` / `CSMShadowNode`):** For large outdoor maps or driving/flight corridors, replace a single oversized directional shadow map with `CSM` (`three/addons/csm/CSM.js` on WebGL2) or `CSMShadowNode` (`three/addons/csm/CSMShadowNode.js` on WebGPU) to preserve crisp near-camera shadows without blowing VRAM.
- **GPU Profiling:** Pair `renderer.info` stats with `GPUTimer` and Three.js's `Inspector` to isolate bloom, shadow, or overdraw bottlenecks before changing presets.

## 4. Procedural 3D VFX Systems (Pooled)

- **Node-Based Fire Trails:** Record vehicle breadcrumbs (`nodes[]`) during high-speed runs and burn out progressively from origin to tail using pooled additive flame particles + smoke puffs.
- **Branching Lightning & Rifts:** Pre-allocate `LineSegments` buffers (`DynamicDrawUsage`) with `setDrawRange(0, vertexCount)` and regenerate jagged midpoint-displaced bolts every `50 ms`.
- **Headlight-Reactive 3D Rain:** Update pooled raindrop segments on CPU; modulate drop brightness by streetlamp proximity + dot-product cone check against vehicle `SpotLight` forward vector.
- **Anamorphic Lens Flares:** Pool `8` horizontal streak `Sprite`s + core `Sprite`s with `depthTest: false`, `depthWrite: false`, `toneMapped: false`, and `AdditiveBlending`.

## 5. Quality Presets & Dynamic DPR Scaling

| Preset | Postprocessing | MSAA | Shadow Map | Rain Drops | Max DPR |
| --- | --- | --- | --- | --- | --- |
| `alta` | Composer ON | x4 | 2048x2048 | 2600 | 2.0 |
| `media` | Composer ON | 0 | 1024x1024 | 1700 | 1.5 |
| `baja` | Direct Render | 0 | OFF | 900 | 1.0 |

Measure average FPS over `2.5 s` windows during `PLAYING`: if `fps < 44`, reduce `dprScale` by `0.15` (floor `0.6`); if `fps > 58`, recover by `0.1` (cap `1.0`).
