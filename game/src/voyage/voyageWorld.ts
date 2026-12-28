import * as THREE from 'three';
import { LORE_CONFIG } from '../config/lore.config';
import { U } from '../core/math';
import { createEraSkin, createTrafficSystem } from '../models/vehicleBlueprint';
import { scene } from '../render/renderer';
import { TEX } from '../render/textures';

export const VOYAGE_WORLD_LIMIT = 285;

export interface VoyageLandmarkMeta {
  id: 'C' | 'N' | 'E' | 'S' | 'W';
  label: string;
  x: number;
  z: number;
  color: string;
}

export const VOYAGE_LANDMARKS: readonly VoyageLandmarkMeta[] = [
  { id: 'C', label: LORE_CONFIG.voyage.landmarks.C, x: 0, z: -28, color: '#e2e8f0' },
  { id: 'N', label: LORE_CONFIG.voyage.landmarks.N, x: 0, z: -165, color: '#38bdf8' },
  { id: 'E', label: LORE_CONFIG.voyage.landmarks.E, x: 165, z: 0, color: '#fb923c' },
  { id: 'S', label: LORE_CONFIG.voyage.landmarks.S, x: 0, z: 165, color: '#22d3ee' },
  { id: 'W', label: LORE_CONFIG.voyage.landmarks.W, x: -130, z: 0, color: '#fde047' },
];

export const VOYAGE_SANDBOX_PALETTE = {
  skyTop: 0x071529,
  skyBot: 0x164468,
  fog: 0x0f2740,
  ambient: 0x8cc8f8,
  fogDensity: 0.0022,
  stars: 0.35,
} as const;

interface RooftopPad {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  topY: number;
}

const ROOFTOP_PADS: readonly RooftopPad[] = [
  { cx: -175, cz: -22, halfW: 11, halfD: 11, topY: 14 },
  { cx: -175, cz: 24, halfW: 11, halfD: 11, topY: 24 },
];

const MR_FUSION_SPAWNS: ReadonlyArray<readonly [number, number]> = [
  [0, 34],
  [0, 8],
  [0, -14],
  [0, -70],
  [0, -125],
  [0, 120],
  [55, 0],
  [115, 0],
  [-55, 0],
  [-95, 0],
  [95, 95],
  [-95, 95],
  [95, -95],
  [-95, -95],
] as const;

export interface VoyageMrFusionPickup {
  x: number;
  z: number;
  respawnT: number;
}

const _pickupHit = { amount: 0, x: 0, y: 0, z: 0 };
const _ringHit = { amount: 0, x: 0, y: 0, z: 0 };

/**
 * Computes ground / ramp / rooftop pad elevation beneath `(x, z)` given the car's current altitude.
 * Allows smooth driving up the West stunt ramp (x in [-150, -110], z in [-10, 10]) and landing on West pads.
 */
export function getVoyageGroundHeight(x: number, z: number, currentY: number): number {
  let h = 0;

  // West Stunt Ramp: climbs smoothly from y = 0 at x = -110 to y = 10 at x = -150
  if (x >= -150 && x <= -110 && Math.abs(z) <= 10.2) {
    const t = U.clamp((-110 - x) / 40, 0, 1);
    const rampY = t * 10;
    if (currentY >= rampY - 1.5) h = Math.max(h, rampY);
  }

  // West Elevated Landing Pads (engage when car is at or above roof deck)
  for (let i = 0; i < ROOFTOP_PADS.length; i++) {
    const p = ROOFTOP_PADS[i];
    if (
      Math.abs(x - p.cx) <= p.halfW &&
      Math.abs(z - p.cz) <= p.halfD &&
      currentY >= p.topY - 1.4
    ) {
      h = Math.max(h, p.topY);
    }
  }

  return h;
}

