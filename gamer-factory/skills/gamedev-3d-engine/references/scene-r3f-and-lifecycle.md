# Three.js Setup, React Three Fiber (R3F) & Lifecycle Cleanup Reference

## 1. Vanilla Three.js Renderer Setup

```ts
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

## 3. Centralized GLTF + DRACO Loader with Real Progress

Centralize asset loading so `BOOT` / `PRELOAD` displays actual load progress before transitioning to `PLAYING`, and share `DRACOLoader` across loads:

```ts
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

export function createGltfLoader(dracoDecoderPath = './draco/'): {
  loader: GLTFLoader;
  dispose: () => void;
} {
  const draco = new DRACOLoader();
  draco.setDecoderPath(dracoDecoderPath);
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  return {
    loader,
    dispose: () => draco.dispose(),
  };
}
```

## 4. Complete Deterministic GPU Disposal (`disposeScene`)

Calling `renderer.dispose()` alone leaks geometries, materials, and `CanvasTexture`s. Traverse the scene and free all GPU allocations on unmount or scene swap:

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

Also dispose `composer.dispose()`, `renderTarget.dispose()`, `pmremGenerator.dispose()`, `envRenderTarget?.dispose()`, and call `renderer.dispose()` inside `engine.destroy()`.
