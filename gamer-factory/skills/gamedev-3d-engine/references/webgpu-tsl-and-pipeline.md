# WebGPU, TSL & Modern RenderPipeline Reference (Three.js r188+)

Use this path for new Three.js projects targeting modern shading, GPU compute, large dynamic light counts, or cross-backend portability (WebGPU with automatic WebGL 2 fallback).

## 1. Backend Selection Matrix

| Target Stack | Renderer / Imports | Shading | Post-Processing |
| --- | --- | --- | --- |
| New standalone Three.js (`r175+` / `r188`) | `WebGPURenderer` (`three/webgpu`) — auto-falls back to WebGL 2 | TSL (`three/tsl`) + `NodeMaterial` | `RenderPipeline` (replaces deprecated `PostProcessing`) |
| `@react-three/fiber` or legacy `three < 0.170` | `WebGLRenderer` (`three`) | GLSL / `ShaderMaterial` / `onBeforeCompile` | `EffectComposer` + `OutputPass` (see [hdr-vfx-and-shaders.md](hdr-vfx-and-shaders.md)) |

## 2. `WebGPURenderer` Async Initialization

`WebGPURenderer` initializes asynchronously. Always call `await renderer.init()` before manual `renderer.render()`, or use `renderer.setAnimationLoop()`, which awaits initialization automatically:

```ts
import * as THREE from 'three/webgpu';

const renderer = new THREE.WebGPURenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(width, height, false);

// Option A: manual init before first render()
await renderer.init();

// Option B: setAnimationLoop awaits init automatically (preferred for games)
renderer.setAnimationLoop((timestamp) => {
  // Clamp dt and update simulation with pre-allocated scratch objects
  renderer.render(scene, camera);
});
```

Keep `renderer.dispose()` (plus `renderer.setAnimationLoop(null)`) in `engine.destroy()`.

## 3. TSL (`three/tsl`) & `NodeMaterial`

TSL is Three.js's backend-agnostic shading language written in JavaScript/TypeScript. It compiles automatically to **WGSL** (WebGPU) or **GLSL** (WebGL 2 fallback) without brittle `#include` string patching via `onBeforeCompile`.

### Dynamic `MeshStandardNodeMaterial` Example

```ts
import * as THREE from 'three/webgpu';
import { color, sin, time, uniform } from 'three/tsl';

const uPulseSpeed = uniform(2.5);
const material = new THREE.MeshStandardNodeMaterial({
  roughness: 0.3,
  metalness: 0.85,
});

material.emissiveNode = color(0x38bdf8).mul(sin(time.mul(uPulseSpeed)).mul(0.5).add(0.5));
```

### World-Space Window Grid Projection (TSL Replacement for `onBeforeCompile`)

Use world-space coordinates (`positionWorld`, `normalWorld`) so stretched `InstancedMesh` or `BatchedMesh` buildings keep uniform window UVs across both WebGPU and WebGL 2:

```ts
import * as THREE from 'three/webgpu';
import { abs, positionWorld, normalWorld, select, smoothstep, step, texture, vec2 } from 'three/tsl';

export function createBuildingWindowMaterial(windowEmissiveTex: THREE.Texture): THREE.MeshStandardNodeMaterial {
  const mat = new THREE.MeshStandardNodeMaterial({
    color: 0x161b26,
    roughness: 0.65,
    metalness: 0.25,
  });

  const an = abs(normalWorld);
  const wuv = select(an.x.greaterThan(0.5), positionWorld.zy, positionWorld.xy);
  const gridUv = wuv.mul(vec2(1.0 / 16.0, 1.0 / 14.0));
  const sideMask = step(an.y, 0.5);
  const lobbyMask = smoothstep(2.5, 4.0, positionWorld.y);

  mat.emissiveNode = texture(windowEmissiveTex, gridUv).rgb.mul(sideMask).mul(lobbyMask);
  return mat;
}
```

> **Note:** On `WebGPURenderer`, never use `material.onBeforeCompile`—it is a WebGL-only hook and will not run on WGSL backends.

## 4. Modern `RenderPipeline` (Post-r183)

> **Deprecation warning:** `PostProcessing` was deprecated in Three.js **r183** and renamed to **`RenderPipeline`**. Always use `THREE.RenderPipeline` for new `WebGPURenderer` projects (`RenderPipeline` only works with `WebGPURenderer`).

```ts
import * as THREE from 'three/webgpu';
import { mrt, output, pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { film } from 'three/addons/tsl/display/FilmNode.js';
import { chromaticAberration } from 'three/addons/tsl/display/ChromaticAberrationNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';

const renderPipeline = new THREE.RenderPipeline(renderer);
const scenePass = pass(scene, camera);

// Optional MRT outputs for advanced screen-space nodes (GTAO, SSR, DoF)
scenePass.setMRT(mrt({ output }));
const sceneColor = scenePass.getTextureNode('output');

// Compose composable TSL post-processing nodes without manual ping-pong targets
const bloomPass = bloom(sceneColor, 0.75, 0.4, 0.88);
const graded = chromaticAberration(sceneColor.add(bloomPass), 0.002);
const filmed = film(graded, 0.06);

renderPipeline.outputNode = fxaa(filmed);

// Call renderPipeline.render() instead of renderer.render(scene, camera) inside the loop
```

Other common addon TSL nodes under `three/addons/tsl/display/`:
- `GTAONode` (ground-truth ambient occlusion)
- `SSRNode` (screen-space reflections)
- `DepthOfFieldNode`
- `SMAANode` / `TRAANode`
- `OutlineNode` (selection highlights in viewers/editors)
- `DenoiseNode` / `Lut3DNode`

## 5. GPU Compute & Scalable Lighting

- **GPU-Driven Particles & Simulation:** Allocate `THREE.StorageInstancedBufferAttribute` / `THREE.StorageBufferAttribute`, write a TSL compute node with `Fn(...)`, and dispatch `renderer.compute(computeNode)` once per frame before rendering to avoid CPU-to-GPU buffer uploads for thousands of particles.
- **Dynamic Light Counts (`ClusteredLighting`):** The strict WebGL constant light budget prevents shader recompilation hitches on WebGL 2. On `WebGPURenderer`, prefer `ClusteredLighting` / `ClusteredLightsNode` (`three/addons/lighting/ClusteredLighting.js`) when scenes need dozens of dynamic point/spot lights.
- **Large Outdoor Shadows (`CSMShadowNode`):** Use Cascaded Shadow Maps (`three/addons/csm/CSMShadowNode.js`) for crisp directional shadows across large worlds without wasting a single 4096×4096 shadow atlas.
- **Profiling:** Use `GPUTimer` and Three.js's built-in `Inspector` to measure actual GPU pass timings alongside CPU `requestAnimationFrame` delta.
