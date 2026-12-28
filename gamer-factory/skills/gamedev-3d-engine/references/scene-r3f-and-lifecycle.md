# Three.js Setup, React Three Fiber (R3F) & Lifecycle Cleanup Reference

For modern `WebGPURenderer` async setup, TSL, and `RenderPipeline` (post-r183), see [webgpu-tsl-and-pipeline.md](webgpu-tsl-and-pipeline.md).

## 1. Vanilla Three.js WebGL2 Renderer Setup

```ts
import * as THREE from 'three';

const renderer = new THREE.WebGLRenderer({
  powerPreference: 'high-performance',
  antialias: !useHdrComposer, // MSAA lives on the HalfFloat WebGLRenderTarget when composer is active
});
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
renderer.setSize(width, height, false);
```

## 2. React Three Fiber (R3F) Rules

When `@react-three/fiber` is in `package.json`:
- **Never `setState` inside `useFrame`:** Read simulation or store state imperatively (`useGameStore.getState()`), mutate `meshRef.current.position` / `.quaternion` directly, and clamp `const realDt = Math.min(delta, 0.05)`.
- **DPR Cap:** `<Canvas dpr={[1, 2]} shadows gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping }}>` (drop to `dpr={[1, 1.5]}` with `@react-three/postprocessing`).
- **Pre-allocated Scratch Objects:** Declare `const _v = new THREE.Vector3()` outside components; never `new THREE.Vector3()` inside `useFrame`.
- **Instancing:** Use `<instancedMesh>` with pre-allocated `Object3D` scratch helper (`_dummy.updateMatrix(); mesh.setMatrixAt(i, _dummy.matrix); mesh.instanceMatrix.needsUpdate = true;`).

## 3. Centralized GLTF + DRACO + KTX2 + Meshopt Loader

Always use the official `three/addons/...` import specifier (never legacy `three/examples/jsm/...`). Share decoders across loads so `BOOT` / `PRELOAD` reports real progress and GPU-compressed textures stay compact in VRAM:

```ts
import type * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export function createGltfLoader(
  renderer: THREE.WebGLRenderer,
  options: { dracoPath?: string; basisPath?: string } = {}
): {
  loader: GLTFLoader;
  dispose: () => void;
} {
  const draco = new DRACOLoader();
  draco.setDecoderPath(options.dracoPath ?? './draco/');

  const ktx2 = new KTX2Loader();
  ktx2.setTranscoderPath(options.basisPath ?? './basis/');
  ktx2.detectSupport(renderer);

  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  loader.setKTX2Loader(ktx2);
  loader.setMeshoptDecoder(MeshoptDecoder);

  return {
    loader,
    dispose: () => {
      draco.dispose();
      ktx2.dispose();
    },
  };
}
```

## 4. Quick Neutral IBL (`RoomEnvironment`)

For instant physically accurate PBR reflections in look-dev scenes, viewers, or configurators without authoring a custom sky rig:

```ts
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const pmrem = new THREE.PMREMGenerator(renderer);
const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
scene.environment = envRT.texture;
// Dispose envRT and pmrem in engine.destroy()
```

## 5. Rendering On Demand (3D Viewers, Configurators & Editors)

When building static technical viewers, CAD previews, or configurators (not continuous 60 FPS games), avoid burning GPU/battery on identical frames. Render only when controls, resize, or asset loads request a frame:

```ts
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;

let renderRequested = false;

function render(): void {
  renderRequested = false;
  if (controls.update()) {
    requestRenderIfNotRequested(); // Keep ticking until damping settles
  }
  renderer.render(scene, camera);
}

export function requestRenderIfNotRequested(): void {
  if (!renderRequested) {
    renderRequested = true;
    requestAnimationFrame(render);
  }
}

controls.addEventListener('change', requestRenderIfNotRequested);
window.addEventListener('resize', requestRenderIfNotRequested);
requestRenderIfNotRequested();
```

## 6. Complete Deterministic GPU Disposal (`disposeScene`)

Calling `renderer.dispose()` alone leaks geometries, materials, and `CanvasTexture`s. Traverse the scene graph and free all GPU allocations on unmount or scene swap:

```ts
const TEXTURE_SLOTS = [
  'map', 'normalMap', 'roughnessMap', 'metalnessMap',
  'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap', 'envMap',
] as const;

export function disposeMaterial(mat: THREE.Material): void {
  const record = mat as unknown as Record<string, unknown>;
  for (let i = 0; i < TEXTURE_SLOTS.length; i++) {
    const tex = record[TEXTURE_SLOTS[i]];
    if (tex && typeof (tex as THREE.Texture).dispose === 'function') {
      (tex as THREE.Texture).dispose();
    }
  }
  mat.dispose();
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if ((obj as THREE.BatchedMesh).isBatchedMesh) {
      (obj as THREE.BatchedMesh).dispose();
    }
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        for (let i = 0; i < mesh.material.length; i++) disposeMaterial(mesh.material[i]);
      } else {
        disposeMaterial(mesh.material);
      }
    }
  });
}
```

Also dispose `renderPipeline` (or `composer.dispose()`), `renderTarget.dispose()`, `pmrem.dispose()`, `envRT?.dispose()`, `dracoLoader.dispose()`, `ktx2Loader.dispose()`, and call `renderer.dispose()` inside `engine.destroy()`.
