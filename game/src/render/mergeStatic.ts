import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _bakeColor = new THREE.Color();

/**
 * Stamps a uniform linear RGB `color` vertex attribute onto a geometry
 * so multiple colored meshes can share one `vertexColors: true` material.
 */
export function bakeVertexColor(geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  if (!pos) return geo;
  _bakeColor.setHex(hex);
  const count = pos.count;
  const arr = new Float32Array(count * 3);
  const r = _bakeColor.r;
  const g = _bakeColor.g;
  const b = _bakeColor.b;
  for (let i = 0; i < count; i++) {
    const o = i * 3;
    arr[o] = r;
    arr[o + 1] = g;
    arr[o + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

interface MergeBucket {
  mat: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  renderOrder: number;
  meshes: THREE.Mesh[];
}

/**
 * Merges static `THREE.Mesh` descendants sharing the same single material and
 * shadow/renderOrder flags into single `BufferGeometry` batches under `root`.
 */
export function optimizeStaticSubtree(root: THREE.Object3D, skipSet?: Set<THREE.Object3D>): void {
  root.updateMatrixWorld(true);
  const invRoot = root.matrixWorld.clone().invert();
  const relMat = new THREE.Matrix4();

  const buckets = new Map<string, MergeBucket>();

  const collect = (node: THREE.Object3D): void => {
    if (node !== root && (skipSet?.has(node) || node.userData?.dynamic === true)) {
      return;
    }
    if (node instanceof THREE.Mesh) {
      if (
        !(node instanceof THREE.InstancedMesh) &&
        !(node instanceof THREE.SkinnedMesh) &&
        !Array.isArray(node.material) &&
        node.geometry &&
        node.geometry.attributes.position
      ) {
        const key = `${node.material.uuid}|${node.castShadow ? 1 : 0}|${node.receiveShadow ? 1 : 0}|${node.renderOrder}`;
        let bucket = buckets.get(key);
        if (!bucket) {
          bucket = {
            mat: node.material,
            castShadow: node.castShadow,
            receiveShadow: node.receiveShadow,
            renderOrder: node.renderOrder,
            meshes: [],
          };
          buckets.set(key, bucket);
        }
        bucket.meshes.push(node);
      }
    }
    const children = node.children;
    for (let i = 0; i < children.length; i++) {
      collect(children[i]);
    }
  };

  collect(root);

  const candidateDisposals = new Set<THREE.BufferGeometry>();

  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;

    const prepared: THREE.BufferGeometry[] = [];
    for (let i = 0; i < bucket.meshes.length; i++) {
      const m = bucket.meshes[i];
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.morphAttributes = {};
      if (!g.attributes.normal) g.computeVertexNormals();
      relMat.multiplyMatrices(invRoot, m.matrixWorld);
      g.applyMatrix4(relMat);
      prepared.push(g);
    }

    // Intersect attribute names and itemSizes across all geometries in the bucket
    const firstAttrs = prepared[0].attributes;
    const sharedNames: string[] = [];
    for (const name of Object.keys(firstAttrs)) {
      const itemSize = firstAttrs[name].itemSize;
      let ok = true;
      for (let i = 1; i < prepared.length; i++) {
        const attr = prepared[i].attributes[name];
        if (!attr || attr.itemSize !== itemSize) {
          ok = false;
          break;
        }
      }
      if (ok) sharedNames.push(name);
    }

    const sharedSet = new Set(sharedNames);
    for (let i = 0; i < prepared.length; i++) {
      const g = prepared[i];
      for (const name of Object.keys(g.attributes)) {
        if (!sharedSet.has(name)) g.deleteAttribute(name);
      }
    }

    const merged = mergeGeometries(prepared, false);
    for (let i = 0; i < prepared.length; i++) prepared[i].dispose();

    if (!merged) continue;

    const mergedMesh = new THREE.Mesh(merged, bucket.mat);
    mergedMesh.castShadow = bucket.castShadow;
    mergedMesh.receiveShadow = bucket.receiveShadow;
    mergedMesh.renderOrder = bucket.renderOrder;
    root.add(mergedMesh);

    for (let i = 0; i < bucket.meshes.length; i++) {
      const m = bucket.meshes[i];
      candidateDisposals.add(m.geometry);
      m.parent?.remove(m);
    }
  }

  // Safely dispose unreferenced original geometries
  if (candidateDisposals.size > 0) {
    const stillUsed = new Set<THREE.BufferGeometry>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry) {
        stillUsed.add(obj.geometry);
      }
    });
    for (const g of candidateDisposals) {
      if (!stillUsed.has(g)) g.dispose();
    }
  }

  // Prune empty non-skipped Groups
  const pruneEmptyGroups = (node: THREE.Object3D): boolean => {
    for (let i = node.children.length - 1; i >= 0; i--) {
      const child = node.children[i];
      if (skipSet?.has(child) || child.userData?.dynamic === true) continue;
      if (pruneEmptyGroups(child) && child instanceof THREE.Group) {
        node.remove(child);
      }
    }
    return node !== root && node instanceof THREE.Group && node.children.length === 0;
  };
  pruneEmptyGroups(root);
}
