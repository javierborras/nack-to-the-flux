import * as THREE from 'three';
import { LORE_CONFIG } from '../../config/lore.config';
import { PARAMS } from '../../core/params';
import { bakeVertexColor, optimizeStaticSubtree } from '../mergeStatic';
import { createSignTexture, loadForgedTexture, TEX } from '../textures';
import { create2015HoverVehicle, createFlyingFleet2015, type VehicleId } from './flyingFleet2015';
import { type EraLandscape } from './western1885';

interface HoverParkedSlot {
  root: THREE.Group;
  baseY: number;
  phase: number;
}

interface Building2015Spec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  facing: 1 | -1 | 0; // +1 faces +X, -1 faces -X, 0 faces +Z
  wallColor: number;
  trimColor?: number;
  stories?: 1 | 2 | 3;
  brick?: boolean;
  neonBandColor?: number;
  neonBandColor2?: number;
  mainSign?: {
    text: string;
    sub?: string;
    bg: string;
    color: string;
    border?: string;
    w?: number;
    h?: number;
    y?: number;
    rooftop?: boolean;
    emissive?: number;
  };
  bladeSign?: {
    text: string;
    sub?: string;
    bg: string;
    color: string;
    border?: string;
    w?: number;
    h?: number;
    y?: number;
    zOff?: number;
    emissive?: number;
  };
  escalator?: boolean;
  hoverDiscEmblem?: boolean;
}

/**
 * Hill Valley 2015 (Oct 21, 2015 · 16:29 Post-Rain) 3D Landscape:
 * - Wet reflective Main Street & Town Square asphalt with "NO LANDING" markings & cyan guide studs
 * - Courthouse Square landscaped rock pond, arched footbridge & 2015 illuminated civic welcome sign
 * - Renovated Courthouse Mall (10:04 clock tower + glass atrium + exterior diagonal glass escalators)
 * - Authentic 2015 storefronts: Cafe 80's, Blast From The Past, Goldie Wilson III Hover Conversions,
 *   Statler Pontiac 2015 showroom, Texaco automated hover-service with articulated robotic arms,
 *   and purple Art-Deco HOLOMAX Theater ("JAWS 19")
 * - Animated HOLOMAX JAWS 19 hologram sequence (controlled by PARAMS.holomaxMode)
 * - 22-vehicle 3D aerial skyway fleet spanning all 9 models of `hill_valley_2015_fleet_pack`
 * - Zero additional THREE.*Light instances (ADR-0004) & zero hot-loop allocations
 */
