# Procedural 3D Modeling & PBR Technical Art Reference

## 1. Hard-Surface Procedural Modeling Without External `.glb` Dependencies

Combine Three.js parametric primitives to build believable vehicles, aircraft, props, and structures with crisp bevels and clean pivot hierarchies:

- **`ExtrudeGeometry` (`bevelEnabled: true`):** Side-profile silhouettes for wedge coupes, canopies, fuselages, and fenders. Always center Z via `geo.translate(0, 0, -depth * 0.5)`.
- **`RoundedBoxGeometry`:** Chamfered armor plates, chassis skirts, roof panels, capacitor housings, and louvers.
- **`LatheGeometry`:** Thruster bells, reactor cores, nose cones, and domes.
- **`TubeGeometry` / `TorusGeometry`:** Braided hydraulic hoses and high-voltage conduits arcing over wheel wells.

### Clean Pivot Hierarchies (Foldable Hover Wheels & Articulated Parts)
Wrap every wheel or articulated flap in its own `THREE.Group` pivot at the attachment joint so it rotates cleanly without offsetting thruster cones:

```ts
const wheelPivot = new THREE.Group();
wheelPivot.position.set(x, -0.34, z);

const wheelAssembly = new THREE.Group();
wheelAssembly.rotation.x = Math.PI / 2; // Folded horizontally for hover mode
wheelPivot.add(wheelAssembly);

const thrusterCone = new THREE.Mesh(coneGeo, plasmaConeMat);
thrusterCone.position.y = -1.1;
wheelPivot.add(thrusterCone);
```

## 2. Hybrid Asset-Slot Pattern (`AssetRegistry`)

Render procedural meshes immediately on boot, while allowing optional local `.glb` overrides from `./models/` without breaking materials, lights, or hitboxes:

```ts
export interface ModelSlot<T extends THREE.Object3D = THREE.Group> {
  id: string;
  proceduralFactory: () => T;
  glbUrl?: string;
}

export class AssetRegistry {
  private cache = new Map<string, THREE.Object3D>();

  async resolve<T extends THREE.Object3D>(
    slot: ModelSlot<T>,
    loader?: { loadAsync: (url: string) => Promise<{ scene: THREE.Group }> }
  ): Promise<T> {
    if (slot.glbUrl && loader) {
      try {
        const gltf = await loader.loadAsync(slot.glbUrl);
        gltf.scene.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        this.cache.set(slot.id, gltf.scene);
        return gltf.scene as unknown as T;
      } catch {
        // Fallback silently to procedural mesh if local .glb is absent
      }
    }
    const mesh = slot.proceduralFactory();
    this.cache.set(slot.id, mesh);
    return mesh;
  }
}
```

## 3. Procedural PBR & Offscreen Canvas Textures

Generate surface detail in memory via `HTMLCanvasElement` / `OffscreenCanvas` and set `anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())`:

- **Brushed Stainless Steel:** Horizontal 1px scanlines with subtle luminance jitter (`#c8ced6` base), `metalness: 0.9`–`1.0`, `roughness: 0.2`–`0.27`, `envMapIntensity: 1.2`.
- **Wet Asphalt + Specular Puddles:** Dark aggregate noise + hairline cracks for `map` (`SRGBColorSpace`), paired with a grayscale `roughnessMap` (`NoColorSpace`) where puddles are dark (`rgb(18,18,18)` -> mirror-like) and dry aggregate is bright (`rgb(205,205,205)`).
- **Dynamic License Plates & Badges:** Read strings directly from `LORE_CONFIG` into `CanvasTexture` generators. Never hardcode narrative text in 3D builders.

## 4. Massive Optimized Environments

### `InstancedMesh` & World-Space Window UVs (`onBeforeCompile`)
When scaling a single `BoxGeometry(1,1,1)` across 170+ buildings in an `InstancedMesh`, standard UVs stretch. Patch the building shader via `onBeforeCompile` to project emissive window grids in world space (`vBW`):

```ts
buildingMat.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vBW;\nvarying vec3 vBN;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 bw = vec4(transformed, 1.0);
      vec3 bn = objectNormal;
      #ifdef USE_INSTANCING
        bw = instanceMatrix * bw;
        bn = mat3(instanceMatrix) * bn;
      #endif
      bw = modelMatrix * bw;
      vBW = bw.xyz;
      vBN = normalize(mat3(modelMatrix) * bn);`);

  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vBW;\nvarying vec3 vBN;')
    .replace('#include <emissivemap_fragment>', `
      vec3 an = abs(vBN);
      vec2 wuv = an.x > 0.5 ? vBW.zy : vBW.xy;
      vec4 emissiveColor = texture2D(emissiveMap, wuv * vec2(1.0 / 16.0, 1.0 / 14.0));
      float sideMask = step(an.y, 0.5);
      float lobbyMask = smoothstep(2.5, 4.0, vBW.y);
      totalEmissiveRadiance *= emissiveColor.rgb * sideMask * lobbyMask;`);
};
```

### Synthetic `PMREMGenerator` Reflection Maps per Era
Keep a tiny offscreen `envScene` (sky dome + glowing light strips). When transitioning eras, update `envScene` colors, dispose the previous `WebGLRenderTarget`, and regenerate `envRT = pmrem.fromScene(envScene, 0.035); scene.environment = envRT.texture;` so metallic surfaces and puddles reflect the active palette.
