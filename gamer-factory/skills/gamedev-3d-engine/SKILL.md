---
name: gamedev-3d-engine
description: >-
  3D browser game engine specialist for Three.js and React Three Fiber (R3F)
  with Vite + TypeScript. Use when building 3D games, procedural hard-surface
  models, GLTF/DRACO asset pipelines, PBR/PMREM lighting, HDR postprocessing,
  InstancedMesh worlds, 3D vehicle/flight physics, or WebGL memory cleanup.
---

# GameDev 3D Engine

Architect and build high-performance 60 FPS 3D browser games in Three.js or React Three Fiber (`@react-three/fiber`). Pair with `gamedev-architect` for FSM, `realDt`/`simDt`, `HudStore`, and React bridge discipline.

## 1. Routing (Progressive Disclosure)

Inspect `package.json` and read **only** the references needed:

- **Renderer setup, R3F `useFrame` rules, GLTF/DRACO & `.dispose()` cleanup:** [scene-r3f-and-lifecycle.md](references/scene-r3f-and-lifecycle.md)
- **Procedural hard-surface modeling, `AssetRegistry` slots, PBR & `PMREMGenerator`:** [procedural-3d-and-pbr.md](references/procedural-3d-and-pbr.md)
- **HDR `EffectComposer`, custom shaders, constant lights, VFX & quality presets:** [hdr-vfx-and-shaders.md](references/hdr-vfx-and-shaders.md)
- **Fixed reference camera, 3D drivetrain/steering, swept & lock-on collisions:** [camera-and-3d-sim.md](references/camera-and-3d-sim.md)

## 2. Mandatory 3D Invariants

1. **Color Space & Tone Mapping:** Set `renderer.toneMapping = THREE.ACESFilmicToneMapping` and `renderer.outputColorSpace = THREE.SRGBColorSpace` (or configure `OutputPass` at the end of an HDR `HalfFloatType` composer). Cap `pixelRatio` at `Math.min(dpr, 2)` (`<= 1.5` when heavy bloom/postprocessing is active).
2. **Zero-GC Hot Loops:** Never allocate `new THREE.Vector3()`, `Matrix4`, `Quaternion`, `Color`, or `Euler` inside `update()`, `render()`, or R3F `useFrame()`. Pre-allocate module-level scratch instances.
3. **Constant Light Budget:** Pre-allocate a fixed rig of `THREE.*Light` instances at scene init. NEVER add or remove lights at runtime (prevents Three.js shader recompilation hitches).
4. **Instancing Over Draw Calls:** Use `THREE.InstancedMesh` (or Drei `<Instances>`) for repeated props, buildings, trees, bullets, and track segments.
5. **Deterministic GPU Disposal:** On unmount or scene reset, traverse the scene graph to dispose geometries, materials (including arrays), textures, render targets, and `PMREMGenerator`.
6. **R3F Discipline (if using `@react-three/fiber`):** Mutate Three.js `ref` transforms directly inside `useFrame()` and read stores via `.getState()`—NEVER call React `setState` inside `useFrame()`.