export function createHillValley2015Landscape(): EraLandscape {
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();
  const W2015 = LORE_CONFIG.world2015;

  // Load Asset-Forge textures via relative URLs (portable across itch.io / subpaths)
  const jawsSharkTex = loadForgedTexture('./assets/hill-valley-2015/jaws19-shark.png');
  const jawsFlashTex = loadForgedTexture('./assets/hill-valley-2015/jaws19-shark-flash.png');
  const holomaxVortexTex = loadForgedTexture('./assets/hill-valley-2015/holomax-vortex.png');
  const skywayBeaconTex = loadForgedTexture('./assets/hill-valley-2015/skyway-beacon.png');
  const horizon2015Tex = loadForgedTexture('./assets/hill-valley-2015/horizon-2015.png');

  // =========================================================================
  // SHARED PBR & EMISSIVE MATERIALS
  // =========================================================================

  const valleyFloorMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d44,
    roughness: 0.92,
    metalness: 0.02,
  });

  const wetAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0x626b78,
    map: TEX.asphalt,
    roughnessMap: TEX.puddles,
    roughness: 0.34,
    metalness: 0.14,
    envMapIntensity: 1.65,
  });

  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4b0,
    map: TEX.sidewalkConcrete,
    roughness: 0.56,
    metalness: 0.08,
    envMapIntensity: 1.25,
  });

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x7b8592,
    roughness: 0.62,
    metalness: 0.1,
  });

  const lawnMat = new THREE.MeshStandardMaterial({
    color: 0xcee0c6,
    map: TEX.grassLawn,
    roughness: 0.88,
    metalness: 0,
  });

  const pondWaterMat = new THREE.MeshStandardMaterial({
    color: 0x265466,
    roughness: 0.06,
    metalness: 0.42,
    envMapIntensity: 1.95,
  });

  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x77736b,
    roughness: 0.9,
    metalness: 0.04,
  });

  const hedgeMat = new THREE.MeshStandardMaterial({
    color: 0x2f5a30,
    roughness: 0.9,
    metalness: 0,
  });

  const bridgeWoodMat = new THREE.MeshStandardMaterial({
    color: 0x7c5b40,
    map: TEX.woodPlanks,
    roughness: 0.82,
    metalness: 0.04,
  });

  const limestoneMat = new THREE.MeshStandardMaterial({
    color: 0xd0ccc2,
    roughness: 0.78,
    metalness: 0.04,
  });

  const concreteMallMat = new THREE.MeshStandardMaterial({
    color: 0x98a1ac,
    roughness: 0.72,
    metalness: 0.12,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x8d97a4,
    roughness: 0.34,
    metalness: 0.8,
    envMapIntensity: 1.2,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e2530,
    roughness: 0.52,
    metalness: 0.45,
  });

  const glass2015Mat = new THREE.MeshStandardMaterial({
    color: 0x3b5d78,
    roughness: 0.16,
    metalness: 0.62,
    envMapIntensity: 1.45,
  });

  const shopInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x182230,
    emissive: 0x164e63,
    emissiveIntensity: 0.45,
    roughness: 0.75,
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x423a32,
    roughness: 0.48,
    metalness: 0.68,
  });

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd99b26,
    roughness: 0.28,
    metalness: 0.85,
  });

  const neonCyanMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    toneMapped: false,
  });
  neonCyanMat.color.multiplyScalar(1.65);

  const neonPinkMat = new THREE.MeshBasicMaterial({
    color: 0xf472b6,
    toneMapped: false,
  });
  neonPinkMat.color.multiplyScalar(1.55);

  const neonRedMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    toneMapped: false,
  });
  neonRedMat.color.multiplyScalar(1.5);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4f3a29, roughness: 0.92 });
  const foliageMats = [
    new THREE.MeshStandardMaterial({ color: 0x396331, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: 0x49753c, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ color: 0x2c5227, roughness: 0.88 }),
  ];

  const wallPlainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.08,
  });
  const wallBrickMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: TEX.brickWall,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.08,
  });
  const trimSharedMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.5,
    metalness: 0.35,
  });
  const neonBandSharedMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffffff).multiplyScalar(1.45),
    vertexColors: true,
    toneMapped: false,
  });
  const hillMoundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.95,
    metalness: 0,
  });

  // =========================================================================
  // 1. WET POST-RAIN 2015 MAIN STREET, "NO LANDING" & NEON REFLECTIONS
  // =========================================================================

  const valleyFloor = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), valleyFloorMat);
  valleyFloor.rotation.x = -Math.PI / 2;
  valleyFloor.position.set(0, -0.06, -320);
  valleyFloor.receiveShadow = true;
  group.add(valleyFloor);

  const addRoadPlane = (x: number, z: number, w: number, d: number, y = 0.0): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), wetAsphaltMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    group.add(m);
  };

  // Main Street + Town Square perimeter avenues (mirrors 1985 coordinates)
  addRoadPlane(0, -13.5, 24, 117, 0.0);
  addRoadPlane(0, -68, 108, 16, 0.004);
  addRoadPlane(-31, -99, 16, 66, 0.002);
  addRoadPlane(31, -99, 16, 66, 0.002);
  addRoadPlane(0, -134, 108, 14, 0.002);

  // "NO LANDING" + red prohibition road markings (foreground + Town Square entry)
  const noLandingMat = new THREE.MeshStandardMaterial({
    map: TEX.noLanding2015,
    transparent: true,
    alphaTest: 0.08,
    roughness: 0.42,
    metalness: 0.06,
    depthWrite: false,
  });
  [3.8, -53.5].forEach((mz) => {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 11.5), noLandingMat);
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(0, 0.015, mz);
    group.add(decal);
  });

  // Instanced glowing cyan lane guide studs along Main Street
  {
    const studGeo = new THREE.BoxGeometry(0.18, 0.03, 0.55);
    const studs = new THREE.InstancedMesh(studGeo, neonCyanMat, 48);
    let idx = 0;
    for (let z = 30; z >= -52 && idx < 48; z -= 6.5) {
      for (const sx of [-6.4, 6.4]) {
        if (idx >= 48) break;
        dummy.position.set(sx, 0.018, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        studs.setMatrixAt(idx++, dummy.matrix);
      }
    }
    studs.count = idx;
    group.add(studs);
  }

  // Concrete sidewalks
  const addSidewalk = (x: number, z: number, w: number, d: number): void => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), sidewalkMat);
    sw.position.set(x, 0.12, z);
    sw.receiveShadow = true;
    group.add(sw);
  };
  addSidewalk(-16.2, -9, 8.4, 102);
  addSidewalk(16.2, -9, 8.4, 102);
  addSidewalk(-44, -99, 10, 72);
  addSidewalk(44, -99, 10, 72);
  addSidewalk(0, -145, 110, 12);

  // Additive neon wet reflections along Main Street edges
  [
    { x: -10.8, z: -10, col: 0xf472b6 },
    { x: -10.8, z: -26, col: 0x22d3ee },
    { x: 10.8, z: -30, col: 0xef4444 },
    { x: 10.8, z: -52, col: 0x38bdf8 },
  ].forEach((nr) => {
    const rMat = new THREE.MeshBasicMaterial({
      map: TEX.reflect,
      color: nr.col,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 16), rMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(nr.x, 0.02, nr.z);
    group.add(strip);
  });

  // =========================================================================
  // 2. COURTHOUSE SQUARE POND, ROCKERY, ARCHED BRIDGE & 2015 WELCOME SIGN
  // =========================================================================

  const parkGroup = new THREE.Group();
  group.add(parkGroup);

  const parkCurb = new THREE.Mesh(new THREE.BoxGeometry(46.6, 0.24, 38.6), curbMat);
  parkCurb.position.set(0, 0.12, -94);
  parkCurb.receiveShadow = true;
  parkGroup.add(parkCurb);

  const parkLawn = new THREE.Mesh(new THREE.PlaneGeometry(45.2, 37.2), lawnMat);
  parkLawn.rotation.x = -Math.PI / 2;
  parkLawn.position.set(0, 0.25, -94);
  parkLawn.receiveShadow = true;
  parkGroup.add(parkLawn);

  // Landscaped reflective pond in front of Courthouse Mall
  const pond = new THREE.Mesh(new THREE.CircleGeometry(10.5, 32), pondWaterMat);
  pond.rotation.x = -Math.PI / 2;
  pond.scale.set(1.25, 0.82, 1);
  pond.position.set(0, 0.265, -92);
  parkGroup.add(pond);

  // Naturalistic rockery boulders & ornamental shrubs framing the pond perimeter
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    // Leave walkway bridge entry clear along central X axis near x=0
    if (Math.abs(Math.sin(a)) > 0.85 && Math.abs(Math.cos(a)) < 0.35) continue;
    const rx = Math.cos(a) * 13.0;
    const rz = -92 + Math.sin(a) * 8.6;
    const sz = 0.7 + (i % 3) * 0.38;
    const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(sz, 0), rockMat);
    boulder.scale.set(1.3, 0.65, 1.1);
    boulder.rotation.set(i * 0.4, i * 0.9, 0);
    boulder.position.set(rx, 0.48, rz);
    parkGroup.add(boulder);

    if (i % 3 === 0) {
      const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 1), hedgeMat);
      shrub.scale.set(1.2, 0.78, 1.0);
      shrub.position.set(rx * 1.12, 0.5, rz - 0.4);
      parkGroup.add(shrub);
    }
  }

  // Low trimmed hedges framing Courthouse Mall steps
  [-1, 1].forEach((side) => {
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.72, 1.1), hedgeMat);
    hedge.position.set(side * 12.2, 0.6, -110.5);
    parkGroup.add(hedge);
  });

  // Arched wooden & steel pedestrian footbridge crossing the pond toward Courthouse steps
  {
    const bridge = new THREE.Group();
    bridge.position.set(0, 0.25, -92);
    const steps = 9;
    for (let i = 0; i < steps; i++) {
      const u = i / (steps - 1) - 0.5;
      const bz = u * 16.5;
      const by = 0.28 + Math.cos(u * Math.PI) * 1.15;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 2.0), bridgeWoodMat);
      plank.position.set(0, by, bz);
      plank.rotation.x = Math.sin(u * Math.PI) * 0.2;
      bridge.add(plank);

      if (i % 2 === 0) {
        [-1.82, 1.82].forEach((px) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.12), steelMat);
          post.position.set(px, by + 0.48, bz);
          bridge.add(post);
        });
      }
    }
    [-1.82, 1.82].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 16.8), bridgeWoodMat);
      rail.position.set(rx, 1.48, 0);
      bridge.add(rail);
    });
    parkGroup.add(bridge);
  }

  // 2015 Illuminated "WELCOME TO HILL VALLEY 2015" Monument Sign
  {
    const signGroup = new THREE.Group();
    signGroup.position.set(14.8, 0.25, -77.6);
    signGroup.rotation.y = -0.22;
    [-3.1, 3.1].forEach((px) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.4, 8), steelMat);
      post.position.set(px, 2.2, 0);
      signGroup.add(post);
    });
    const signMat = new THREE.MeshStandardMaterial({
      map: TEX.welcomeSign2015,
      emissive: 0x38bdf8,
      emissiveMap: TEX.welcomeSign2015,
      emissiveIntensity: 0.45,
      roughness: 0.35,
    });
    const board = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.4, 0.22), darkTrimMat);
    board.position.set(0, 2.75, 0);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3.2), signMat);
    face.position.set(0, 2.75, 0.13);
    signGroup.add(board, face);
    parkGroup.add(signGroup);
  }

  // Park border trees (center sightline to Courthouse Clock remains open)
  const addParkTree = (x: number, z: number, scale: number, matIdx: number): void => {
    const tree = new THREE.Group();
    tree.position.set(x, 0.25, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * scale, 0.38 * scale, 3.8 * scale, 8), trunkMat);
    trunk.position.y = 1.9 * scale;
    tree.add(trunk);
    const fMat = foliageMats[matIdx % foliageMats.length];
    [
      { ox: 0, oy: 4.5, oz: 0, r: 2.2 },
      { ox: -1.0, oy: 3.9, oz: 0.6, r: 1.6 },
      { ox: 1.0, oy: 4.0, oz: -0.5, r: 1.7 },
    ].forEach((c) => {
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(c.r * scale, 1), fMat);
      crown.position.set(c.ox * scale, c.oy * scale, c.oz * scale);
      tree.add(crown);
    });
    parkGroup.add(tree);
  };
  [
    { x: -18.2, z: -81, s: 1.08, m: 0 },
    { x: -19.2, z: -96, s: 1.24, m: 1 },
    { x: -17.8, z: -108, s: 1.0, m: 2 },
    { x: 18.2, z: -83, s: 1.06, m: 1 },
    { x: 19.2, z: -98, s: 1.2, m: 0 },
    { x: 17.6, z: -109, s: 1.1, m: 2 },
  ].forEach((t) => addParkTree(t.x, t.z, t.s, t.m));

  // =========================================================================
  // 3. RENOVATED 2015 "COURTHOUSE MALL" & 10:04 CLOCK TOWER (z = -124)
  // =========================================================================

  const courthouse = new THREE.Group();
  courthouse.position.set(0, 0, -124);
  group.add(courthouse);

  const chBrickMat = new THREE.MeshStandardMaterial({
    color: 0xbdaea2,
    map: TEX.brickWall,
    roughness: 0.82,
    metalness: 0.04,
  });

  // Historic front staircase + central portico + 4 classical columns + 10:04 Clock
  for (let s = 0; s < 6; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(16.0 - s * 0.35, 0.32, 4.8 - s * 0.6),
      limestoneMat
    );
    step.position.set(0, 0.16 + s * 0.32, 11.2 - s * 0.3);
    step.receiveShadow = true;
    courthouse.add(step);
  }

  const chCore = new THREE.Mesh(new THREE.BoxGeometry(16.0, 14.0, 12.0), chBrickMat);
  chCore.position.set(0, 8.6, 1.4);
  chCore.castShadow = true;
  chCore.receiveShadow = true;
  courthouse.add(chCore);

  const chGlassEntry = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.2, 0.4), glass2015Mat);
  chGlassEntry.position.set(0, 4.5, 7.45);
  courthouse.add(chGlassEntry);

  [-5.8, -2.1, 2.1, 5.8].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.66, 11.8, 14), limestoneMat);
    col.position.set(cx, 8.2, 8.8);
    col.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 1.56), limestoneMat);
    cap.position.set(cx, 14.1, 8.8);
    courthouse.add(col, cap);
  });

  const chEntablature = new THREE.Mesh(new THREE.BoxGeometry(17.4, 1.5, 4.0), limestoneMat);
  chEntablature.position.set(0, 14.9, 7.5);
  courthouse.add(chEntablature);

  const pedShape = new THREE.Shape();
  pedShape.moveTo(-9.2, 0);
  pedShape.lineTo(9.2, 0);
  pedShape.lineTo(0, 5.0);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: 2.6, bevelEnabled: false });
  pedGeo.translate(0, 0, -1.3);
  const chPediment = new THREE.Mesh(pedGeo, limestoneMat);
  chPediment.position.set(0, 15.6, 7.8);
  courthouse.add(chPediment);

  // 10:04 Clock Dial inside pediment
  const clockBezel = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.55, 24), bronzeMat);
  clockBezel.rotation.x = Math.PI / 2;
  clockBezel.position.set(0, 17.6, 9.05);
  const clockFace = new THREE.Mesh(
    new THREE.CircleGeometry(1.42, 24),
    new THREE.MeshStandardMaterial({ map: TEX.clock1985, roughness: 0.55, metalness: 0.08 })
  );
  clockFace.position.set(0, 17.6, 9.35);
  courthouse.add(clockBezel, clockFace);

  // Modern glass-and-steel mall atrium crown behind historic facade
  const mallCrown = new THREE.Mesh(new THREE.BoxGeometry(18.5, 5.8, 10.5), glass2015Mat);
  mallCrown.position.set(0, 18.2, -1.5);
  const mallCrownFrame = new THREE.Mesh(new THREE.BoxGeometry(19.0, 0.45, 11.0), steelMat);
  mallCrownFrame.position.set(0, 21.2, -1.5);
  courthouse.add(mallCrown, mallCrownFrame);

  // Modern 2015 Courthouse Mall concrete & glass wings + exterior diagonal escalators
  const addExteriorEscalator = (parent: THREE.Group, x: number, y: number, z: number, rotY: number): void => {
    const esc = new THREE.Group();
    esc.position.set(x, y, z);
    esc.rotation.y = rotY;
    const truss = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 13.5), steelMat);
    truss.position.set(0, 3.6, 0);
    truss.rotation.x = -0.54;
    const steps = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.14, 13.4), darkTrimMat);
    steps.position.set(0, 3.85, 0);
    steps.rotation.x = -0.54;
    const glowEdge = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.06, 13.2), neonCyanMat);
    glowEdge.position.set(0, 3.65, 0);
    glowEdge.rotation.x = -0.54;
    [-0.98, 0.98].forEach((bx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 13.5), glass2015Mat);
      rail.position.set(bx, 4.45, 0);
      rail.rotation.x = -0.54;
      esc.add(rail);
    });
    esc.add(truss, steps, glowEdge);
    parent.add(esc);
  };

  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(15.0, 12.8, 11.5), concreteMallMat);
    wing.position.set(side * 15.6, 6.4, 0.4);
    wing.castShadow = true;
    wing.receiveShadow = true;
    courthouse.add(wing);

    const glassCurtain = new THREE.Mesh(new THREE.BoxGeometry(13.6, 9.6, 0.35), glass2015Mat);
    glassCurtain.position.set(side * 15.6, 6.6, 6.2);
    courthouse.add(glassCurtain);

    // Vertical structural concrete mullions
    for (let m = -2; m <= 2; m++) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.55, 12.8, 0.65), concreteMallMat);
      mullion.position.set(side * 15.6 + m * 3.1, 6.4, 6.3);
      courthouse.add(mullion);
    }

    const roofBand = new THREE.Mesh(new THREE.BoxGeometry(15.4, 0.25, 12.0), neonCyanMat);
    roofBand.position.set(side * 15.6, 12.9, 0.4);
    courthouse.add(roofBand);

    // Exterior diagonal glass escalator climbing from ground plaza to 2nd level
    addExteriorEscalator(courthouse, side * 14.5, 0, 11.6, side * 0.14);
  });

  // "COURTHOUSE MALL" sign over left mall concourse
  {
    const mallTex = createSignTexture({
      width: 512,
      height: 128,
      bg: '#1e293b',
      border: { color: '#38bdf8', width: 6 },
      lines: [
        { text: W2015.courthouseMall, color: '#f8fafc', font: '900 44px "Arial Black", sans-serif', y: 48 },
        { text: W2015.courthouseSub, color: '#67e8f9', font: '700 22px "JetBrains Mono", monospace', y: 94 },
      ],
    });
    const mallSign = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 2.6),
      new THREE.MeshStandardMaterial({
        map: mallTex,
        emissive: 0xffffff,
        emissiveMap: mallTex,
        emissiveIntensity: 0.38,
        roughness: 0.45,
      })
    );
    mallSign.position.set(-15.6, 11.5, 6.75);
    courthouse.add(mallSign);
  }

  // =========================================================================
  // 4. 2015 MAIN STREET & TOWN SQUARE COMMERCIAL FACADES
  // =========================================================================

  function add2015Building(spec: Building2015Spec): void {
    const b = new THREE.Group();
    b.position.set(spec.x, 0, spec.z);
    if (spec.facing === -1) b.rotation.y = Math.PI;
    else if (spec.facing === 0) b.rotation.y = -Math.PI * 0.5;

    const wallMat = spec.brick ? wallBrickMat : wallPlainMat;
    const trimMat = trimSharedMat;
    const trimHex = spec.trimColor ?? 0xb8c2ce;

    const body = new THREE.Mesh(
      bakeVertexColor(new THREE.BoxGeometry(spec.d, spec.h, spec.w), spec.wallColor),
      wallMat
    );
    body.position.set(0, spec.h * 0.5, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    b.add(body);

    const cornice = new THREE.Mesh(
      bakeVertexColor(new THREE.BoxGeometry(spec.d + 0.45, 0.48, spec.w + 0.45), trimHex),
      trimMat
    );
    cornice.position.set(0.15, spec.h + 0.15, 0);
    b.add(cornice);

    // Neon architectural fascia strips
    if (spec.neonBandColor !== undefined) {
      const strip = new THREE.Mesh(
        bakeVertexColor(new THREE.BoxGeometry(0.16, 0.14, spec.w + 0.3), spec.neonBandColor),
        neonBandSharedMat
      );
      strip.position.set(spec.d * 0.5 + 0.24, 3.65, 0);
      b.add(strip);
    }
    if (spec.neonBandColor2 !== undefined) {
      const strip2 = new THREE.Mesh(
        bakeVertexColor(new THREE.BoxGeometry(0.16, 0.14, spec.w + 0.3), spec.neonBandColor2),
        neonBandSharedMat
      );
      strip2.position.set(spec.d * 0.5 + 0.24, 4.05, 0);
      b.add(strip2);
    }

    // Ground-floor illuminated shop windows
    const shopW = spec.w * 0.84;
    const backing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, shopW), shopInteriorMat);
    backing.position.set(spec.d * 0.5 + 0.05, 1.8, 0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.9, shopW - 0.3), glass2015Mat);
    glass.position.set(spec.d * 0.5 + 0.11, 1.8, 0);
    b.add(backing, glass);

    // Upper-story windows
    const stories = spec.stories ?? (spec.h > 7.2 ? 2 : 1);
    const winCount = Math.max(2, Math.floor(spec.w / 3.4));
    for (let st = 2; st <= stories; st++) {
      const wy = 4.9 + (st - 2) * 3.4;
      for (let wi = 0; wi < winCount; wi++) {
        const wz = -spec.w * 0.36 + (wi / Math.max(1, winCount - 1)) * (spec.w * 0.72);
        const wFrame = new THREE.Mesh(
          bakeVertexColor(new THREE.BoxGeometry(0.2, 1.9, 1.45), trimHex),
          trimMat
        );
        wFrame.position.set(spec.d * 0.5 + 0.08, wy, wz);
        const wGlass = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.55, 1.15), glass2015Mat);
        wGlass.position.set(spec.d * 0.5 + 0.1, wy, wz);
        b.add(wFrame, wGlass);
      }
    }

    // Main emissive sign
    if (spec.mainSign) {
      const ms = spec.mainSign;
      const sw = ms.w ?? spec.w * 0.82;
      const sh = ms.h ?? 1.55;
      const tex = createSignTexture({
        width: 512,
        height: 160,
        bg: ms.bg,
        border: ms.border ? { color: ms.border, width: 8 } : undefined,
        lines: ms.sub
          ? [
              { text: ms.text, color: ms.color, font: '900 50px "Arial Black", sans-serif', y: 58 },
              { text: ms.sub, color: ms.color, font: '700 26px "JetBrains Mono", monospace', y: 118 },
            ]
          : [{ text: ms.text, color: ms.color, font: '900 58px "Arial Black", sans-serif', y: 82 }],
      });
      const signMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: ms.emissive ?? 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.72,
        roughness: 0.4,
      });
      const sy = ms.y ?? (ms.rooftop ? spec.h + sh * 0.5 + 0.45 : Math.min(spec.h - 0.8, 5.0));
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.24, sh, sw), darkTrimMat);
      board.position.set(spec.d * 0.5 + 0.2, sy, 0);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(sw - 0.1, sh - 0.1), signMat);
      face.rotation.y = Math.PI / 2;
      face.position.set(spec.d * 0.5 + 0.34, sy, 0);
      b.add(board, face);
    }

    // Projecting neon blade sign
    if (spec.bladeSign) {
      const bs = spec.bladeSign;
      const bw = bs.w ?? 2.2;
      const bh = bs.h ?? 2.4;
      const tex = createSignTexture({
        width: 256,
        height: 256,
        bg: bs.bg,
        border: bs.border ? { color: bs.border, width: 10 } : undefined,
        lines: bs.sub
          ? [
              { text: bs.text, color: bs.color, font: '900 46px "Arial Black", sans-serif', y: 92 },
              { text: bs.sub, color: bs.color, font: '700 28px "JetBrains Mono", monospace', y: 162 },
            ]
          : [{ text: bs.text, color: bs.color, font: '900 54px "Arial Black", sans-serif', y: 128 }],
      });
      const bladeMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: bs.emissive ?? 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.8,
        roughness: 0.35,
      });
      const by = bs.y ?? 5.6;
      const bz = bs.zOff ?? 0;
      const bx = spec.d * 0.5 + bw * 0.5 + 0.45;
      const box = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.24), darkTrimMat);
      box.position.set(bx, by, bz);
      const faceF = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.08, bh - 0.08), bladeMat);
      faceF.position.set(bx, by, bz + 0.13);
      const faceB = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.08, bh - 0.08), bladeMat);
      faceB.rotation.y = Math.PI;
      faceB.position.set(bx, by, bz - 0.13);
      b.add(box, faceF, faceB);
    }

    if (spec.hoverDiscEmblem) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.24, 18), goldTrimMat);
      disc.rotation.z = Math.PI / 2;
      disc.position.set(spec.d * 0.5 + 0.45, spec.h + 1.3, 0);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.08, 8, 22), neonCyanMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(spec.d * 0.5 + 0.45, spec.h + 1.3, 0);
      b.add(disc, ring);
    }

    if (spec.escalator) {
      addExteriorEscalator(b, spec.d * 0.5 + 1.8, 0, 0, Math.PI * 0.5);
    }

    group.add(b);
  }

  // --- LEFT MAIN STREET STRIP (facing +X) ---
  // CAFE 80'S
  add2015Building({
    x: -25.6,
    z: -8,
    w: 14.5,
    h: 6.4,
    d: 10.5,
    facing: 1,
    wallColor: 0x3b6e75,
    trimColor: 0xd8dee9,
    neonBandColor: 0xf472b6,
    neonBandColor2: 0x22d3ee,
    mainSign: {
      text: W2015.cafe80s,
      sub: W2015.cafe80sSub,
      bg: '#152238',
      color: '#f9a8d4',
      border: '#22d3ee',
      w: 11.4,
      h: 1.75,
      y: 5.2,
      emissive: 0xf472b6,
    },
    bladeSign: {
      text: W2015.cafe80sBlade,
      bg: '#0f172a',
      color: '#22d3ee',
      border: '#f472b6',
      w: 1.8,
      h: 2.2,
      y: 6.0,
      zOff: -5.4,
      emissive: 0x22d3ee,
    },
  });

  // BLAST FROM THE PAST
  add2015Building({
    x: -25.8,
    z: -24,
    w: 13.5,
    h: 8.6,
    d: 10.5,
    facing: 1,
    stories: 2,
    brick: true,
    wallColor: 0x9b7964,
    neonBandColor: 0xf59e0b,
    mainSign: {
      text: W2015.blastPast,
      sub: W2015.blastPastSub,
      bg: '#2b192e',
      color: '#fde68a',
      border: '#f472b6',
      w: 10.8,
      h: 1.55,
      y: 4.9,
      emissive: 0xfde68a,
    },
    bladeSign: {
      text: W2015.blastBlade,
      bg: '#4c1d95',
      color: '#fef08a',
      border: '#f472b6',
      w: 1.8,
      h: 2.8,
      y: 6.2,
      zOff: 4.5,
      emissive: 0xf472b6,
    },
  });

  // GOLDIE WILSON III HOVER CONVERSIONS
  add2015Building({
    x: -25.8,
    z: -41,
    w: 14.0,
    h: 8.2,
    d: 10.5,
    facing: 1,
    stories: 2,
    wallColor: 0x2c3c54,
    trimColor: 0xd99b26,
    neonBandColor: 0x38bdf8,
    hoverDiscEmblem: true,
    mainSign: {
      text: W2015.goldieHover,
      sub: W2015.goldieHoverSub,
      bg: '#1e3a8a',
      color: '#fef08a',
      border: '#d99b26',
      w: 11.4,
      h: 1.65,
      y: 5.0,
      emissive: 0xfef08a,
    },
  });

  // COURTHOUSE MALL WEST CONCOURSE
  add2015Building({
    x: -26.2,
    z: -57,
    w: 13.0,
    h: 9.0,
    d: 11.0,
    facing: 1,
    stories: 2,
    wallColor: 0x8f99a6,
    trimColor: 0xcbd5e1,
    neonBandColor: 0x22d3ee,
    mainSign: {
      text: W2015.courthouseMall,
      bg: '#1e293b',
      color: '#f8fafc',
      border: '#38bdf8',
      w: 10.2,
      h: 1.45,
      y: 7.4,
      emissive: 0x38bdf8,
    },
  });

  // --- RIGHT MAIN STREET STRIP (facing -X) ---
  // STATLER PONTIAC 2015 SHOWROOM + elevated hovering display car
  add2015Building({
    x: 25.6,
    z: -10,
    w: 15.0,
    h: 6.2,
    d: 10.5,
    facing: -1,
    wallColor: 0x4b5d70,
    trimColor: 0xd8dee9,
    neonBandColor: 0x38bdf8,
    mainSign: {
      text: W2015.statlerHover,
      sub: W2015.statlerHoverSub,
      bg: '#0f172a',
      color: '#f8fafc',
      border: '#38bdf8',
      w: 11.8,
      h: 1.7,
      rooftop: true,
      emissive: 0x38bdf8,
    },
  });

  // Elevated hover display pad outside Statler Pontiac
  let showroomCar: THREE.Group;
  {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.1, 0.35, 18), darkTrimMat);
    pad.position.set(17.8, 0.4, -10);
    const padRing = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.07, 8, 24), neonCyanMat);
    padRing.rotation.x = Math.PI / 2;
    padRing.position.set(17.8, 0.58, -10);
    group.add(pad, padRing);
    const displayBuilt = create2015HoverVehicle('07_cupe_blanco_aerodinamico', { allowHoverGlow: false });
    displayBuilt.root.position.set(17.8, 1.35, -10);
    displayBuilt.root.rotation.y = -Math.PI * 0.35;
    group.add(displayBuilt.root);
    showroomCar = displayBuilt.root;
  }

  // TEXACO 2015 AUTOMATED HOVER-SERVICE (cantilevered canopy + articulated robotic arms)
  const robotArms: THREE.Group[] = [];
  {
    const texGroup = new THREE.Group();
    texGroup.position.set(25.6, 0, -30);
    texGroup.rotation.y = Math.PI; // faces -X toward Main Street

    const stationBody = new THREE.Mesh(new THREE.BoxGeometry(9.0, 6.2, 13.5), concreteMallMat);
    stationBody.position.set(0, 3.1, 0);
    stationBody.castShadow = true;
    texGroup.add(stationBody);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.55, 11.4), darkTrimMat);
    canopy.position.set(7.2, 4.6, 0);
    canopy.castShadow = true;
    const redRim = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.16, 11.6), neonRedMat);
    redRim.position.set(7.2, 4.88, 0);
    const cyanUnderRim = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.08, 10.8), neonCyanMat);
    cyanUnderRim.position.set(7.2, 4.28, 0);
    texGroup.add(canopy, redRim, cyanUnderRim);

    const texSignTex = createSignTexture({
      width: 512,
      height: 128,
      bg: '#0f172a',
      border: { color: '#ef4444', width: 8 },
      lines: [
        { text: W2015.texaco, color: '#f8fafc', font: '900 54px "Arial Black", sans-serif', y: 48 },
        { text: W2015.texacoSub, color: '#67e8f9', font: '700 22px "JetBrains Mono", monospace', y: 96 },
      ],
    });
    const texFace = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 1.45),
      new THREE.MeshStandardMaterial({
        map: texSignTex,
        emissive: 0xffffff,
        emissiveMap: texSignTex,
        emissiveIntensity: 0.42,
        roughness: 0.4,
      })
    );
    texFace.rotation.y = Math.PI / 2;
    texFace.position.set(10.65, 4.75, 0);
    texGroup.add(texFace);

    // 2 articulated overhead/curb robotic hover-fueling arms
    [-2.8, 2.8].forEach((az) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.4, 10), steelMat);
      col.position.set(9.2, 2.2, az);
      texGroup.add(col);

      const armPivot = new THREE.Group();
      armPivot.position.set(9.2, 2.55, az);
      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.2, 0.22), steelMat);
      upperArm.position.set(0.65, 0.25, 0);
      upperArm.rotation.z = 0.28;
      const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.28), neonCyanMat);
      nozzle.position.set(1.35, 0.42, 0);
      armPivot.add(upperArm, nozzle);
      texGroup.add(armPivot);
      robotArms.push(armPivot);
    });

    group.add(texGroup);
  }

  // =========================================================================
  // 5. HOLOMAX THEATER & ANIMATED "JAWS 19" HOLOGRAM SEQUENCE (x=+26.4, z=-53)
  // =========================================================================

  const holomaxGroup = new THREE.Group();
  holomaxGroup.position.set(26.4, 0, -53);
  holomaxGroup.rotation.y = Math.PI; // local +X points toward Main Street (-X world)
  group.add(holomaxGroup);

  const holoWallMat = new THREE.MeshStandardMaterial({ color: 0x6a5788, roughness: 0.72, metalness: 0.14 });
  const holoTrimMat = new THREE.MeshStandardMaterial({ color: 0x8f77b5, roughness: 0.56, metalness: 0.22 });

  const hBody = new THREE.Mesh(new THREE.BoxGeometry(11.5, 9.2, 14.0), holoWallMat);
  hBody.position.set(0, 4.6, 0);
  hBody.castShadow = true;
  hBody.receiveShadow = true;
  holomaxGroup.add(hBody);

  // Iconic radiating two-tone purple geometric Art-Deco chevron fins
  [
    { z: -4.2, h: 12.6, rot: -0.22, mat: holoWallMat },
    { z: -2.0, h: 14.8, rot: -0.1, mat: holoTrimMat },
    { z: 0.0, h: 16.4, rot: 0.0, mat: holoWallMat },
    { z: 2.0, h: 14.8, rot: 0.1, mat: holoTrimMat },
    { z: 4.2, h: 12.6, rot: 0.22, mat: holoWallMat },
  ].forEach((fin) => {
    const finMesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, fin.h, 2.2), fin.mat);
    finMesh.position.set(5.4, fin.h * 0.5 + 1.2, fin.z);
    finMesh.rotation.x = fin.rot;
    holomaxGroup.add(finMesh);
  });

  // HOLOMAX upper channel sign + crisp JAWS 19 marquee box
  {
    const holoSignTex = createSignTexture({
      width: 512,
      height: 112,
      bg: '#241438',
      border: { color: '#f472b6', width: 6 },
      lines: [{ text: W2015.holomax, color: '#f5d0fe', font: '900 66px "Arial Black", sans-serif', y: 58 }],
    });
    const holoSign = new THREE.Mesh(
      new THREE.PlaneGeometry(9.2, 1.85),
      new THREE.MeshStandardMaterial({
        map: holoSignTex,
        emissive: 0xf472b6,
        emissiveMap: holoSignTex,
        emissiveIntensity: 0.55,
        roughness: 0.4,
      })
    );
    holoSign.rotation.y = Math.PI / 2;
    holoSign.position.set(6.2, 6.9, 0);
    holomaxGroup.add(holoSign);

    const jawsMarqueeTex = createSignTexture({
      width: 512,
      height: 160,
      bg: '#eceae4',
      border: { color: '#4c1d95', width: 8 },
      lines: [
        { text: W2015.jawsTitle, color: '#b91c1c', font: '900 72px "Arial Black", sans-serif', y: 64 },
        { text: W2015.jawsSub, color: '#111827', font: '800 20px "Arial Black", sans-serif', y: 126 },
      ],
    });
    const marqueeBox = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 10.6), darkTrimMat);
    marqueeBox.position.set(6.5, 4.5, 0);
    const marqueeFace = new THREE.Mesh(
      new THREE.PlaneGeometry(10.2, 2.1),
      new THREE.MeshStandardMaterial({
        map: jawsMarqueeTex,
        emissive: 0xffffff,
        emissiveMap: jawsMarqueeTex,
        emissiveIntensity: 0.45,
        roughness: 0.4,
      })
    );
    marqueeFace.rotation.y = Math.PI / 2;
    marqueeFace.position.set(7.85, 4.5, 0);
    holomaxGroup.add(marqueeBox, marqueeFace);
  }

  // Hologram Assembly anchored at Holomax facade, angled 3/4 toward Main Street & chase camera
  const portalGroup = new THREE.Group();
  portalGroup.position.set(7.4, 9.8, -1.5);
  portalGroup.rotation.y = Math.PI * 0.24;
  holomaxGroup.add(portalGroup);

  const portalSpriteMat = new THREE.MeshBasicMaterial({
    map: holomaxVortexTex,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const portalDisc = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 7.6), portalSpriteMat);
  portalDisc.rotation.y = Math.PI / 2;
  const portalRingOuter = new THREE.Mesh(
    new THREE.TorusGeometry(3.2, 0.12, 8, 32),
    neonCyanMat
  );
  portalRingOuter.rotation.y = Math.PI / 2;
  portalGroup.add(portalDisc, portalRingOuter);

  // Subtle rooftop emblem (shown in 'subtle' mode)
  const subtleEmblemMat = new THREE.MeshBasicMaterial({
    map: jawsSharkTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const subtleEmblem = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.8), subtleEmblemMat);
  subtleEmblem.rotation.y = Math.PI * 0.74;
  subtleEmblem.position.set(7.0, 14.5, 0);
  holomaxGroup.add(subtleEmblem);

  // Full animated JAWS 19 Holographic Shark (3D scanline body + forged cutout sprite + glitch flash)
  const sharkRig = new THREE.Group();
  sharkRig.position.set(7.6, 9.2, -1.5);
  holomaxGroup.add(sharkRig);

  const sharkHoloMat = new THREE.MeshBasicMaterial({
    map: TEX.holoScanlines,
    color: 0x0284c7,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    toneMapped: false,
  });

  // 3D holographic torso + dorsal/pectoral/tail fins + articulated lower jaw
  const sharkBody = new THREE.Mesh(new THREE.ConeGeometry(1.35, 6.2, 12), sharkHoloMat);
  sharkBody.rotation.z = -Math.PI / 2;
  const sharkDorsal = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.95, 4), sharkHoloMat);
  sharkDorsal.position.set(-0.4, 1.35, 0);
  sharkDorsal.rotation.z = 0.28;
  const sharkTail = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.2, 4), sharkHoloMat);
  sharkTail.position.set(-3.4, 0.2, 0);
  sharkTail.rotation.z = -Math.PI / 2;
  [-1, 1].forEach((s) => {
    const pec = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 2.1), sharkHoloMat);
    pec.position.set(0.5, -0.45, s * 1.45);
    pec.rotation.y = s * 0.42;
    sharkRig.add(pec);
  });

  const jawPivot = new THREE.Group();
  jawPivot.position.set(1.6, -0.35, 0);
  const lowerJaw = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.32, 1.1), sharkHoloMat);
  lowerJaw.position.set(0.75, -0.15, 0);
  jawPivot.add(lowerJaw);
  sharkRig.add(sharkBody, sharkDorsal, sharkTail, jawPivot);

  // High-detail forged shark sprite + prebuilt flash sprite (avoids shader/texture swap stutter)
  const sharkSpriteMat = new THREE.MeshBasicMaterial({
    map: jawsSharkTex,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const sharkSprite = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 9.2), sharkSpriteMat);
  sharkSprite.rotation.y = Math.PI * 0.78;
  sharkSprite.position.set(1.4, 0.4, -0.6);

  const sharkFlashMat = new THREE.MeshBasicMaterial({
    map: jawsFlashTex,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const sharkFlashSprite = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 9.2), sharkFlashMat);
  sharkFlashSprite.rotation.y = Math.PI * 0.78;
  sharkFlashSprite.position.set(1.4, 0.4, -0.6);
  sharkFlashSprite.visible = false;
  sharkRig.add(sharkSprite, sharkFlashSprite);

  // Pre-allocated 32 digital glitch voxels for paso3 dispersion
  const VOXEL_COUNT = 32;
  const voxelMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const dispersionCubes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), voxelMat, VOXEL_COUNT);
  const voxelSeeds: Array<{ ox: number; oy: number; oz: number; vx: number; vy: number; vz: number }> = [];
  for (let i = 0; i < VOXEL_COUNT; i++) {
    const a = (i / VOXEL_COUNT) * Math.PI * 2;
    voxelSeeds.push({
      ox: 11.2 + Math.cos(a * 2.1) * 2.2,
      oy: 6.4 + Math.sin(a * 1.7) * 1.8,
      oz: Math.sin(a * 3.0) * 2.0,
      vx: Math.cos(a) * 3.8 + 1.5,
      vy: 1.5 + (i % 5) * 0.7,
      vz: Math.sin(a) * 3.4,
    });
  }
  holomaxGroup.add(dispersionCubes);

  // --- TOWN SQUARE PERIMETER FLANKS (x = ±54) ---
  add2015Building({
    x: -54,
    z: -80,
    w: 16,
    h: 10.4,
    d: 10,
    facing: 1,
    stories: 3,
    wallColor: 0x7b8898,
    neonBandColor: 0x22d3ee,
    mainSign: { text: W2015.courthouseMall, bg: '#0f172a', color: '#67e8f9', w: 11, h: 1.4, y: 5.2, emissive: 0x22d3ee },
  });
  add2015Building({
    x: -54,
    z: -102,
    w: 16,
    h: 11.6,
    d: 11,
    facing: 1,
    stories: 3,
    wallColor: 0xb7bec8,
    trimColor: 0x38bdf8,
    neonBandColor: 0x38bdf8,
    mainSign: { text: W2015.bank2015, bg: '#1e293b', color: '#e0f2fe', border: '#38bdf8', w: 12, h: 1.5, y: 5.0, emissive: 0x38bdf8 },
  });
  add2015Building({
    x: 54,
    z: -84,
    w: 16,
    h: 9.8,
    d: 10,
    facing: -1,
    stories: 2,
    wallColor: 0x7c8696,
    neonBandColor: 0xf472b6,
    mainSign: { text: W2015.fusionCorp, bg: '#1e1b4b', color: '#f9a8d4', border: '#f472b6', w: 11.4, h: 1.4, y: 5.0, emissive: 0xf472b6 },
  });
  add2015Building({
    x: 54,
    z: -106,
    w: 16,
    h: 10.6,
    d: 10.5,
    facing: -1,
    stories: 3,
    wallColor: 0x909aa8,
    neonBandColor: 0x22d3ee,
    escalator: true,
    mainSign: { text: W2015.courthouseMall, bg: '#0f172a', color: '#f8fafc', border: '#22d3ee', w: 11.0, h: 1.4, y: 8.2, emissive: 0x22d3ee },
  });

  // =========================================================================
  // 6. SKYWAY BEACONS, HOVER-PARKED CARS, DISTANT HORIZON & FLYING FLEET
  // =========================================================================

  // Skyway Pylon Beacons using forged `skyway-beacon.png`
  const beaconMat = new THREE.MeshBasicMaterial({
    map: skywayBeaconTex,
    transparent: true,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  [
    { x: -14.2, z: -2 },
    { x: 14.2, z: -2 },
    { x: -14.2, z: -46 },
    { x: 14.2, z: -46 },
  ].forEach((bp) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 7.2, 8), steelMat);
    pole.position.set(bp.x, 3.6, bp.z);
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), beaconMat);
    badge.position.set(bp.x, 7.6, bp.z);
    group.add(pole, badge);
  });

  // Hover-parked 2015 vehicles along curb bays (|x| = 9.9, clear of Act I liftoff & center)
  const parkedSlots: HoverParkedSlot[] = [];
  const parkedSpecs: Array<{ id: VehicleId; x: number; z: number; ry: number; phase: number }> = [
    { id: '03_sedan_monolitico_plateado', x: -9.9, z: -4.0, ry: Math.PI, phase: 0.2 },
    { id: '05_clasico_hover_rosa_dorado', x: -9.9, z: -22.0, ry: Math.PI, phase: 1.4 },
    { id: '04_microcoche_capsula_naranja', x: -9.9, z: -38.0, ry: Math.PI, phase: 2.6 },
    { id: '01_deportivo_cupe_rojo_negro', x: 9.9, z: -12.0, ry: 0, phase: 0.8 },
    { id: '02_furgoneta_aerea_petroleo', x: 9.9, z: -31.0, ry: 0, phase: 2.1 },
    { id: '09_scooter_futurista_blanco', x: 9.9, z: -44.0, ry: 0, phase: 3.3 },
  ];
  for (const ps of parkedSpecs) {
    const built = create2015HoverVehicle(ps.id, { allowHoverGlow: true });
    built.root.scale.setScalar(0.92);
    built.root.position.set(ps.x, 0.56, ps.z);
    built.root.rotation.y = ps.ry;
    group.add(built.root);
    parkedSlots.push({ root: built.root, baseY: 0.56, phase: ps.phase });
  }

  // Distant foothills + forged 2015 overcast horizon layer (`horizon-2015.png`)
  [
    { x: -135, z: -245, rx: 95, ry: 38, col: 0x4a5e56 },
    { x: 135, z: -250, rx: 95, ry: 42, col: 0x445750 },
    { x: 0, z: -280, rx: 145, ry: 48, col: 0x556b64 },
  ].forEach((hill) => {
    const mound = new THREE.Mesh(
      bakeVertexColor(new THREE.SphereGeometry(1, 16, 12), hill.col),
      hillMoundMat
    );
    mound.scale.set(hill.rx, hill.ry, 55);
    mound.position.set(hill.x, -4, hill.z);
    group.add(mound);
  });

  const horizonMat = new THREE.MeshBasicMaterial({
    map: horizon2015Tex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    fog: true,
  });
  const horizonLayer = new THREE.Mesh(new THREE.PlaneGeometry(760, 190), horizonMat);
  horizonLayer.position.set(0, 82, -320);
  group.add(horizonLayer);

  // =========================================================================
  // 8. SKYWAY BEACONS, OVERHEAD ROUTE SIGN, LED CURBS, SKYBRIDGE & METERS (BTTF II ref)
  // =========================================================================

  {
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.34 });
    const greenLedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x34d399).multiplyScalar(2.4), toneMapped: false });
    const yellowLedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfbbf24).multiplyScalar(2.3), toneMapped: false });
    const redLedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3b55).multiplyScalar(2.2), toneMapped: false });
    const cyanLedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x38bdf8).multiplyScalar(2.1), toneMapped: false });
    const whiteLedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xe2e8f0).multiplyScalar(1.9), toneMapped: false });

    // Floating Skyway Guide Beacons (x = ±14.8, y = 14.2, z = -16..-106)
    const beaconZs = [-16, -34, -52, -70, -88, -106];
    const bCount = beaconZs.length * 2;
    const bPylons = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 2.2, 0.32), darkMetalMat, bCount);
    const bTopLeds = new THREE.InstancedMesh(new THREE.BoxGeometry(1.15, 0.16, 0.24), greenLedMat, bCount);
    const bBotLamps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.2, 0.36, 12), yellowLedMat, bCount);
    let bi = 0;
    for (let zi = 0; zi < beaconZs.length; zi++) {
      const bz = beaconZs[zi];
      for (let s = -1; s <= 1; s += 2) {
        const bx = s * 14.8;
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.position.set(bx, 14.2, bz);
        dummy.updateMatrix();
        bPylons.setMatrixAt(bi, dummy.matrix);

        dummy.position.set(bx, 15.25, bz);
        dummy.updateMatrix();
        bTopLeds.setMatrixAt(bi, dummy.matrix);

        dummy.position.set(bx, 13.0, bz);
        dummy.updateMatrix();
        bBotLamps.setMatrixAt(bi, dummy.matrix);
        bi++;
      }
    }
    group.add(bPylons, bTopLeds, bBotLamps);

    // Overhead Green Skyway Route Sign at (0, 20.0, -64)
    const skySignTex = createSignTexture({
      width: 1024,
      height: 192,
      bg: '#064e3b',
      border: { color: '#6ee7b7', width: 6 },
      lines: [
        { text: 'HILL VALLEY SKYWAY · RT 2015', color: '#ecfdf5', font: '800 38px "Arial Black", sans-serif', y: 58 },
        { text: 'PHOENIX  ·  BOSTON  ·  LONDON', color: '#a7f3d0', font: '700 32px "JetBrains Mono", monospace', y: 126 },
      ],
    });
    const gantryGroup = new THREE.Group();
    gantryGroup.position.set(0, 20.0, -64);
    const gantryBeam = new THREE.Mesh(new THREE.BoxGeometry(31.2, 0.36, 0.42), darkMetalMat);
    const signBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(14.5, 2.7),
      new THREE.MeshStandardMaterial({
        map: skySignTex,
        emissive: 0x34d399,
        emissiveMap: skySignTex,
        emissiveIntensity: 0.55,
        roughness: 0.38,
      })
    );
    signBoard.position.set(0, -0.1, 0.25);
    const signBack = new THREE.Mesh(new THREE.BoxGeometry(14.7, 2.85, 0.24), darkMetalMat);
    signBack.position.set(0, -0.1, 0.08);
    [-15.2, 15.2].forEach((sx) => {
      const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.8, 0.28), darkMetalMat);
      hanger.position.set(sx, -2.4, 0);
      gantryGroup.add(hanger);
    });
    gantryGroup.add(gantryBeam, signBack, signBoard);
    group.add(gantryGroup);

    // Alternating Red/Cyan LED Curbs along x = ±13.6 + White Vertical Bollards around Town Square
    const curbSegGeo = new THREE.BoxGeometry(0.18, 0.14, 5.2);
    for (let z = -10; z >= -62; z -= 6.5) {
      const mat = Math.floor(Math.abs(z) / 6.5) % 2 === 0 ? redLedMat : cyanLedMat;
      [-13.6, 13.6].forEach((cx) => {
        const seg = new THREE.Mesh(curbSegGeo, mat);
        seg.position.set(cx, 0.28, z);
        group.add(seg);
      });
    }
    const bollardGeo = new THREE.CylinderGeometry(0.14, 0.16, 1.45, 10);
    const bollardCapGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.38, 10);
    for (let z = -62; z >= -96; z -= 8.5) {
      [-14.2, 14.2].forEach((bx) => {
        const post = new THREE.Mesh(bollardGeo, darkMetalMat);
        post.position.set(bx, 0.75, z);
        const topGlow = new THREE.Mesh(bollardCapGeo, whiteLedMat);
        topGlow.position.set(bx, 1.52, z);
        group.add(post, topGlow);
      });
    }

    // Elevated Pedestrian Skybridge behind Holomax (z = -74, y = 16.5, corridor clear)
    const skybridge = new THREE.Group();
    skybridge.position.set(0, 16.5, -74);
    const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(48, 0.55, 2.8), darkMetalMat);
    const bridgeRailF = new THREE.Mesh(new THREE.BoxGeometry(48, 0.9, 0.14), cyanLedMat);
    bridgeRailF.position.set(0, 0.65, 1.32);
    const bridgeRailB = new THREE.Mesh(new THREE.BoxGeometry(48, 0.9, 0.14), cyanLedMat);
    bridgeRailB.position.set(0, 0.65, -1.32);
    [-23.5, 23.5].forEach((tx) => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(1.6, 16.8, 2.6), darkMetalMat);
      pier.position.set(tx, -8.3, 0);
      skybridge.add(pier);
    });
    skybridge.add(bridgeDeck, bridgeRailF, bridgeRailB);
    group.add(skybridge);

    // 2015 Metallic Parking Meters along Main Street sidewalks (x = ±15.2)
    const meterPostGeo = new THREE.CylinderGeometry(0.06, 0.08, 1.25, 8);
    const meterHeadGeo = new THREE.BoxGeometry(0.24, 0.34, 0.18);
    for (let z = -14; z >= -50; z -= 12) {
      [-15.2, 15.2].forEach((mx) => {
        const mPost = new THREE.Mesh(meterPostGeo, darkMetalMat);
        mPost.position.set(mx, 0.85, z);
        const mHead = new THREE.Mesh(meterHeadGeo, darkMetalMat);
        mHead.position.set(mx, 1.56, z);
        const mLed = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.19), cyanLedMat);
        mLed.position.set(mx, 1.62, z);
        group.add(mPost, mHead, mLed);
      });
    }
  }

  // Mount the 22-vehicle 3D flying skyway fleet
  const flyingFleet2015 = createFlyingFleet2015();
  group.add(flyingFleet2015.group);

  // Batch all static 2015 geometry by material/shadow flags while preserving animated nodes
  const skipStatic = new Set<THREE.Object3D>([
    showroomCar,
    portalGroup,
    subtleEmblem,
    sharkRig,
    dispersionCubes,
    flyingFleet2015.group,
  ]);
  for (let i = 0; i < parkedSlots.length; i++) skipStatic.add(parkedSlots[i].root);
  for (let i = 0; i < robotArms.length; i++) skipStatic.add(robotArms[i]);
  optimizeStaticSubtree(group, skipStatic);

  return {
    group,
    update(dt: number, t: number): void {
      // 1. Advance 22-vehicle 3D flying fleet (FAR / MID / NEAR)
      flyingFleet2015.update(dt, t);

      // 2. Gentle hover idle on curb-parked vehicles & Statler display car
      for (let i = 0; i < parkedSlots.length; i++) {
        const ps = parkedSlots[i];
        ps.root.position.y = ps.baseY + Math.sin(t * 2.4 + ps.phase) * 0.055;
      }
      showroomCar.position.y = 1.35 + Math.sin(t * 2.0) * 0.08;
      showroomCar.rotation.y = -Math.PI * 0.35 + t * 0.25;

      // 3. Texaco 2015 robotic fueling arms subtle articulation
      for (let i = 0; i < robotArms.length; i++) {
        robotArms[i].rotation.z = Math.sin(t * 1.3 + i * 1.6) * 0.14;
      }

      // 4. HOLOMAX JAWS 19 Hologram sequence (driven by PARAMS.holomaxMode, zero allocations)
      const mode = PARAMS.holomaxMode;
      if (mode === 'off') {
        portalGroup.visible = false;
        sharkRig.visible = false;
        subtleEmblem.visible = false;
        dispersionCubes.visible = false;
        return;
      }

      if (mode === 'subtle') {
        portalGroup.visible = true;
        portalGroup.scale.setScalar(0.85 + Math.sin(t * 2.5) * 0.05);
        portalDisc.rotation.z = t * 1.2;
        portalSpriteMat.opacity = 0.72;
        sharkRig.visible = false;
        dispersionCubes.visible = false;
        subtleEmblem.visible = true;
        subtleEmblemMat.opacity = 0.65 + Math.sin(t * 3.0) * 0.15;
        return;
      }

      // 'full' mode: 7.5s seamless cycle (paso1 vortex -> paso2 shark lunge/bite -> paso3 pixel dispersion)
      subtleEmblem.visible = false;
      const cycle = t % 7.5;
      portalDisc.rotation.z = t * 1.9;
      portalRingOuter.rotation.z = -t * 1.3;

      if (cycle < 2.0) {
        // paso1: portal opens & pulses
        const k = Math.min(1, cycle / 0.8);
        portalGroup.visible = true;
        portalGroup.scale.setScalar(0.2 + k * 0.95);
        portalSpriteMat.opacity = 0.55 + k * 0.4;
        sharkRig.visible = false;
        dispersionCubes.visible = false;
      } else if (cycle < 5.2) {
        // paso2: holographic shark bursts out over right sidewalk (x reaches +16.2 world, leaving center clear)
        const p = (cycle - 2.0) / 3.2;
        const lunge = Math.sin(Math.min(1, p * 1.35) * Math.PI * 0.5);
        portalGroup.visible = true;
        portalGroup.scale.setScalar(1.15);
        portalSpriteMat.opacity = 0.85;

        sharkRig.visible = true;
        sharkSprite.visible = true;
        sharkFlashSprite.visible = false;
        sharkRig.position.set(7.6 + lunge * 3.8, 9.2 - lunge * 2.0, -1.5 - lunge * 2.2);
        sharkRig.scale.setScalar(0.45 + lunge * 0.85);
        sharkRig.rotation.y = Math.sin(p * 5.0) * 0.12;
        sharkTail.rotation.y = Math.sin(t * 12.0) * 0.25;
        // Jaw opens wide then snaps shut around p ≈ 0.72
        const bite = p > 0.65 && p < 0.82 ? 0.05 : 0.48;
        jawPivot.rotation.z = -bite;
        sharkSpriteMat.opacity = 0.82 + Math.sin(t * 28.0) * 0.08;
        dispersionCubes.visible = false;
      } else if (cycle < 6.6) {
        // paso3: brief flash + digital voxel dispersion
        const dp = (cycle - 5.2) / 1.4;
        portalGroup.visible = true;
        portalGroup.scale.setScalar(Math.max(0.01, 1.15 * (1 - dp)));
        portalSpriteMat.opacity = 0.8 * (1 - dp);

        if (dp < 0.2) {
          sharkRig.visible = true;
          sharkSprite.visible = false;
          sharkFlashSprite.visible = true;
          sharkFlashMat.opacity = 0.9 * (1 - dp / 0.2);
        } else {
          sharkRig.visible = false;
        }

        dispersionCubes.visible = true;
        voxelMat.opacity = 0.9 * (1 - dp);
        for (let i = 0; i < VOXEL_COUNT; i++) {
          const vs = voxelSeeds[i];
          dummy.position.set(vs.ox + vs.vx * dp, vs.oy + vs.vy * dp, vs.oz + vs.vz * dp);
          dummy.rotation.set(dp * 4 + i, dp * 3, 0);
          dummy.scale.setScalar(Math.max(0.05, 1.1 - dp * 0.9));
          dummy.updateMatrix();
          dispersionCubes.setMatrixAt(i, dummy.matrix);
        }
        dispersionCubes.instanceMatrix.needsUpdate = true;
      } else {
        // Brief cooldown
        portalGroup.visible = false;
        sharkRig.visible = false;
        dispersionCubes.visible = false;
      }
    },
  };
}
