import * as THREE from 'three';
import {
  type ChassisId,
  createEraSkin,
  createExtraVehicle,
  createTrafficSystem,
} from '../../models/vehicleBlueprint';
import { bakeVertexColor, optimizeStaticSubtree } from '../mergeStatic';
import { createSignTexture, TEX } from '../textures';
import { type EraLandscape } from './western1885';

interface AltBuildingSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  facing: 1 | -1;
  wallColor: number;
  neonColor: number;
  signText: string;
  signSub: string;
  signBg: string;
  signFg: string;
}

/**
 * Hill Valley 1985A (Dystopian Alternate 1985) 3D Landscape:
 * - Wet dark Main Street asphalt with red/orange hazard curbs, dumpsters & burning oil drums
 * - Centerpiece: Biff's Pleasure Paradise Casino & Hotel (z = -124) with vertical chasing marquee bulbs
 *   and glowing cursive-style "BIFF'S" rooftop neon sign
 * - Twin industrial flaming smokestacks flanking the casino
 * - Gritty 1985A storefronts (Bail Bonds, Pawn & Loans, Biffco Industries, Bar & Lounge, Motel 85)
 * - Zero additional THREE.*Light instances (ADR-0004) & zero hot-loop allocations (ADR-0005)
 */
export function createHillValley1985AltLandscape(): EraLandscape {
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();

  const groundMat = new THREE.MeshStandardMaterial({ color: 0x0b090e, roughness: 0.94, metalness: 0.02 });
  const wetAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0x262933,
    map: TEX.asphalt,
    roughnessMap: TEX.puddles,
    roughness: 0.36,
    metalness: 0.14,
    envMapIntensity: 1.5,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0x3b3842,
    map: TEX.sidewalkConcrete,
    roughness: 0.72,
    metalness: 0.06,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1a1721, metalness: 0.72, roughness: 0.38 });
  const dumpsterMat = new THREE.MeshStandardMaterial({ color: 0x2f4538, roughness: 0.78, metalness: 0.25 });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x5c2e20, roughness: 0.84, metalness: 0.35 });
  const brickMat = new THREE.MeshStandardMaterial({
    color: 0x573432,
    map: TEX.brickWall,
    roughness: 0.88,
    metalness: 0.04,
  });
  const casinoTowerMat = new THREE.MeshStandardMaterial({
    color: 0x1a111e,
    roughness: 0.62,
    metalness: 0.28,
  });
  const casinoTrimMat = new THREE.MeshStandardMaterial({
    color: 0x3a1c2e,
    roughness: 0.48,
    metalness: 0.38,
  });

  const amberWinMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9f43).multiplyScalar(1.4), toneMapped: false });
  const crimsonNeonMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3b55).multiplyScalar(2.1), toneMapped: false });
  const cyanNeonMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x38bdf8).multiplyScalar(2.0), toneMapped: false });
  const bulbMatEven = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb84d).multiplyScalar(2.4), toneMapped: false });
  const bulbMatOdd = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8833).multiplyScalar(1.1), toneMapped: false });
  const flameMatOuter = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xff5e1a).multiplyScalar(2.4),
    transparent: true,
    opacity: 0.88,
    toneMapped: false,
  });
  const flameMatInner = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffe066).multiplyScalar(2.8),
    transparent: true,
    opacity: 0.92,
    toneMapped: false,
  });

  // Ground + wet asphalt roads + sidewalks
  const baseFloor = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), groundMat);
  baseFloor.rotation.x = -Math.PI / 2;
  baseFloor.position.set(0, -0.05, -260);
  group.add(baseFloor);

  const mainRoad = new THREE.Mesh(new THREE.PlaneGeometry(26, 460), wetAsphaltMat);
  mainRoad.rotation.x = -Math.PI / 2;
  mainRoad.position.set(0, 0, -180);
  mainRoad.receiveShadow = true;
  group.add(mainRoad);

  const plazaRoad = new THREE.Mesh(new THREE.PlaneGeometry(140, 62), wetAsphaltMat);
  plazaRoad.rotation.x = -Math.PI / 2;
  plazaRoad.position.set(0, 0.005, -92);
  plazaRoad.receiveShadow = true;
  group.add(plazaRoad);

  [-1, 1].forEach((s) => {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.24, 108), sidewalkMat);
    walk.position.set(s * 16.2, 0.12, -16);
    walk.receiveShadow = true;
    group.add(walk);

    // Painted warning curb strip
    const curbGlow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 92), crimsonNeonMat);
    curbGlow.position.set(s * 13.05, 0.24, -18);
    group.add(curbGlow);
  });

  // Road double yellow center lines
  const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.65 });
  [-0.18, 0.18].forEach((lx) => {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 96), yellowLineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(lx, 0.012, -14);
    group.add(line);
  });

  // =========================================================================
  // BIFF'S PLEASURE PARADISE CASINO & HOTEL (z = -124)
  // =========================================================================

  const casino = new THREE.Group();
  casino.position.set(0, 0, -124);
  group.add(casino);

  // Stepped dark Art-Deco base + central 29m casino tower + side wings
  const podium = new THREE.Mesh(new THREE.BoxGeometry(38, 7.5, 16), casinoTrimMat);
  podium.position.set(0, 3.75, 0);
  const centralTower = new THREE.Mesh(new THREE.BoxGeometry(20, 29, 13), casinoTowerMat);
  centralTower.position.set(0, 14.5, -0.5);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(14, 3.2, 10), casinoTrimMat);
  crown.position.set(0, 30.6, -0.5);
  const crownNeon = new THREE.Mesh(new THREE.BoxGeometry(14.3, 0.24, 0.24), cyanNeonMat);
  crownNeon.position.set(0, 32.1, 4.55);
  casino.add(podium, centralTower, crown, crownNeon);

  [-14.5, 14.5].forEach((wx) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(9.5, 18.5, 12.5), casinoTowerMat);
    wing.position.set(wx, 9.25, -0.5);
    casino.add(wing);
  });

  // Glowing amber hotel window grid on central tower & wings
  const winPaneGeo = new THREE.PlaneGeometry(1.15, 1.35);
  const winCols = [-6.8, -4.1, -1.4, 1.4, 4.1, 6.8];
  const winRows = [10.0, 13.0, 16.0, 19.0, 22.0, 25.0];
  const winCount = winCols.length * winRows.length + 16;
  const winInst = new THREE.InstancedMesh(winPaneGeo, amberWinMat, winCount);
  let wi = 0;
  for (let r = 0; r < winRows.length; r++) {
    for (let c = 0; c < winCols.length; c++) {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(winCols[c], winRows[r], 6.08);
      dummy.updateMatrix();
      winInst.setMatrixAt(wi++, dummy.matrix);
    }
  }
  [-16.2, -12.8, 12.8, 16.2].forEach((wx) => {
    [9.5, 12.5, 15.5, 17.5].forEach((wy) => {
      dummy.position.set(wx, wy, 5.82);
      dummy.updateMatrix();
      winInst.setMatrixAt(wi++, dummy.matrix);
    });
  });
  winInst.count = wi;
  casino.add(winInst);

  // 4 Vertical Chasing Marquee Bulb Columns framing central facade (even/odd alternation)
  const bulbGeo = new THREE.SphereGeometry(0.22, 8, 8);
  const colXs = [-9.6, -3.0, 3.0, 9.6];
  const evenMats: THREE.Matrix4[] = [];
  const oddMats: THREE.Matrix4[] = [];
  for (let ci = 0; ci < colXs.length; ci++) {
    for (let bi = 0; bi < 18; bi++) {
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(colXs[ci], 8.2 + bi * 1.15, 6.18);
      dummy.updateMatrix();
      if ((bi + ci) % 2 === 0) evenMats.push(dummy.matrix.clone());
      else oddMats.push(dummy.matrix.clone());
    }
  }
  const bulbsEven = new THREE.InstancedMesh(bulbGeo, bulbMatEven, evenMats.length);
  evenMats.forEach((m, i) => bulbsEven.setMatrixAt(i, m));
  const bulbsOdd = new THREE.InstancedMesh(bulbGeo, bulbMatOdd, oddMats.length);
  oddMats.forEach((m, i) => bulbsOdd.setMatrixAt(i, m));
  casino.add(bulbsEven, bulbsOdd);

  // Rooftop "BIFF'S" Neon Sign + "PLEASURE PARADISE" Entrance Marquee
  const biffRoofTex = createSignTexture({
    width: 640,
    height: 224,
    bg: '#1c0814',
    border: { color: '#38bdf8', width: 8 },
    lines: [
      { text: "BIFF'S", color: '#ff3b55', font: 'italic 900 110px Georgia, serif', y: 92 },
      { text: 'PLEASURE PARADISE', color: '#7dd3fc', font: '800 30px "Arial Black", sans-serif', y: 180 },
    ],
  });
  const roofSignBack = new THREE.Mesh(new THREE.BoxGeometry(16.6, 5.8, 0.5), darkMetalMat);
  roofSignBack.position.set(0, 34.8, 1.4);
  const roofSignFace = new THREE.Mesh(
    new THREE.PlaneGeometry(16.0, 5.3),
    new THREE.MeshBasicMaterial({ map: biffRoofTex, toneMapped: false })
  );
  roofSignFace.position.set(0, 34.8, 1.72);
  casino.add(roofSignBack, roofSignFace);

  const marqueeTex = createSignTexture({
    width: 768,
    height: 160,
    bg: '#2b0914',
    border: { color: '#fbbf24', width: 8 },
    lines: [
      { text: "BIFF'S PLEASURE PARADISE", color: '#fef08a', font: '900 44px "Arial Black", sans-serif', y: 52 },
      { text: 'CASINO  ·  HOTEL  ·  1985', color: '#ff8c9c', font: '800 28px "JetBrains Mono", monospace', y: 118 },
    ],
  });
  const marqueeBox = new THREE.Mesh(new THREE.BoxGeometry(22.4, 3.8, 3.2), casinoTrimMat);
  marqueeBox.position.set(0, 5.4, 8.6);
  const marqueeFace = new THREE.Mesh(
    new THREE.PlaneGeometry(21.8, 3.2),
    new THREE.MeshBasicMaterial({ map: marqueeTex, toneMapped: false })
  );
  marqueeFace.position.set(0, 5.4, 10.25);
  casino.add(marqueeBox, marqueeFace);

  // Twin Industrial Flaming Smokestacks flanking Casino (x = ±26, z = -112)
  const flareCones: Array<{ mesh: THREE.Mesh; baseScale: number; phase: number }> = [];
  const stackFlameGeo = new THREE.ConeGeometry(1.75, 5.2, 10);
  const stackInnerGeo = new THREE.ConeGeometry(0.95, 3.4, 10);

  [-26, 26].forEach((sx, idx) => {
    const stack = new THREE.Group();
    stack.position.set(sx, 0, -112);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 2.2, 26, 12), brickMat);
    tower.position.y = 13;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.55, 1.4, 12), darkMetalMat);
    collar.position.y = 26.2;
    const flameOut = new THREE.Mesh(stackFlameGeo, flameMatOuter);
    flameOut.position.y = 29.0;
    const flameIn = new THREE.Mesh(stackInnerGeo, flameMatInner);
    flameIn.position.y = 28.3;
    stack.add(tower, collar, flameOut, flameIn);
    group.add(stack);
    flareCones.push(
      { mesh: flameOut, baseScale: 1, phase: idx * 2.1 },
      { mesh: flameIn, baseScale: 1, phase: idx * 2.1 + 0.9 }
    );
  });

  // =========================================================================
  // GRITTY 1985A MAIN STREET STOREFRONTS & STREET CLUTTER
  // =========================================================================

  const buildings: AltBuildingSpec[] = [
    {
      x: -24.5,
      z: -12,
      w: 14,
      h: 9.2,
      d: 12,
      facing: 1,
      wallColor: 0x3b2c32,
      neonColor: 0xff3b55,
      signText: 'PAWN & LOANS',
      signSub: 'WE BUY EVERYTHING',
      signBg: '#2b0914',
      signFg: '#fde047',
    },
    {
      x: -24.5,
      z: -28,
      w: 14,
      h: 8.4,
      d: 12,
      facing: 1,
      wallColor: 0x2c2836,
      neonColor: 0x38bdf8,
      signText: 'BAIL BONDS',
      signSub: '24 HR SERVICE',
      signBg: '#1e1b4b',
      signFg: '#7dd3fc',
    },
    {
      x: -24.5,
      z: -45,
      w: 14,
      h: 10.6,
      d: 12,
      facing: 1,
      wallColor: 0x38282b,
      neonColor: 0xf43f5e,
      signText: 'BAR & LOUNGE',
      signSub: 'BIFFCO DISTRICT',
      signBg: '#270a18',
      signFg: '#fda4af',
    },
    {
      x: 24.5,
      z: -14,
      w: 14,
      h: 10.2,
      d: 12,
      facing: -1,
      wallColor: 0x2b2933,
      neonColor: 0xf59e0b,
      signText: 'BIFFCO IND.',
      signSub: 'TOXIC WASTE CORP',
      signBg: '#291509',
      signFg: '#fbbf24',
    },
    {
      x: 24.5,
      z: -31,
      w: 14,
      h: 8.6,
      d: 12,
      facing: -1,
      wallColor: 0x35252d,
      neonColor: 0xff3b55,
      signText: 'MOTEL 85',
      signSub: 'NO VACANCY',
      signBg: '#260812',
      signFg: '#ff8c9c',
    },
    {
      x: 24.5,
      z: -47,
      w: 14,
      h: 9.8,
      d: 12,
      facing: -1,
      wallColor: 0x262b36,
      neonColor: 0xe879f9,
      signText: 'ARCADIA CLUB',
      signSub: 'OPEN LATE',
      signBg: '#1f0b2e',
      signFg: '#f0abfc',
    },
  ];

  for (const b of buildings) {
    const bg = new THREE.Group();
    bg.position.set(b.x, 0, b.z);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(b.w, b.h, b.d),
      new THREE.MeshStandardMaterial({ color: b.wallColor, roughness: 0.85, metalness: 0.08 })
    );
    body.position.y = b.h * 0.5;
    bg.add(body);

    const neonMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(b.neonColor).multiplyScalar(1.8),
      toneMapped: false,
    });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, b.d * 0.88), neonMat);
    strip.position.set(b.facing * (b.w * 0.5 + 0.08), b.h - 0.6, 0);
    bg.add(strip);

    const tex = createSignTexture({
      width: 512,
      height: 144,
      bg: b.signBg,
      border: { color: b.signFg, width: 6 },
      lines: [
        { text: b.signText, color: b.signFg, font: '900 44px "Arial Black", sans-serif', y: 48 },
        { text: b.signSub, color: '#e2e8f0', font: '700 22px "JetBrains Mono", monospace', y: 108 },
      ],
    });
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.6, 2.3),
      new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })
    );
    sign.rotation.y = b.facing > 0 ? Math.PI / 2 : -Math.PI / 2;
    sign.position.set(b.facing * (b.w * 0.5 + 0.14), 4.6, 0);
    bg.add(sign);
    group.add(bg);
  }

  // Dumpsters & burning oil-drum barrels along sidewalks (keeping |x| <= 13.5m clear)
  const drumGeo = new THREE.CylinderGeometry(0.45, 0.45, 1.15, 10);
  const drumFlameGeo = new THREE.ConeGeometry(0.42, 1.35, 8);
  const barrelSpots: Array<[number, number]> = [
    [-14.6, -6],
    [14.6, -22],
    [-14.6, -38],
    [14.6, -54],
  ];
  barrelSpots.forEach(([bx, bz], i) => {
    const drum = new THREE.Mesh(drumGeo, rustMat);
    drum.position.set(bx, 0.8, bz);
    const fl = new THREE.Mesh(drumFlameGeo, i % 2 === 0 ? flameMatOuter : flameMatInner);
    fl.position.set(bx, 1.9, bz);
    group.add(drum, fl);
    flareCones.push({ mesh: fl, baseScale: 1, phase: i * 1.4 });
  });

  [
    [-15.6, -18, 0.08],
    [15.6, -39, -0.06],
  ].forEach(([dx, dz, rot]) => {
    const dump = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 3.2), dumpsterMat);
    dump.position.set(dx, 0.98, dz);
    dump.rotation.y = rot;
    group.add(dump);
  });

  // Dark distant smoggy foothills
  const hillMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  [
    { x: -120, z: -240, rx: 100, ry: 36, col: 0x1e131a },
    { x: 120, z: -245, rx: 100, ry: 40, col: 0x24151c },
  ].forEach((h) => {
    const m = new THREE.Mesh(bakeVertexColor(new THREE.SphereGeometry(1, 14, 10), h.col), hillMat);
    m.scale.set(h.rx, h.ry, 55);
    m.position.set(h.x, -4, h.z);
    group.add(m);
  });

  // 1985A Parked & Dystopian Street Traffic (ground kit, zero real lights)
  const parked1985Alt: Array<{ chassis: ChassisId; color: number; x: number; z: number; ry: number }> = [
    { chassis: 'sedan_80s', color: 0x2f2d38, x: -9.9, z: -16, ry: Math.PI },
    { chassis: 'classic_50s', color: 0x4c1d24, x: -9.9, z: -34, ry: Math.PI },
    { chassis: 'van_80s', color: 0x2a352f, x: -9.9, z: -50, ry: Math.PI },
    { chassis: 'hatchback_80s', color: 0x3b332b, x: 9.9, z: -10, ry: 0 },
    { chassis: 'sedan_80s', color: 0x242834, x: 9.9, z: -28, ry: 0 },
    { chassis: 'classic_50s', color: 0x3c2c3e, x: 9.9, z: -46, ry: 0 },
  ];
  for (const ps of parked1985Alt) {
    const built = createExtraVehicle({
      chassis: ps.chassis,
      locomotion: 'ground',
      skin: createEraSkin('1985-alt', ps.color),
    });
    built.root.position.set(ps.x, 0, ps.z);
    built.root.rotation.y = ps.ry;
    group.add(built.root);
  }

  const traffic1985Alt = createTrafficSystem([
    {
      axis: 'z',
      pos: -20,
      laneCoord: -6.5,
      speed: -7.2,
      minBound: -62,
      maxBound: 24,
      blueprint: {
        chassis: 'sedan_80s',
        locomotion: 'ground',
        skin: createEraSkin('1985-alt', 0x161922, {
          accent: 0xb91c1c,
          hasStripe: true,
          roofBeacon: 0xff2b38,
        }),
      },
    },
    {
      axis: 'z',
      pos: -48,
      laneCoord: 6.5,
      speed: 8.4,
      minBound: -62,
      maxBound: 24,
      blueprint: {
        chassis: 'sport_coupe',
        locomotion: 'ground',
        skin: createEraSkin('1985-alt', 0x1a1e28, { accent: 0x4b1d26 }),
      },
    },
    {
      axis: 'x',
      pos: -28,
      laneCoord: -74,
      speed: 6.2,
      minBound: -56,
      maxBound: 56,
      blueprint: {
        chassis: 'classic_50s',
        locomotion: 'ground',
        skin: createEraSkin('1985-alt', 0x4c1d24),
      },
    },
    {
      axis: 'x',
      pos: 26,
      laneCoord: -80,
      speed: -5.4,
      minBound: -56,
      maxBound: 56,
      blueprint: {
        chassis: 'van_80s',
        locomotion: 'ground',
        skin: createEraSkin('1985-alt', 0x2a2420, { roofBeacon: 0xf59e0b }),
      },
    },
  ]);
  group.add(traffic1985Alt.group);

  const skipStatic = new Set<THREE.Object3D>([bulbsEven, bulbsOdd, traffic1985Alt.group]);
  for (let i = 0; i < flareCones.length; i++) skipStatic.add(flareCones[i].mesh);
  optimizeStaticSubtree(group, skipStatic);

  return {
    group,
    update(dt: number, t: number): void {
      traffic1985Alt.update(dt, t);

      const pulse = Math.sin(t * 7.5) > 0;
      bulbMatEven.color.setHex(0xffb84d).multiplyScalar(pulse ? 2.6 : 0.85);
      bulbMatOdd.color.setHex(0xff8833).multiplyScalar(pulse ? 0.85 : 2.6);

      for (let i = 0; i < flareCones.length; i++) {
        const fc = flareCones[i];
        const sy = 0.82 + Math.sin(t * 14 + fc.phase) * 0.18 + Math.cos(t * 23 + fc.phase) * 0.1;
        const sxz = 0.92 + Math.cos(t * 11 + fc.phase) * 0.08;
        fc.mesh.scale.set(sxz, sy, sxz);
      }
    },
  };
}
