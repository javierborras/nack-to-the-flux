import * as THREE from 'three';
import { U, V3 } from '../core/math';
import { scene } from './renderer';

interface CosmicRingSlot {
  group: THREE.Group;
  outer: THREE.Mesh;
  inner: THREE.Mesh;
  logCore: THREE.Group;
  portal: THREE.Mesh;
  portalMat: THREE.MeshBasicMaterial;
  pos: THREE.Vector3;
  active: boolean;
  hit: boolean;
  popT: number;
  spin: number;
}

const TIER_RING_COLORS = [
  new THREE.Color(0x5fd4ff).multiplyScalar(1.35),
  new THREE.Color(0xfde047).multiplyScalar(1.4),
  new THREE.Color(0xfb923c).multiplyScalar(1.45),
  new THREE.Color(0xff4560).multiplyScalar(1.5),
];

const STAR_PALETTE: ReadonlyArray<[number, number, number]> = [
  [0.55, 0.88, 1.0],
  [0.78, 0.58, 1.0],
  [1.0, 0.85, 0.55],
  [0.92, 0.95, 1.0],
];

const STAR_COUNT = 650;
const RING_SLOTS = 8;
const WORMHOLE_COUNT = 10;

function createCosmicEnvironment() {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);

  // 1. Warp Starstream (pre-allocated LineSegments, zero-GC)
  const starPos = new Float32Array(STAR_COUNT * 6);
  const starCol = new Float32Array(STAR_COUNT * 6);
  const starData = new Float32Array(STAR_COUNT * 4); // x, y, z, speed
  for (let i = 0; i < STAR_COUNT; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = U.rand(15, 86);
    const sx = Math.cos(a) * r;
    const sy = 11 + Math.sin(a) * r * 0.72;
    const sz = U.rand(-220, 30);
    const sp = U.rand(95, 145);
    starData[i * 4] = sx;
    starData[i * 4 + 1] = sy;
    starData[i * 4 + 2] = sz;
    starData[i * 4 + 3] = sp;
    const col = STAR_PALETTE[i % STAR_PALETTE.length];
    const o = i * 6;
    starCol[o] = col[0];
    starCol[o + 1] = col[1];
    starCol[o + 2] = col[2];
    starCol[o + 3] = col[0] * 0.2;
    starCol[o + 4] = col[1] * 0.2;
    starCol[o + 5] = col[2] * 0.2;
  }
  const starGeo = new THREE.BufferGeometry();
  const starPA = new THREE.BufferAttribute(starPos, 3).setUsage(THREE.DynamicDrawUsage);
  starGeo.setAttribute('position', starPA);
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const starMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const stars = new THREE.LineSegments(starGeo, starMat);
  stars.frustumCulled = false;
  group.add(stars);

  // 2. Distant Wormhole Corridor Rings
  const WORMHOLE_BASE_COLOR = new THREE.Color(0x6d4aff).multiplyScalar(0.85);
  const WORMHOLE_OVERDRIVE_COLOR = new THREE.Color(0xff3b5c).multiplyScalar(1.25);
  const wormholeGeo = new THREE.TorusGeometry(26, 0.34, 8, 40);
  const wormholeMat = new THREE.MeshBasicMaterial({
    color: WORMHOLE_BASE_COLOR.clone(),
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const wormholes: THREE.Mesh[] = [];
  for (let i = 0; i < WORMHOLE_COUNT; i++) {
    const wm = new THREE.Mesh(wormholeGeo, wormholeMat);
    wm.position.set(0, 11.2, -220 + (i / WORMHOLE_COUNT) * 240);
    group.add(wm);
    wormholes.push(wm);
  }

  // 3. Collectible Cosmic Temporal Rings (8 pre-allocated slots)
  const outerGeo = new THREE.TorusGeometry(4.4, 0.18, 12, 44);
  const innerGeo = new THREE.TorusGeometry(3.75, 0.06, 8, 36);
  const portalGeo = new THREE.CircleGeometry(4.2, 28);
  const logBodyGeo = new THREE.CylinderGeometry(0.28, 0.28, 1.35, 10);
  const logBandGeo = new THREE.TorusGeometry(0.32, 0.045, 6, 16);

  const outerMat = new THREE.MeshBasicMaterial({
    color: TIER_RING_COLORS[0].clone(),
    toneMapped: false,
  });
  const innerMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x7fe0ff).multiplyScalar(1.2),
    toneMapped: false,
  });
  const logWoodMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    emissive: 0xb45309,
    emissiveIntensity: 0.75,
    roughness: 0.4,
    metalness: 0.25,
  });
  const logBandMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfde047).multiplyScalar(1.35),
    toneMapped: false,
  });

  const rings: CosmicRingSlot[] = [];
  for (let i = 0; i < RING_SLOTS; i++) {
    const rg = new THREE.Group();
    rg.visible = false;

    const outer = new THREE.Mesh(outerGeo, outerMat);
    const inner = new THREE.Mesh(innerGeo, innerMat);
    const portalMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x8b5cf6).multiplyScalar(0.9),
      transparent: true,
      opacity: 0.1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const portal = new THREE.Mesh(portalGeo, portalMat);

    const logCore = new THREE.Group();
    const logMesh = new THREE.Mesh(logBodyGeo, logWoodMat);
    const b1 = new THREE.Mesh(logBandGeo, logBandMat);
    b1.rotation.x = Math.PI / 2;
    b1.position.y = 0.35;
    const b2 = new THREE.Mesh(logBandGeo, logBandMat);
    b2.rotation.x = Math.PI / 2;
    b2.position.y = -0.35;
    logCore.add(logMesh, b1, b2);
    logCore.rotation.z = 0.48;

    rg.add(outer, inner, portal, logCore);
    group.add(rg);
    rings.push({
      group: rg,
      outer,
      inner,
      logCore,
      portal,
      portalMat,
      pos: V3(),
      active: false,
      hit: false,
      popT: 0,
      spin: i * 0.8,
    });
  }

  let spawnTimer = 0;
  let curvePhase = 0;

  function spawnRingAt(zPos: number): void {
    const slot = rings.find((r) => !r.active);
    if (!slot) return;
    curvePhase += 0.82;
    const rx = U.clamp(Math.sin(curvePhase) * 8.2 + U.rand(-2.0, 2.0), -10.5, 10.5);
    const ry = U.clamp(11.4 + Math.cos(curvePhase * 0.85) * 4.2 + U.rand(-1.2, 1.2), 6.2, 16.8);
    slot.pos.set(rx, ry, zPos);
    slot.active = true;
    slot.hit = false;
    slot.popT = 0;
    slot.group.position.copy(slot.pos);
    slot.group.scale.setScalar(1);
    slot.portalMat.opacity = 0.1;
    slot.logCore.visible = true;
    slot.group.visible = true;
  }

  return {
    group,
    start(): void {
      group.visible = true;
      outerMat.color.copy(TIER_RING_COLORS[0]);
      wormholeMat.color.copy(WORMHOLE_BASE_COLOR);
      wormholeMat.opacity = 0.22;
      curvePhase = Math.random() * Math.PI * 2;
      spawnTimer = 0.9;
      for (let i = 0; i < rings.length; i++) {
        rings[i].active = false;
        rings[i].group.visible = false;
      }
      spawnRingAt(-55);
      spawnRingAt(-105);
      spawnRingAt(-155);
    },
    stop(): void {
      group.visible = false;
      for (let i = 0; i < rings.length; i++) {
        rings[i].active = false;
        rings[i].group.visible = false;
      }
    },
    setTier(tier: 0 | 1 | 2 | 3): void {
      outerMat.color.copy(TIER_RING_COLORS[tier]);
    },
    getNextRing(out: THREE.Vector3): boolean {
      let bestZ = -Infinity;
      let found = false;
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        if (!r.active || r.hit || r.pos.z > 2) continue;
        if (r.pos.z > bestZ) {
          bestZ = r.pos.z;
          out.copy(r.pos);
          found = true;
        }
      }
      return found;
    },
    update(
      dt: number,
      t: number,
      trainPos: THREE.Vector3,
      onHit: (pos: THREE.Vector3) => void,
      speedMult = 1
    ): void {
      const boostFactor = Math.max(0, speedMult - 1);
      const trailScale = 0.045 * (1 + Math.min(3.5, boostFactor * 1.45));
      // Advance warp starstream
      for (let i = 0; i < STAR_COUNT; i++) {
        const d = i * 4;
        const sp = starData[d + 3] * speedMult;
        let z = starData[d + 2] + sp * dt;
        if (z > 30) z -= 250;
        starData[d + 2] = z;
        const x = starData[d];
        const y = starData[d + 1];
        const o = i * 6;
        starPos[o] = x;
        starPos[o + 1] = y;
        starPos[o + 2] = z;
        starPos[o + 3] = x;
        starPos[o + 4] = y;
        starPos[o + 5] = z - sp * trailScale;
      }
      starPA.needsUpdate = true;

      // Advance wormhole tunnel rings
      wormholeMat.color.copy(WORMHOLE_BASE_COLOR).lerp(WORMHOLE_OVERDRIVE_COLOR, U.clamp(boostFactor / 0.85, 0, 1));
      wormholeMat.opacity = 0.22 + U.clamp(boostFactor / 0.85, 0, 1) * 0.14;
      for (let i = 0; i < wormholes.length; i++) {
        const wm = wormholes[i];
        wm.position.z += 72 * speedMult * dt;
        if (wm.position.z > 24) wm.position.z -= 240;
        wm.rotation.z = t * (0.25 + boostFactor * 0.65) + i * 0.4;
      }

      // Spawn new collectible temporal rings
      const ringSpeed = 60 * (1 + boostFactor * 0.78);
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnTimer = Math.max(0.36, 1.25 / (1 + boostFactor * 0.65));
        spawnRingAt(-190);
      }

      // Advance collectible rings & check nose/chassis pass-through
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        if (!r.active) continue;
        const prevZ = r.pos.z;
        r.pos.z += ringSpeed * dt;
        r.group.position.copy(r.pos);

        if (r.hit) {
          r.popT -= dt;
          const p = U.clamp(r.popT / 0.4, 0, 1);
          r.group.scale.setScalar(1 + (1 - p) * 0.7);
          r.portalMat.opacity = 0.26 * p;
          if (r.popT <= 0) {
            r.active = false;
            r.group.visible = false;
          }
          continue;
        }

        r.outer.rotation.z += dt * 1.4;
        r.inner.rotation.z -= dt * 2.3;
        r.logCore.rotation.y += dt * 3.4;

        if (r.pos.z >= trainPos.z - 2.5 && prevZ <= trainPos.z + 4.5) {
          const dist = Math.hypot(r.pos.x - trainPos.x, r.pos.y - (trainPos.y + 1.8));
          if (dist < 5.1) {
            r.hit = true;
            r.popT = 0.4;
            r.logCore.visible = false;
            onHit(r.pos);
            continue;
          }
        }

        if (r.pos.z > 16) {
          r.active = false;
          r.group.visible = false;
        }
      }
    },
  };
}

export const cosmos = createCosmicEnvironment();
