# 3D Animation, IK, Spatial Collisions, Physics & Diegetic UI

Use this reference when building characters, animated machinery, third-person/FPS controllers, interactive 3D worlds, or technical viewers with anchored DOM labels.

## 1. Skeletal & Keyframe Animation (`AnimationMixer`)

Drive GLTF or procedural keyframe clips through `THREE.AnimationMixer` using clamped `simDt`, never raw frame delta:

```ts
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

// CRITICAL: clone skinned characters with SkeletonUtils, never gltf.scene.clone()
const character = SkeletonUtils.clone(gltf.scene);
const mixer = new THREE.AnimationMixer(character);

const idleAction = mixer.clipAction(idleClip);
const runAction = mixer.clipAction(runClip);
idleAction.play();

export function crossFade(from: THREE.AnimationAction, to: THREE.AnimationAction, duration = 0.2): void {
  to.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play();
  from.crossFadeTo(to, duration, false);
}

// Additive overlays (recoil, breathing, hit flinch)
// const flinchClip = THREE.AnimationUtils.makeClipAdditive(rawFlinchClip);

// Per-frame update (zero-GC)
mixer.update(simDt);
```

On teardown, call `mixer.stopAllAction()` and `mixer.uncacheRoot(character)`.

## 2. Inverse Kinematics (`CCDIKSolver`)

For procedural foot placement, turret tracking, or articulated robotic arms on a `SkinnedMesh`:

```ts
import { CCDIKSolver, CCDIKHelper } from 'three/addons/animation/CCDIKSolver.js';

const ikSolver = new CCDIKSolver(skinnedMesh, iksConfig);
// Optional debug visualization (disable in production)
const ikHelper = new CCDIKHelper(skinnedMesh, iksConfig);
scene.add(ikHelper);

// Inside fixed-step / frame update after target bone moves:
ikSolver.update();
```

## 3. Lightweight Spatial Collisions (Zero WASM Bundle)

For FPS, third-person exploration, and simple level geometry, Three.js ships zero-dependency spatial primitives under `three/addons/math/`:

- **`Octree`:** Builds a spatial acceleration tree directly from static level meshes (`worldOctree.fromGraphNode(levelGroup)`).
- **`Capsule`:** Swept player collider resolved via `worldOctree.capsuleIntersect(playerCapsule)`.
- **`OBB`:** Oriented bounding boxes for rotated vehicles, crates, and props where AABBs are too loose.

```ts
import { Octree } from 'three/addons/math/Octree.js';
import { Capsule } from 'three/addons/math/Capsule.js';

const worldOctree = new Octree();
worldOctree.fromGraphNode(levelGroup);

const playerCollider = new Capsule(
  new THREE.Vector3(0, 0.35, 0),
  new THREE.Vector3(0, 1.45, 0),
  0.35
);

// Inside fixed physics step (use pre-allocated scratch Vector3 for velocity)
const hit = worldOctree.capsuleIntersect(playerCollider);
if (hit) {
  playerCollider.translate(hit.normal.multiplyScalar(hit.depth));
}
```

## 4. Full 3D Physics Addons (`RapierPhysics` / `JoltPhysics`)

When rigid bodies, restitution, hinges, ragdolls, or suspension vehicles require a true solver, use Three.js's official addon adapters instead of hand-rolling constraint math:

- **`RapierPhysics`:** `three/addons/physics/RapierPhysics.js` (+ `RapierHelper` for collider wireframes). Fast Rust/WASM solver with deterministic stepping.
- **`JoltPhysics`:** `three/addons/physics/JoltPhysics.js`. Strong choice for complex multi-body scenes and vehicles.

```ts
import { RapierPhysics } from 'three/addons/physics/RapierPhysics.js';

const physics = await RapierPhysics();
physics.addScene(scene); // Automatically registers meshes carrying userData.physics
```

Always keep visual meshes synced to physics state and call fixed-rate simulation ticks separate from variable frame rendering.

## 5. Diegetic 3D UI & Crisp Picking

- **DOM Labels Anchored to 3D (`CSS2DRenderer` / `CSS3DRenderer`):** Avoid rasterizing crisp text, tooltips, or telemetry badges into `CanvasTexture` billboards. Mount lightweight HTML overlays with `CSS2DObject` (`three/addons/renderers/CSS2DRenderer.js`) and layer the overlay container with `pointer-events: none` so orbit/game controls stay responsive.
- **Layer-Filtered Picking (`Raycaster` / `InteractionManager`):** Assign interactive props to a dedicated layer (`mesh.layers.enable(1)`) and set `raycaster.layers.set(1)` so picking skips high-poly sky domes, terrain, and VFX particles. Pre-allocate `THREE.Raycaster` and `THREE.Vector2` outside pointer/frame handlers.
