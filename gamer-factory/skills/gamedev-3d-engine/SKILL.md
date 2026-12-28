---
name: gamedev-3d-engine
description: >-
  3D browser engine specialist for Three.js (r188+ WebGPU/TSL/RenderPipeline and
  WebGL2) and React Three Fiber (R3F) with Vite + TypeScript. Use when building
  3D games, interactive viewers/configurators, procedural models, GLTF/DRACO/KTX2/Meshopt
  pipelines, PBR/PMREM lighting, BatchedMesh/InstancedMesh worlds, animation/IK,
  spatial physics, HDR postprocessing, or GPU memory cleanup.
---

# GameDev 3D Engine

Architect and build high-performance 60 FPS 3D browser games and interactive 3D viewers in Three.js (`WebGPURenderer` + TSL or `WebGLRenderer`) or React Three Fiber (`@react-three/fiber`). Pair with `gamedev-architect` for FSM, `realDt`/`simDt`, `HudStore`, and React bridge discipline.

## 1. Routing (Progressive Disclosure)

Inspect `package.json` and read **only** the references needed:

- **Renderer setup, R3F `useFrame`, `three/addons/` GLTF/DRACO/KTX2/Meshopt, `RoomEnvironment`, On-Demand Rendering & `.dispose()`:** [scene-r3f-and-lifecycle.md](references/scene-r3f-and-lifecycle.md)
- **`WebGPURenderer` (auto WebGL2 fallback), TSL `NodeMaterial`, `RenderPipeline` (post-r183), GPU compute & `ClusteredLighting`:** [webgpu-tsl-and-pipeline.md](references/webgpu-tsl-and-pipeline.md)
- **Procedural hard-surface modeling, `AssetRegistry`, `BatchedMesh`, `LOD`/`Impostor`, `DecalGeometry`, PBR & `PMREMGenerator`:** [procedural-3d-and-pbr.md](references/procedural-3d-and-pbr.md)
- **WebGL2 HDR `EffectComposer`, equivalence table, `CSM` shadows, VFX & quality presets:** [hdr-vfx-and-shaders.md](references/hdr-vfx-and-shaders.md)
- **`AnimationMixer`, `SkeletonUtils`, `CCDIKSolver`, `Octree`/`Capsule`/`OBB`, `RapierPhysics`/`JoltPhysics` & `CSS2DRenderer`:** [animation-and-physics-3d.md](references/animation-and-physics-3d.md)
- **Fixed reference camera, 3D drivetrain/steering, swept & lock-on collisions:** [camera-and-3d-sim.md](references/camera-and-3d-sim.md)

## 2. Mandatory 3D Invariants

1. **Official Imports & Dual-Backend Discipline:** Always import addons from `three/addons/...` (never legacy `three/examples/jsm/...`). On `WebGPURenderer` (`three/webgpu`), call `await renderer.init()` before `render()` or use `setAnimationLoop()`, and use **`RenderPipeline`** (not `PostProcessing`, deprecated in r183).
2. **Color Space & Tone Mapping:** Set `renderer.toneMapping = THREE.ACESFilmicToneMapping` and `renderer.outputColorSpace = THREE.SRGBColorSpace` (or terminate WebGL2 HDR `HalfFloatType` composers with `OutputPass`). Cap `pixelRatio` at `Math.min(dpr, 2)` (`<= 1.5` under heavy post-processing).
3. **Zero-GC Hot Loops:** Never allocate `new THREE.Vector3()`, `Matrix4`, `Quaternion`, `Color`, or `Euler` inside `update()`, `render()`, or R3F `useFrame()`. Pre-allocate module-level scratch instances.
4. **Light Budget & Scalable Shadows:** On WebGL2, pre-allocate a constant `THREE.*Light` rig at init (no runtime `.add`/`.remove` lights). On WebGPU, use `ClusteredLightsNode` for many dynamic lights and `CSMShadowNode` for large outdoor worlds.
5. **Batching & Instancing Over Draw Calls:** Use `THREE.InstancedMesh` for identical geometry and `THREE.BatchedMesh` for *distinct* geometries sharing a material (match the first geometry's index/attribute layout).
6. **Deterministic GPU Disposal:** On unmount or reset, dispose geometries, materials (including arrays), textures, `BatchedMesh`, `RenderPipeline`/`composer`, render targets, `PMREMGenerator`, and `DRACOLoader`/`KTX2Loader` decoders.
7. **R3F Discipline (if using `@react-three/fiber`):** Mutate Three.js `ref` transforms directly inside `useFrame()` and read stores via `.getState()`—NEVER call React `setState` inside `useFrame()`.