function createOpenWorldSandbox() {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  // Materials (0 THREE.*Light — emissive MeshBasicMaterial + scene hemi/moon)
  const valleyMat = new THREE.MeshStandardMaterial({
    color: 0x1e2c3a,
    roughness: 0.94,
    metalness: 0.04,
  });
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0x626b78,
    map: TEX.asphalt,
    roughnessMap: TEX.puddles,
    roughness: 0.72,
    metalness: 0.08,
  });
  const lineWhiteMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
  const lineAmberMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const cyanNeonMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x38bdf8).multiplyScalar(2.0),
    toneMapped: false,
  });
  const fuchsiaNeonMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xf472b6).multiplyScalar(1.9),
    toneMapped: false,
  });
  const yellowBeaconMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfde047).multiplyScalar(2.1),
    toneMapped: false,
  });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.78, metalness: 0.18 });
  const towerGlassMat = new THREE.MeshStandardMaterial({
    color: 0x142238,
    roughness: 0.32,
    metalness: 0.65,
  });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x7c462b, roughness: 0.92, metalness: 0.02 });
  const canyonMat = new THREE.MeshStandardMaterial({ color: 0x935334, roughness: 0.9, metalness: 0.02 });
  const rimMtnMat = new THREE.MeshStandardMaterial({ color: 0x162436, roughness: 0.95, metalness: 0 });
  const treeMat = new THREE.MeshStandardMaterial({ color: 0x1f4d43, roughness: 0.88, metalness: 0 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 0.9, metalness: 0 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.75 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9fe3ff).multiplyScalar(2.2), toneMapped: false });
  const clockFaceMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xfef08a).multiplyScalar(1.5),
    toneMapped: false,
  });

  // 1. Valley terrain + 4-way paved roads + ring road + 88 MPH runway
  const valley = new THREE.Mesh(new THREE.PlaneGeometry(780, 780), valleyMat);
  valley.rotation.x = -Math.PI / 2;
  valley.position.y = -0.05;
  valley.receiveShadow = true;
  root.add(valley);

  const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(22, 570), asphaltMat);
  roadNS.rotation.x = -Math.PI / 2;
  roadNS.position.y = 0.01;
  roadNS.receiveShadow = true;
  root.add(roadNS);

  const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(570, 22), asphaltMat);
  roadEW.rotation.x = -Math.PI / 2;
  roadEW.position.y = 0.012;
  roadEW.receiveShadow = true;
  root.add(roadEW);

  const ringRoad = new THREE.Mesh(new THREE.RingGeometry(126, 144, 72), asphaltMat);
  ringRoad.rotation.x = -Math.PI / 2;
  ringRoad.position.y = 0.014;
  ringRoad.receiveShadow = true;
  root.add(ringRoad);

  const ringInnerEdge = new THREE.Mesh(new THREE.RingGeometry(125.6, 126.1, 72), cyanNeonMat);
  ringInnerEdge.rotation.x = -Math.PI / 2;
  ringInnerEdge.position.y = 0.02;
  root.add(ringInnerEdge);

  const centerPlaza = new THREE.Mesh(new THREE.CircleGeometry(24, 36), concreteMat);
  centerPlaza.rotation.x = -Math.PI / 2;
  centerPlaza.position.y = 0.018;
  root.add(centerPlaza);

  const centerRing = new THREE.Mesh(new THREE.RingGeometry(23.5, 24.2, 40), cyanNeonMat);
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.y = 0.025;
  root.add(centerRing);

  // Dashed lane lines along N-S and E-W roads + 88 MPH takeoff chevrons
  const dummy = new THREE.Object3D();
  const dashGeo = new THREE.PlaneGeometry(0.32, 4.2);
  const nsDashes = new THREE.InstancedMesh(dashGeo, lineAmberMat, 60);
  const ewDashes = new THREE.InstancedMesh(dashGeo, lineAmberMat, 60);
  let ki = 0;
  let kj = 0;
  for (let d = -270; d <= 270; d += 12) {
    if (Math.abs(d) > 22 && ki < 60) {
      dummy.position.set(0, 0.025, d);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      nsDashes.setMatrixAt(ki++, dummy.matrix);
    }
    if (Math.abs(d) > 22 && kj < 60) {
      dummy.position.set(d, 0.025, 0);
      dummy.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      dummy.updateMatrix();
      ewDashes.setMatrixAt(kj++, dummy.matrix);
    }
  }
  nsDashes.count = ki;
  ewDashes.count = kj;
  root.add(nsDashes, ewDashes);

  for (let z = 65; z >= -115; z -= 30) {
    [-7.5, 7.5].forEach((sx) => {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 7), lineWhiteMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(sx, 0.026, z);
      root.add(strip);
    });
  }

  // 2. Central Clock Obelisk (placed at z = -28 so driving straight North from z=60 has open plaza)
  const obeliskBase = new THREE.Mesh(new THREE.BoxGeometry(7, 2.2, 7), concreteMat);
  obeliskBase.position.set(0, 1.1, -28);
  const obeliskShaft = new THREE.Mesh(new THREE.BoxGeometry(4.2, 16, 4.2), concreteMat);
  obeliskShaft.position.set(0, 10, -28);
  const obeliskTop = new THREE.Mesh(new THREE.ConeGeometry(3.4, 4.5, 4), concreteMat);
  obeliskTop.rotation.y = Math.PI / 4;
  obeliskTop.position.set(0, 20.2, -28);
  const clockDisc = new THREE.Mesh(new THREE.CircleGeometry(1.45, 24), clockFaceMat);
  clockDisc.position.set(0, 14.5, -25.88);
  root.add(obeliskBase, obeliskShaft, obeliskTop, clockDisc);

  // 3. NORTH (0, -165): Twin Skyway Neon Towers + Elevated Skybridge Arch
  [-22, 22].forEach((tx) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(16, 52, 16), towerGlassMat);
    tower.position.set(tx, 26, -165);
    const bandA = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.5, 16.4), cyanNeonMat);
    bandA.position.set(tx, 26, -165);
    const bandB = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.5, 16.4), fuchsiaNeonMat);
    bandB.position.set(tx, 50, -165);
    root.add(tower, bandA, bandB);
  });
  const skybridge = new THREE.Mesh(new THREE.BoxGeometry(46, 3.2, 10), concreteMat);
  skybridge.position.set(0, 26.5, -165);
  const skybridgeTrim = new THREE.Mesh(new THREE.BoxGeometry(46.2, 0.45, 10.3), cyanNeonMat);
  skybridgeTrim.position.set(0, 25, -165);
  root.add(skybridge, skybridgeTrim);

  // 4. EAST (+165, 0): Desert Canyon Mesas + Natural Rock Arch
  [-28, 28].forEach((mz) => {
    const mesa = new THREE.Mesh(new THREE.CylinderGeometry(16, 23, 30, 7), canyonMat);
    mesa.position.set(165, 15, mz);
    root.add(mesa);
  });
  const rockArch = new THREE.Mesh(new THREE.TorusGeometry(24, 4.4, 8, 20, Math.PI), rockMat);
  rockArch.rotation.y = Math.PI / 2;
  rockArch.position.set(165, 2, 0);
  root.add(rockArch);

  // 5. SOUTH (0, +165): 6 Floating Cyan/Gold Aerial Practice Rings
  const skyRings: Array<{ mesh: THREE.Mesh; x: number; baseY: number; z: number; phase: number; cooldown: number }> = [];
  const ringConfigs: Array<[number, number, number, number, boolean]> = [
    [0, 12, 128, 0, false],
    [18, 20, 152, -0.35, true],
    [0, 30, 178, 0.25, false],
    [-22, 24, 198, 0.5, true],
    [0, 16, 222, -0.15, false],
    [14, 36, 166, 0.7, true],
  ];
  ringConfigs.forEach(([rx, ry, rz, rotY, gold], idx) => {
    const rMesh = new THREE.Mesh(
      new THREE.TorusGeometry(6.5, 0.42, 12, 32),
      gold ? yellowBeaconMat : cyanNeonMat
    );
    rMesh.position.set(rx, ry, rz);
    rMesh.rotation.y = rotY;
    root.add(rMesh);
    skyRings.push({ mesh: rMesh, x: rx, baseY: ry, z: rz, phase: idx * 1.1, cooldown: 0 });
  });

  // 5b. Mr. Fusion Energy Capsules scattered along valley roads
  const fusionCoreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0x4ade80).multiplyScalar(2.0),
    toneMapped: false,
  });
  const fusionCapMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.35,
    metalness: 0.72,
  });
  const fusionCoreGeo = new THREE.CylinderGeometry(0.46, 0.46, 1.05, 12);
  const fusionCapGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.22, 12);
  const fusionRingGeo = new THREE.TorusGeometry(0.86, 0.08, 8, 24);
  const fusionPickups: Array<{ group: THREE.Group; ring: THREE.Mesh; x: number; z: number; phase: number; respawnT: number }> = [];
  MR_FUSION_SPAWNS.forEach(([fx, fz], idx) => {
    const g = new THREE.Group();
    const core = new THREE.Mesh(fusionCoreGeo, fusionCoreMat);
    const topCap = new THREE.Mesh(fusionCapGeo, fusionCapMat);
    topCap.position.y = 0.62;
    const botCap = new THREE.Mesh(fusionCapGeo, fusionCapMat);
    botCap.position.y = -0.62;
    const ring = new THREE.Mesh(fusionRingGeo, cyanNeonMat);
    ring.rotation.x = Math.PI * 0.35;
    g.add(core, topCap, botCap, ring);
    g.position.set(fx, 1.45, fz);
    root.add(g);
    fusionPickups.push({ group: g, ring, x: fx, z: fz, phase: idx * 0.75, respawnT: 0 });
  });

  // 6. WEST (-165, 0): Drive-Up Stunt Ramp + Elevated Rooftop Landing Pads
  // Ramp spans x in [-150, -110] (len 40), climbing y = 0 -> y = 10; constructed as wedge/tilted deck
  const rampLen = Math.hypot(40, 10);
  const rampSlope = Math.atan2(10, 40);
  const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.8, 20), concreteMat);
  rampDeck.position.set(-130, 4.65, 0);
  rampDeck.rotation.z = -rampSlope;
  const rampBase = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 20), concreteMat);
  rampBase.position.set(-145, 5, 0);
  const rampEdgeL = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.25, 0.3), yellowBeaconMat);
  rampEdgeL.position.set(-130, 5.15, -9.85);
  rampEdgeL.rotation.z = -rampSlope;
  const rampEdgeR = new THREE.Mesh(new THREE.BoxGeometry(rampLen, 0.25, 0.3), yellowBeaconMat);
  rampEdgeR.position.set(-130, 5.15, 9.85);
  rampEdgeR.rotation.z = -rampSlope;
  const rampLip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.3, 20.2), cyanNeonMat);
  rampLip.position.set(-150, 10.05, 0);
  root.add(rampDeck, rampBase, rampEdgeL, rampEdgeR, rampLip);

  ROOFTOP_PADS.forEach((pad) => {
    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(pad.halfW * 2, pad.topY, pad.halfD * 2),
      concreteMat
    );
    bldg.position.set(pad.cx, pad.topY * 0.5, pad.cz);
    const padRing = new THREE.Mesh(new THREE.RingGeometry(7.2, 8.2, 32), yellowBeaconMat);
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.set(pad.cx, pad.topY + 0.05, pad.cz);
    const padSquare = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.8, 4), cyanNeonMat);
    padSquare.rotation.x = -Math.PI / 2;
    padSquare.rotation.z = Math.PI / 4;
    padSquare.position.set(pad.cx, pad.topY + 0.06, pad.cz);
    root.add(bldg, padRing, padSquare);
  });

  // 7. Outer valley perimeter mountain peaks + roadside beacon poles + scattered trees
  const mtnCount = 34;
  const mtns = new THREE.InstancedMesh(new THREE.ConeGeometry(42, 76, 6), rimMtnMat, mtnCount);
  for (let i = 0; i < mtnCount; i++) {
    const a = (i / mtnCount) * Math.PI * 2;
    const dist = 335 + (i % 3) * 28;
    const s = 0.8 + (i % 4) * 0.22;
    dummy.position.set(Math.cos(a) * dist, 34 * s, Math.sin(a) * dist);
    dummy.rotation.set(0, a * 1.3, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    mtns.setMatrixAt(i, dummy.matrix);
  }
  root.add(mtns);

  const lampCoords: Array<[number, number]> = [];
  for (let d = -240; d <= 240; d += 48) {
    if (Math.abs(d) > 26) {
      lampCoords.push([-12.2, d], [12.2, d], [d, -12.2], [d, 12.2]);
    }
  }
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.18, 7, 8), poleMat, lampCoords.length);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.32, 8, 8), bulbMat, lampCoords.length);
  lampCoords.forEach(([lx, lz], i) => {
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.position.set(lx, 3.5, lz);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lx, 7.1, lz);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
  });
  root.add(poles, bulbs);

  // Sparse valley trees in the 4 outer quadrants for motion parallax without cluttering roads
  const treeCoords: Array<[number, number, number]> = [];
  const quadrants: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];
  quadrants.forEach(([qx, qz], qi) => {
    for (let k = 0; k < 10; k++) {
      const tx = qx * (54 + ((k * 37 + qi * 19) % 165));
      const tz = qz * (52 + ((k * 53 + qi * 29) % 165));
      if (Math.abs(Math.hypot(tx, tz) - 135) < 16) continue;
      treeCoords.push([tx, tz, 0.85 + ((k + qi) % 4) * 0.2]);
    }
  });
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.5, 3, 6), trunkMat, treeCoords.length);
  const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(2.6, 6.8, 7), treeMat, treeCoords.length);
  treeCoords.forEach(([tx, tz, s], i) => {
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(s);
    dummy.position.set(tx, 1.5 * s, tz);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(tx, 5.2 * s, tz);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);
  });
  root.add(trunks, crowns);

  // 8. Ambient Voyage Traffic (4 ground road vehicles + 6 high aerial hover ring cruisers)
  const voyageTraffic = createTrafficSystem([
    // Ground traffic on North & East avenues (clear of center plaza, Mr. Fusion centerline, and West ramp)
    {
      axis: 'z',
      pos: -110,
      laneCoord: -6.8,
      speed: -12,
      minBound: -245,
      maxBound: -42,
      blueprint: {
        chassis: 'sedan_80s',
        locomotion: 'ground',
        skin: createEraSkin('voyage', 0x64748b),
      },
    },
    {
      axis: 'z',
      pos: -185,
      laneCoord: 6.8,
      speed: 14,
      minBound: -245,
      maxBound: -42,
      blueprint: {
        chassis: 'sport_coupe',
        locomotion: 'ground',
        skin: createEraSkin('voyage', 0xc1121f, { accent: 0x0f172a }),
      },
    },
    {
      axis: 'x',
      pos: 85,
      laneCoord: -6.5,
      speed: -11,
      minBound: 42,
      maxBound: 245,
      blueprint: {
        chassis: 'jeep_cj7',
        locomotion: 'ground',
        skin: createEraSkin('voyage', 0x28478a, { seat: 0x7c1f1f }),
      },
    },
    {
      axis: 'x',
      pos: 170,
      laneCoord: 6.5,
      speed: 13,
      minBound: 42,
      maxBound: 245,
      blueprint: {
        chassis: 'classic_50s',
        locomotion: 'ground',
        skin: createEraSkin('voyage', 0xf472b6, { accent: 0x1e293b }),
      },
    },
    // Aerial hover cruisers circling above the Ring Road (y = 38..43, clear of North skybridge & West pads)
    {
      axis: 'ring',
      radius: 135,
      angle: 0.2,
      speed: 22,
      baseY: 38.5,
      phase: 0.3,
      hoverAmplitude: 3.0,
      hoverFrequency: 3.4,
      blueprint: {
        chassis: 'sport_coupe',
        locomotion: 'hover',
        skin: createEraSkin('voyage', 0xc1121f, { accent: 0x0f172a }),
        allowHoverGlow: true,
      },
    },
    {
      axis: 'ring',
      radius: 135,
      angle: 1.25,
      speed: -18,
      baseY: 40.5,
      phase: 1.4,
      hoverAmplitude: 4.5,
      hoverFrequency: 2.2,
      blueprint: {
        chassis: 'classic_50s',
        locomotion: 'hover',
        skin: createEraSkin('voyage', 0xf472b6, {
          accent: 0x0f172a,
          wheelHousing: 0xd99b1e,
          hoverCore: 0xf59e0b,
        }),
        allowHoverGlow: true,
      },
    },
    {
      axis: 'ring',
      radius: 135,
      angle: 2.3,
      speed: 20,
      baseY: 39.2,
      phase: 2.5,
      hoverAmplitude: 3.4,
      hoverFrequency: 2.8,
      blueprint: {
        chassis: 'monolith_sedan',
        locomotion: 'hover',
        skin: createEraSkin('voyage', 0x9aa6b5),
        allowHoverGlow: true,
      },
    },
    {
      axis: 'ring',
      radius: 135,
      angle: 3.35,
      speed: -21,
      baseY: 41.5,
      phase: 3.1,
      hoverAmplitude: 3.2,
      hoverFrequency: 3.0,
      blueprint: {
        chassis: 'aero_coupe',
        locomotion: 'hover',
        skin: createEraSkin('voyage', 0xe2e8f0),
        allowHoverGlow: true,
      },
    },
    {
      axis: 'ring',
      radius: 135,
      angle: 4.4,
      speed: 17,
      baseY: 42.8,
      phase: 4.2,
      hoverAmplitude: 2.8,
      hoverFrequency: 4.2,
      blueprint: {
        chassis: 'micro_pod',
        locomotion: 'hover',
        skin: createEraSkin('voyage', 0xea580c),
        scale: 0.9,
        allowHoverGlow: true,
      },
    },
    {
      axis: 'ring',
      radius: 135,
      angle: 5.45,
      speed: -16,
      baseY: 38.0,
      phase: 5.0,
      hoverAmplitude: 5.2,
      hoverFrequency: 1.9,
      blueprint: {
        chassis: 'van_80s',
        locomotion: 'hover',
        skin: createEraSkin('voyage', 0x115e59, {
          accent: 0xca8a04,
          hasStripe: true,
          roofBeacon: 0xf59e0b,
        }),
        scale: 1.1,
        allowHoverGlow: true,
      },
    },
  ]);
  root.add(voyageTraffic.group);

  return {
    root,
    show(): void {
      root.visible = true;
    },
    hide(): void {
      root.visible = false;
    },
    reset(): void {
      for (let i = 0; i < skyRings.length; i++) {
        skyRings[i].mesh.position.y = skyRings[i].baseY;
        skyRings[i].cooldown = 0;
      }
      for (let i = 0; i < fusionPickups.length; i++) {
        const p = fusionPickups[i];
        p.respawnT = 0;
        p.group.visible = true;
        p.group.position.y = 1.45;
      }
    },
    update(dt: number, t: number): void {
      voyageTraffic.update(dt, t);
      for (let i = 0; i < skyRings.length; i++) {
        const sr = skyRings[i];
        sr.mesh.position.y = sr.baseY + Math.sin(t * 1.4 + sr.phase) * 0.85;
        if (sr.cooldown > 0) sr.cooldown = Math.max(0, sr.cooldown - dt);
      }
      for (let i = 0; i < fusionPickups.length; i++) {
        const p = fusionPickups[i];
        if (p.respawnT > 0) {
          p.respawnT = Math.max(0, p.respawnT - dt);
          if (p.respawnT === 0) p.group.visible = true;
        }
        if (p.group.visible) {
          p.group.position.y = 1.45 + Math.sin(t * 2.6 + p.phase) * 0.28;
          p.group.rotation.y = t * 1.9 + p.phase;
          p.ring.rotation.z = t * 2.4;
        }
      }
    },
    getMrFusionPickups(): ReadonlyArray<VoyageMrFusionPickup> {
      return fusionPickups;
    },
    collectMrFusionPickup(x: number, y: number, z: number): { amount: number; x: number; y: number; z: number } | null {
      if (y > 4.5) return null;
      for (let i = 0; i < fusionPickups.length; i++) {
        const p = fusionPickups[i];
        if (p.respawnT > 0) continue;
        const dx = x - p.x;
        const dz = z - p.z;
        if (dx * dx + dz * dz <= 4.2 * 4.2) {
          p.respawnT = 12;
          p.group.visible = false;
          _pickupHit.amount = 35;
          _pickupHit.x = p.x;
          _pickupHit.y = 1.45;
          _pickupHit.z = p.z;
          return _pickupHit;
        }
      }
      return null;
    },
    checkSkyRingPass(x: number, y: number, z: number): { amount: number; x: number; y: number; z: number } | null {
      for (let i = 0; i < skyRings.length; i++) {
        const sr = skyRings[i];
        if (sr.cooldown > 0) continue;
        const dx = x - sr.x;
        const dy = y - sr.mesh.position.y;
        const dz = z - sr.z;
        if (dx * dx + dy * dy + dz * dz <= 7.2 * 7.2) {
          sr.cooldown = 5.0;
          _ringHit.amount = 40;
          _ringHit.x = sr.x;
          _ringHit.y = sr.mesh.position.y;
          _ringHit.z = sr.z;
          return _ringHit;
        }
      }
      return null;
    },
  };
}

export const voyageWorld = createOpenWorldSandbox();
