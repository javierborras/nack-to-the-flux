import * as THREE from 'three';
import { bakeVertexColor, optimizeStaticSubtree } from '../mergeStatic';
import { createSignTexture, TEX } from '../textures';
import { type EraLandscape } from './western1885';

type CarStyle = 'jeep_cj7' | 'sedan_80s' | 'hatchback_80s' | 'van_80s';

interface TrafficCar {
  mesh: THREE.Group;
  axis: 'z' | 'x';
  pos: number;
  laneCoord: number;
  speed: number;
  minBound: number;
  maxBound: number;
}

interface BuildingSpec {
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
  awning?: { colorA: string; colorB?: string; depth?: number; mansard?: boolean };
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
    starburst?: boolean;
  };
  extraBanner?: {
    text: string;
    sub?: string;
    bg: string;
    color: string;
    border?: string;
    w: number;
    h: number;
    y: number;
    zOff: number;
  };
  turret?: boolean;
  artDecoTower?: boolean;
  serviceCanopy?: boolean;
}

/**
 * Hill Valley 1985 (Daytime California) 3D Landscape:
 * - Sunlit 1985 asphalt Main Street + Town Square perimeter loop with crosswalks & red curb
 * - Courthouse Square Park with central gravel path & iconic "WELCOME TO HILL VALLEY" civic sign
 * - Completed 1985 Courthouse Clock Tower with Roman-numeral dial frozen at 10:04 & US flagpole
 * - Authentic 1985 storefronts from references (Loans/Bonds/Pawn Shop, Barber Shop, Motel + Goldie Wilson,
 *   Essex Theater, Holt's Diner, Statler Motors, Lou's Aerobics/Roy's Records, Western Auto, Town Theater,
 *   Bank of America, 1985 Service Station)
 * - US 8 / US 395 / BUS highway sign assembly, parking meters, utility poles, hydrants & payphone
 * - 1980s parked vehicles + slow animated ambient traffic (including open-top blue Jeep CJ-7)
 * - Zero additional THREE.*Light instances (ADR-0004) & zero external files (ADR-0007)
 */
export function createHillValley1985Landscape(): EraLandscape {
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();

  // =========================================================================
  // SHARED PBR MATERIALS (Daytime California 1985 — off-whites avoid bloom)
  // =========================================================================

  const valleyFloorMat = new THREE.MeshStandardMaterial({
    color: 0x566c49,
    roughness: 0.94,
    metalness: 0,
  });

  const asphalt1985Mat = new THREE.MeshStandardMaterial({
    color: 0xb6bbc2,
    map: TEX.asphalt,
    roughness: 0.88,
    metalness: 0.02,
  });

  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xc8ccd0,
    map: TEX.sidewalkConcrete,
    roughness: 0.88,
    metalness: 0.02,
  });

  const curbStoneMat = new THREE.MeshStandardMaterial({
    color: 0xa4a9af,
    roughness: 0.86,
    metalness: 0.02,
  });

  const redCurbMat = new THREE.MeshStandardMaterial({
    color: 0xb5322c,
    roughness: 0.78,
    metalness: 0.04,
  });

  const roadLineWMat = new THREE.MeshStandardMaterial({
    color: 0xdcdad2,
    roughness: 0.68,
    metalness: 0,
  });

  const roadLineYMat = new THREE.MeshStandardMaterial({
    color: 0xd9a828,
    roughness: 0.68,
    metalness: 0,
  });

  const lawnMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: TEX.grassLawn,
    roughness: 0.92,
    metalness: 0,
  });

  const gravelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: TEX.gravelPath,
    roughness: 0.95,
    metalness: 0,
  });

  const limestoneMat = new THREE.MeshStandardMaterial({
    color: 0xd8d4ca,
    roughness: 0.82,
    metalness: 0.03,
  });

  const slateRoofMat = new THREE.MeshStandardMaterial({
    color: 0x4b5159,
    roughness: 0.86,
    metalness: 0.05,
  });

  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x3b352e,
    roughness: 0.52,
    metalness: 0.62,
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x6f7680,
    roughness: 0.45,
    metalness: 0.72,
  });

  const woodPoleMat = new THREE.MeshStandardMaterial({
    color: 0x5c432d,
    roughness: 0.9,
    metalness: 0.02,
  });

  const wireMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e23,
    roughness: 0.7,
    metalness: 0.4,
  });

  const glassDayMat = new THREE.MeshStandardMaterial({
    color: 0x425b73,
    roughness: 0.22,
    metalness: 0.42,
    envMapIntensity: 1.1,
  });

  const shopInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.8,
    metalness: 0.1,
  });

  const hedgeMat = new THREE.MeshStandardMaterial({
    color: 0x2e5229,
    roughness: 0.92,
    metalness: 0,
  });

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4f3a29,
    roughness: 0.93,
  });

  const foliageMats = [
    new THREE.MeshStandardMaterial({ color: 0x3c6632, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0x4b783b, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0x2e5428, roughness: 0.9 }),
  ];

  const whitePaintMat = new THREE.MeshStandardMaterial({
    color: 0xdcdad2,
    roughness: 0.78,
    metalness: 0.02,
  });

  const globeMat = new THREE.MeshStandardMaterial({
    color: 0xe6e3d8,
    emissive: 0xffe4b5,
    emissiveIntensity: 0.14,
    roughness: 0.35,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x181b20,
    roughness: 0.86,
    metalness: 0.05,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xbcc3cc,
    roughness: 0.3,
    metalness: 0.82,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x22262c,
    roughness: 0.65,
    metalness: 0.25,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd0d5dc,
    roughness: 0.24,
    metalness: 0.88,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xe8ecf2,
    roughness: 0.2,
    metalness: 0.3,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    roughness: 0.35,
    metalness: 0.15,
  });

  const wallPlainMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.03,
  });

  const wallBrickMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: TEX.brickWall,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.03,
  });

  const trimSharedMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.04,
  });

  const awnSolidMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.85,
  });

  const carPaintSharedMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.36,
    metalness: 0.35,
  });

  const starburstMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.4 });
  const artDecoTowerMat = new THREE.MeshStandardMaterial({ color: 0xd4ba7c, roughness: 0.82 });
  const artDecoTealMat = new THREE.MeshStandardMaterial({ color: 0x3b8a6b, roughness: 0.6 });
  const redSeatSharedMat = new THREE.MeshStandardMaterial({ color: 0x7c1f1f, roughness: 0.8 });
  const _tmpColor = new THREE.Color();

  // =========================================================================
  // 1. SUNLIT 1985 ASPHALT STREETS, CROSSWALKS, SIDEWALKS & RED CURB
  // =========================================================================

  const valleyFloor = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500), valleyFloorMat);
  valleyFloor.rotation.x = -Math.PI / 2;
  valleyFloor.position.set(0, -0.06, -320);
  valleyFloor.receiveShadow = true;
  group.add(valleyFloor);

  const addRoadPlane = (x: number, z: number, w: number, d: number, y = 0.0): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), asphalt1985Mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    group.add(m);
  };

  // Main Street leading north to Town Square
  addRoadPlane(0, -13.5, 24, 117, 0.0);
  // Town Square front cross-street (x = -54..+54, z = -60..-76)
  addRoadPlane(0, -68, 108, 16, 0.004);
  // Left & right Town Square avenues flanking the park
  addRoadPlane(-31, -99, 16, 66, 0.002);
  addRoadPlane(31, -99, 16, 66, 0.002);
  // Rear avenue behind Courthouse
  addRoadPlane(0, -134, 108, 14, 0.002);

  // Double yellow centerline on Main Street
  [-0.18, 0.18].forEach((lx) => {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 96), roadLineYMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(lx, 0.012, -10);
    group.add(line);
  });

  // Dashed white lane dividers on Main Street
  {
    const dashGeo = new THREE.PlaneGeometry(0.14, 2.8);
    const dashes = new THREE.InstancedMesh(dashGeo, roadLineWMat, 40);
    let idx = 0;
    for (let z = 34; z >= -52 && idx < 40; z -= 8.5) {
      [-5.6, 5.6].forEach((x) => {
        if (idx >= 40) return;
        dummy.position.set(x, 0.012, z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        dashes.setMatrixAt(idx++, dummy.matrix);
      });
    }
    dashes.count = idx;
    group.add(dashes);
  }

  // White crosswalk stop bars (foreground z = +4 / -1 and Town Square entrance z = -59 / -62)
  [4.0, -0.8, -58.5, -61.5].forEach((cz) => {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(23.2, 0.42), roadLineWMat);
    bar.rotation.x = -Math.PI / 2;
    bar.position.set(0, 0.014, cz);
    group.add(bar);
  });

  // Concrete sidewalks along Main Street & outer Town Square perimeter
  const addSidewalk = (x: number, z: number, w: number, d: number): void => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), sidewalkMat);
    sw.position.set(x, 0.12, z);
    sw.receiveShadow = true;
    group.add(sw);
  };

  addSidewalk(-16.2, -9, 8.4, 102);
  addSidewalk(16.2, -9, 8.4, 102);
  // Outer Town Square perimeter sidewalks (left, right, rear)
  addSidewalk(-44, -99, 10, 72);
  addSidewalk(44, -99, 10, 72);
  addSidewalk(0, -145, 110, 12);

  // Signature red-painted "NO STOPPING" curb strip on front-right corner (Photo 1)
  const redCurb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.25, 24), redCurbMat);
  redCurb.position.set(12.04, 0.125, 4);
  group.add(redCurb);

  const redCornerTurn = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.25, 12, 1, false, 0, Math.PI * 0.5), redCurbMat);
  redCornerTurn.position.set(13.0, 0.125, -8.0);
  group.add(redCornerTurn);

  // =========================================================================
  // 2. COURTHOUSE SQUARE PARK & ICONIC "WELCOME TO HILL VALLEY" SIGN (PHOTO 2)
  // =========================================================================

  const parkGroup = new THREE.Group();
  group.add(parkGroup);

  const parkCurb = new THREE.Mesh(new THREE.BoxGeometry(46.6, 0.24, 38.6), curbStoneMat);
  parkCurb.position.set(0, 0.12, -94);
  parkCurb.receiveShadow = true;
  parkGroup.add(parkCurb);

  const parkLawn = new THREE.Mesh(new THREE.PlaneGeometry(45.2, 37.2), lawnMat);
  parkLawn.rotation.x = -Math.PI / 2;
  parkLawn.position.set(0, 0.25, -94);
  parkLawn.receiveShadow = true;
  parkGroup.add(parkLawn);

  // Central gravel walkway leading to Courthouse steps + diagonal feeder paths
  const mainWalk = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 37.2), gravelMat);
  mainWalk.rotation.x = -Math.PI / 2;
  mainWalk.position.set(0, 0.26, -94);
  mainWalk.receiveShadow = true;
  parkGroup.add(mainWalk);

  [-1, 1].forEach((side) => {
    const diag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 24), gravelMat);
    diag.rotation.x = -Math.PI / 2;
    diag.rotation.z = side * 0.62;
    diag.position.set(side * 9.5, 0.258, -86);
    diag.receiveShadow = true;
    parkGroup.add(diag);

    // Low trimmed hedges framing Courthouse steps
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.72, 1.1), hedgeMat);
    hedge.position.set(side * 12.2, 0.6, -110.5);
    parkGroup.add(hedge);
  });

  // Iconic "WELCOME TO HILL VALLEY" Wooden Billboard Sign (front-right of park lawn)
  {
    const signGroup = new THREE.Group();
    signGroup.position.set(11.4, 0.25, -77.6);
    signGroup.rotation.y = -0.18;

    [-3.15, 3.15].forEach((px) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.7, 0.24), whitePaintMat);
      post.position.set(px, 2.35, 0);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), whitePaintMat);
      finial.position.set(px, 4.82, 0);
      signGroup.add(post, finial);
    });

    const signBoardMat = new THREE.MeshStandardMaterial({
      map: TEX.welcomeSign1985,
      transparent: true,
      alphaTest: 0.3,
      roughness: 0.75,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const signPanel = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 4.5), signBoardMat);
    signPanel.position.set(0, 2.65, 0.14);
    signGroup.add(signPanel);

    // Rear wooden backing frame behind board
    const backBoard = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.9, 0.16), whitePaintMat);
    backBoard.position.set(0, 2.95, 0.02);
    signGroup.add(backBoard);

    // Shrubs nestled around sign posts
    [-2.4, 0, 2.4].forEach((sx, idx) => {
      const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 + (idx % 2) * 0.18, 1), hedgeMat);
      shrub.scale.set(1.2, 0.75, 1.0);
      shrub.position.set(sx, 0.38, 0.35);
      signGroup.add(shrub);
    });

    parkGroup.add(signGroup);
  }

  // Park benches & civic monument kiosk near steps
  [
    { x: -4.2, z: -83, ry: Math.PI * 0.5 },
    { x: 4.2, z: -89, ry: -Math.PI * 0.5 },
    { x: -4.2, z: -97, ry: Math.PI * 0.5 },
    { x: 4.2, z: -103, ry: -Math.PI * 0.5 },
  ].forEach((bp) => {
    const bench = new THREE.Group();
    bench.position.set(bp.x, 0.25, bp.z);
    bench.rotation.y = bp.ry;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.65), woodPoleMat);
    seat.position.y = 0.48;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.5, 0.1), woodPoleMat);
    back.position.set(0, 0.78, -0.28);
    [-0.85, 0.85].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.6), darkTrimMat);
      leg.position.set(lx, 0.24, 0);
      bench.add(leg);
    });
    bench.add(seat, back);
    parkGroup.add(bench);
  });

  // Stone plaza globe lampposts flanking the park walkway
  [
    { x: -3.2, z: -78 },
    { x: 3.2, z: -78 },
    { x: -3.2, z: -108 },
    { x: 3.2, z: -108 },
  ].forEach((lp) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 3.6, 10), limestoneMat);
    post.position.set(lp.x, 2.05, lp.z);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), globeMat);
    globe.position.set(lp.x, 3.98, lp.z);
    parkGroup.add(post, globe);
  });

  // Leafy California park trees along outer park borders (center view to Clock Tower stays open!)
  const addParkTree = (x: number, z: number, scale: number, matIdx: number): void => {
    const tree = new THREE.Group();
    tree.position.set(x, 0.25, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * scale, 0.4 * scale, 3.8 * scale, 8), trunkMat);
    trunk.position.y = 1.9 * scale;
    tree.add(trunk);

    const fMat = foliageMats[matIdx % foliageMats.length];
    [
      { ox: 0, oy: 4.5, oz: 0, r: 2.3 },
      { ox: -1.1, oy: 3.9, oz: 0.7, r: 1.65 },
      { ox: 1.1, oy: 4.0, oz: -0.6, r: 1.75 },
      { ox: 0.2, oy: 5.5, oz: 0.2, r: 1.55 },
    ].forEach((c) => {
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(c.r * scale, 1), fMat);
      crown.position.set(c.ox * scale, c.oy * scale, c.oz * scale);
      tree.add(crown);
    });
    parkGroup.add(tree);
  };

  [
    { x: -17.5, z: -80, s: 1.08, m: 0 },
    { x: -19.0, z: -93, s: 1.25, m: 1 },
    { x: -17.0, z: -106, s: 1.0, m: 2 },
    { x: 18.0, z: -82, s: 1.05, m: 1 },
    { x: 19.2, z: -96, s: 1.22, m: 0 },
    { x: 17.4, z: -108, s: 1.12, m: 2 },
  ].forEach((t) => addParkTree(t.x, t.z, t.s, t.m));

  // =========================================================================
  // 3. CENTERPIECE: COMPLETED 1985 HILL VALLEY COURTHOUSE CLOCK TOWER (z = -124)
  // =========================================================================

  const courthouse = new THREE.Group();
  courthouse.position.set(0, 0, -124);
  group.add(courthouse);

  const chBrickMat = new THREE.MeshStandardMaterial({
    color: 0xd4c8bc,
    map: TEX.brickWall,
    roughness: 0.85,
    metalness: 0.02,
  });

  // Front limestone staircase (7 tiers) + stone balustrade cheeks
  for (let s = 0; s < 7; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(16.4 - s * 0.35, 0.32, 5.2 - s * 0.62),
      limestoneMat
    );
    step.position.set(0, 0.16 + s * 0.32, 11.4 - s * 0.31);
    step.receiveShadow = true;
    courthouse.add(step);
  }
  [-8.0, 8.0].forEach((bx) => {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.3, 5.2), limestoneMat);
    cheek.position.set(bx, 0.75, 11.4);
    courthouse.add(cheek);
  });

  // Central brick hall + recessed arched entry + double oak doors
  const chCore = new THREE.Mesh(new THREE.BoxGeometry(16.0, 13.8, 12.0), chBrickMat);
  chCore.position.set(0, 8.6, 1.4);
  chCore.castShadow = true;
  chCore.receiveShadow = true;
  courthouse.add(chCore);

  const chDoors = new THREE.Mesh(new THREE.BoxGeometry(4.4, 4.8, 0.4), woodPoleMat);
  chDoors.position.set(0, 4.4, 7.45);
  courthouse.add(chDoors);

  // 4 Classical limestone columns + capitals + entablature
  [-5.8, -2.1, 2.1, 5.8].forEach((cx) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.6, 1.55), limestoneMat);
    base.position.set(cx, 2.4, 8.8);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.66, 11.4, 16), limestoneMat);
    col.position.set(cx, 8.2, 8.8);
    col.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.6, 1.58), limestoneMat);
    cap.position.set(cx, 14.0, 8.8);
    courthouse.add(base, col, cap);
  });

  const chEntablature = new THREE.Mesh(new THREE.BoxGeometry(17.4, 1.5, 4.0), limestoneMat);
  chEntablature.position.set(0, 14.9, 7.5);
  courthouse.add(chEntablature);

  // Completed pediment gable housing the 1985 Clock Tower face (10:04)
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-9.2, 0);
  pedShape.lineTo(9.2, 0);
  pedShape.lineTo(0, 5.0);
  pedShape.closePath();

  const pedGeo = new THREE.ExtrudeGeometry(pedShape, {
    depth: 2.6,
    bevelEnabled: false,
  });
  pedGeo.translate(0, 0, -1.3);
  const chPediment = new THREE.Mesh(pedGeo, limestoneMat);
  chPediment.position.set(0, 15.6, 7.8);
  chPediment.castShadow = true;
  courthouse.add(chPediment);

  // Slanted pediment cornice boards with chipped 1955 lightning notch on the right slope
  {
    const leftCornice = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.52, 3.0), limestoneMat);
    leftCornice.position.set(-4.6, 18.2, 7.8);
    leftCornice.rotation.z = 0.49;
    courthouse.add(leftCornice);

    const rightUpper = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.52, 3.0), limestoneMat);
    rightUpper.position.set(2.0, 19.6, 7.8);
    rightUpper.rotation.z = -0.49;
    const rightLower = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.52, 3.0), limestoneMat);
    rightLower.position.set(6.8, 17.0, 7.8);
    rightLower.rotation.z = -0.49;
    courthouse.add(rightUpper, rightLower);
  }

  // Sculpted gray stone flanking reliefs inside pediment + bronze bezel + 10:04 Clock Dial
  [-2.6, 2.6].forEach((lx) => {
    const lion = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.6), slateRoofMat);
    lion.position.set(lx, 16.5, 9.1);
    courthouse.add(lion);
  });

  const clockBezel = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.55, 28), bronzeMat);
  clockBezel.rotation.x = Math.PI / 2;
  clockBezel.position.set(0, 17.6, 9.05);
  courthouse.add(clockBezel);

  const clock1985Mat = new THREE.MeshStandardMaterial({
    map: TEX.clock1985,
    roughness: 0.62,
    metalness: 0.08,
  });
  const clock1985Face = new THREE.Mesh(new THREE.CircleGeometry(1.42, 28), clock1985Mat);
  clock1985Face.position.set(0, 17.6, 9.35);
  courthouse.add(clock1985Face);

  // Completed Courthouse left & right brick wings with slate roofs & reflective glass windows
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(12.2, 12.2, 10.4), chBrickMat);
    wing.position.set(side * 14.0, 6.1, 0.4);
    wing.castShadow = true;
    wing.receiveShadow = true;
    courthouse.add(wing);

    const wingRoof = new THREE.Mesh(new THREE.BoxGeometry(12.8, 1.8, 11.0), slateRoofMat);
    wingRoof.position.set(side * 14.0, 13.0, 0.4);
    courthouse.add(wingRoof);

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.55, 10.8), limestoneMat);
    cornice.position.set(side * 14.0, 12.1, 0.4);
    courthouse.add(cornice);

    [10.2, 14.0, 17.8].forEach((wxLocal) => {
      const wx = wxLocal * side;
      [4.0, 8.6].forEach((wy) => {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.9, 0.25), limestoneMat);
        frame.position.set(wx, wy, 5.6);
        const pane = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.45, 0.3), glassDayMat);
        pane.position.set(wx, wy, 5.62);
        courthouse.add(frame, pane);
      });
    });
  });

  // Main slate pitched roof behind pediment
  const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(12.5, 4.4, 4), slateRoofMat);
  mainRoof.rotation.y = Math.PI / 4;
  mainRoof.scale.set(1.0, 1, 0.85);
  mainRoof.position.set(0, 17.6, 1.4);
  courthouse.add(mainRoof);

  // White flagpole in front-left of Courthouse steps with gently animated US Flag
  let flagMesh: THREE.Mesh;
  {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 12.5, 10), whitePaintMat);
    pole.position.set(-7.6, 6.25, 13.8);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), roadLineYMat);
    finial.position.set(-7.6, 12.6, 13.8);
    courthouse.add(pole, finial);

    const flagGeo = new THREE.PlaneGeometry(3.2, 2.0, 8, 1);
    flagGeo.translate(1.6, 0, 0);
    const flagMat = new THREE.MeshStandardMaterial({
      map: TEX.flagUS,
      roughness: 0.82,
      side: THREE.DoubleSide,
    });
    flagMesh = new THREE.Mesh(flagGeo, flagMat);
    flagMesh.position.set(-7.55, 11.2, 13.8);
    courthouse.add(flagMesh);
  }

  // =========================================================================
  // 4. 1985 MAIN STREET & TOWN SQUARE COMMERCIAL FACADES (PHOTOS 1 & 3)
  // =========================================================================

  function add1985Building(spec: BuildingSpec): void {
    const b = new THREE.Group();
    b.position.set(spec.x, 0, spec.z);
    if (spec.facing === -1) b.rotation.y = Math.PI;
    else if (spec.facing === 0) b.rotation.y = -Math.PI * 0.5;

    const wallMat = spec.brick ? wallBrickMat : wallPlainMat;
    const trimMat = trimSharedMat;
    const trimHex = spec.trimColor ?? 0xd2cec4;

    // Main building volume (local +X is storefront front)
    const bodyGeo = bakeVertexColor(new THREE.BoxGeometry(spec.d, spec.h, spec.w), spec.wallColor);
    const body = new THREE.Mesh(bodyGeo, wallMat);
    body.position.set(0, spec.h * 0.5, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    b.add(body);

    // Cornice / parapet cap
    const cornice = new THREE.Mesh(
      bakeVertexColor(new THREE.BoxGeometry(spec.d + 0.45, 0.48, spec.w + 0.4), trimHex),
      trimMat
    );
    cornice.position.set(0.15, spec.h + 0.15, 0);
    b.add(cornice);

    // Rooftop HVAC unit for authentic 1980s commercial roofs
    const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, 2.2), steelMat);
    hvac.position.set(-1.2, spec.h + 0.75, (spec.z % 2 === 0 ? 1 : -1) * 1.5);
    b.add(hvac);

    // Ground-floor recessed storefront glass & entrance door
    const shopH = 3.2;
    const shopW = spec.w * 0.82;
    const backing = new THREE.Mesh(new THREE.BoxGeometry(0.18, shopH, shopW), shopInteriorMat);
    backing.position.set(spec.d * 0.5 + 0.04, shopH * 0.5 + 0.18, 0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.08, shopH - 0.35, shopW - 0.3), glassDayMat);
    glass.position.set(spec.d * 0.5 + 0.1, shopH * 0.5 + 0.2, 0);
    const doorFrame = new THREE.Mesh(
      bakeVertexColor(new THREE.BoxGeometry(0.24, 2.55, 1.35), trimHex),
      trimMat
    );
    doorFrame.position.set(spec.d * 0.5 + 0.12, 1.45, 0);
    b.add(backing, glass, doorFrame);

    // Upper-story windows
    const stories = spec.stories ?? (spec.h > 7.2 ? 2 : 1);
    const winCount = Math.max(2, Math.floor(spec.w / 3.4));
    for (let st = 2; st <= stories; st++) {
      const wy = 4.6 + (st - 2) * 3.4;
      for (let wi = 0; wi < winCount; wi++) {
        const wz = -spec.w * 0.36 + (wi / Math.max(1, winCount - 1)) * (spec.w * 0.72);
        const wFrame = new THREE.Mesh(
          bakeVertexColor(new THREE.BoxGeometry(0.22, 1.9, 1.35), trimHex),
          trimMat
        );
        wFrame.position.set(spec.d * 0.5 + 0.08, wy, wz);
        const wGlass = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.55, 1.05), glassDayMat);
        wGlass.position.set(spec.d * 0.5 + 0.1, wy, wz);
        b.add(wFrame, wGlass);
      }
    }

    // Storefront awning or mansard shingle overhang
    if (spec.awning) {
      const depth = spec.awning.depth ?? 1.85;
      const awnGeo = new THREE.BoxGeometry(depth, spec.awning.mansard ? 1.15 : 0.24, spec.w * 0.9);
      let awnMat: THREE.MeshStandardMaterial;
      if (spec.awning.colorB) {
        const awnTex = createSignTexture({
          width: 512,
          height: 128,
          bg: spec.awning.colorA,
          stripeBg: { colorA: spec.awning.colorA, colorB: spec.awning.colorB, count: 16 },
          lines: [],
        });
        awnMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: awnTex,
          roughness: 0.85,
        });
      } else {
        _tmpColor.set(spec.awning.colorA);
        bakeVertexColor(awnGeo, _tmpColor.getHex());
        awnMat = awnSolidMat;
      }
      const awn = new THREE.Mesh(awnGeo, awnMat);
      awn.position.set(spec.d * 0.5 + depth * 0.45, spec.awning.mansard ? 3.85 : 3.45, 0);
      awn.rotation.z = spec.awning.mansard ? -0.36 : -0.26;
      b.add(awn);
    }

    // Main flat facade sign or rooftop marquee billboard
    if (spec.mainSign) {
      const ms = spec.mainSign;
      const sw = ms.w ?? spec.w * 0.78;
      const sh = ms.h ?? 1.45;
      const tex = createSignTexture({
        width: 512,
        height: 160,
        bg: ms.bg,
        border: ms.border ? { color: ms.border, width: 8 } : undefined,
        lines: ms.sub
          ? [
              { text: ms.text, color: ms.color, font: '900 54px "Arial Black", sans-serif', y: 60 },
              { text: ms.sub, color: ms.color, font: '700 28px sans-serif', y: 118 },
            ]
          : [{ text: ms.text, color: ms.color, font: '900 60px "Arial Black", sans-serif', y: 82 }],
      });
      const signMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 });
      const sy = ms.y ?? (ms.rooftop ? spec.h + sh * 0.5 + 0.35 : Math.min(spec.h - 0.8, 4.75));
      const board = new THREE.Mesh(
        bakeVertexColor(new THREE.BoxGeometry(0.24, sh, sw), trimHex),
        trimMat
      );
      board.position.set(spec.d * 0.5 + 0.18, sy, 0);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(sw - 0.1, sh - 0.1), signMat);
      face.rotation.y = Math.PI / 2;
      face.position.set(spec.d * 0.5 + 0.32, sy, 0);
      b.add(board, face);
    }

    // Projecting perpendicular blade sign (readable on both Z faces)
    if (spec.bladeSign) {
      const bs = spec.bladeSign;
      const bw = bs.w ?? 2.3;
      const bh = bs.h ?? 1.35;
      const tex = createSignTexture({
        width: 384,
        height: 224,
        bg: bs.bg,
        border: bs.border ? { color: bs.border, width: 10 } : undefined,
        lines: bs.sub
          ? [
              { text: bs.text, color: bs.color, font: '900 56px "Arial Black", sans-serif', y: 82 },
              { text: bs.sub, color: bs.color, font: '700 30px sans-serif', y: 152 },
            ]
          : [{ text: bs.text, color: bs.color, font: '900 62px "Arial Black", sans-serif', y: 114 }],
      });
      const bladeMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.58 });
      const by = bs.y ?? 5.1;
      const bz = bs.zOff ?? 0;
      const bx = spec.d * 0.5 + bw * 0.5 + 0.45;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.5, 0.1, 0.1), darkTrimMat);
      arm.position.set(spec.d * 0.5 + bw * 0.25, by + bh * 0.5 + 0.1, bz);
      const box = new THREE.Mesh(
        bakeVertexColor(new THREE.BoxGeometry(bw, bh, 0.24), trimHex),
        trimMat
      );
      box.position.set(bx, by, bz);
      const faceF = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.08, bh - 0.08), bladeMat);
      faceF.position.set(bx, by, bz + 0.12);
      const faceB = new THREE.Mesh(new THREE.PlaneGeometry(bw - 0.08, bh - 0.08), bladeMat);
      faceB.rotation.y = Math.PI;
      faceB.position.set(bx, by, bz - 0.12);
      b.add(arm, box, faceF, faceB);

      if (bs.starburst) {
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), starburstMat);
        star.position.set(bx, by + bh * 0.5 + 0.45, bz);
        b.add(star);
      }
    }

    // Secondary storefront banner (e.g., RE-ELECT MAYOR GOLDIE WILSON)
    if (spec.extraBanner) {
      const eb = spec.extraBanner;
      const tex = createSignTexture({
        width: 512,
        height: 192,
        bg: eb.bg,
        border: eb.border ? { color: eb.border, width: 10 } : undefined,
        lines: eb.sub
          ? [
              { text: eb.text, color: eb.color, font: '900 44px "Arial Black", sans-serif', y: 66 },
              { text: eb.sub, color: eb.color, font: '900 42px "Arial Black", sans-serif', y: 132 },
            ]
          : [{ text: eb.text, color: eb.color, font: '900 48px "Arial Black", sans-serif', y: 98 }],
      });
      const ebMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(eb.w, eb.h), ebMat);
      face.rotation.y = Math.PI / 2;
      face.position.set(spec.d * 0.5 + 0.22, eb.y, eb.zOff);
      b.add(face);
    }

    // Essex Theater octagonal corner turret cupola (Photo 3 #17)
    if (spec.turret) {
      const turret = new THREE.Mesh(
        bakeVertexColor(new THREE.CylinderGeometry(2.1, 2.1, 5.4, 8), spec.wallColor),
        wallMat
      );
      turret.position.set(spec.d * 0.42, spec.h + 1.2, spec.w * 0.4);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.3, 3.2, 8), slateRoofMat);
      spire.position.set(spec.d * 0.42, spec.h + 5.5, spec.w * 0.4);
      b.add(turret, spire);
    }

    // Town Theater stepped Art Deco tower + vertical teal fluted fins (Photo 3 #9)
    if (spec.artDecoTower) {
      const t1 = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4.2, 5.2), artDecoTowerMat);
      t1.position.set(spec.d * 0.35, spec.h + 2.1, 0);
      const t2 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.2, 3.2), artDecoTowerMat);
      t2.position.set(spec.d * 0.38, spec.h + 5.6, 0);
      b.add(t1, t2);
      [-0.8, 0, 0.8].forEach((fz) => {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6.8, 0.25), artDecoTealMat);
        fin.position.set(spec.d * 0.5 + 0.8, spec.h + 3.4, fz);
        b.add(fin);
      });
    }

    // 1985 Service Station cantilevered pump canopy & red fuel pumps (Photo 3 #19)
    if (spec.serviceCanopy) {
      const canopy = new THREE.Mesh(
        bakeVertexColor(new THREE.BoxGeometry(5.6, 0.48, 8.2), trimHex),
        trimMat
      );
      canopy.position.set(spec.d * 0.5 + 3.2, 4.1, 0);
      const trimRed = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.16, 8.3), redCurbMat);
      trimRed.position.set(spec.d * 0.5 + 3.2, 4.35, 0);
      b.add(canopy, trimRed);
      [-2.8, 2.8].forEach((pz) => {
        const col = new THREE.Mesh(
          bakeVertexColor(new THREE.CylinderGeometry(0.16, 0.16, 4.0, 10), trimHex),
          trimMat
        );
        col.position.set(spec.d * 0.5 + 5.2, 2.0, pz);
        b.add(col);
      });
      [-1.1, 1.1].forEach((pz) => {
        const pump = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.55, 0.55), redCurbMat);
        pump.position.set(spec.d * 0.5 + 3.2, 0.78, pz);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.35, 0.58), whitePaintMat);
        cap.position.set(spec.d * 0.5 + 3.2, 1.65, pz);
        b.add(pump, cap);
      });
    }

    group.add(b);
  }

  // --- LEFT MAIN STREET STRIP (facing +X, foreground to square) ---
  add1985Building({
    x: -25.4,
    z: -2,
    w: 13.0,
    h: 5.8,
    d: 10,
    facing: 1,
    wallColor: 0xb8cad8,
    trimColor: 0xa64234,
    awning: { colorA: '#4a3525', depth: 2.1, mansard: true },
    mainSign: { text: 'BONDS · LOANS', sub: '24 HR BAIL SERVICE', bg: '#7d3025', color: '#f5ebd4', w: 9.2, h: 1.35, y: 4.8 },
    bladeSign: { text: 'PAWN', sub: 'SHOP', bg: '#c95c2b', color: '#fdf2d6', border: '#27272a', w: 2.4, h: 1.45, y: 5.2, zOff: -3.2 },
    extraBanner: { text: 'LOANS', bg: '#dcdad2', color: '#b91c1c', border: '#1e3a8a', w: 2.1, h: 2.4, y: 1.8, zOff: 4.8 },
  });

  add1985Building({
    x: -25.8,
    z: -16,
    w: 13.0,
    h: 8.6,
    d: 10.5,
    facing: 1,
    stories: 2,
    brick: true,
    wallColor: 0xa88a70,
    awning: { colorA: '#2d5c3b', colorB: '#d8d4c8', depth: 1.9 },
    mainSign: { text: 'BOOKS & MAGAZINES', bg: '#4b2c2a', color: '#f5c28b', border: '#d8d4c8', w: 9.6, h: 1.6, rooftop: true },
    bladeSign: { text: 'BARBER', sub: 'SHOP', bg: '#9e7f5a', color: '#f8eedb', border: '#382a1e', w: 1.9, h: 2.4, y: 5.4, zOff: -4.2 },
  });

  add1985Building({
    x: -25.6,
    z: -31,
    w: 14.0,
    h: 8.4,
    d: 10.5,
    facing: 1,
    stories: 2,
    brick: true,
    wallColor: 0x997358,
    awning: { colorA: '#3d5e43', colorB: '#cfc9bc', depth: 1.8 },
    bladeSign: { text: 'MOTEL', sub: 'VACANCY', bg: '#8a2b25', color: '#f7d58b', border: '#60a5fa', w: 2.6, h: 1.5, y: 5.8, zOff: 2.0, starburst: true },
    extraBanner: {
      text: 'RE-ELECT MAYOR',
      sub: 'GOLDIE WILSON',
      bg: '#1e3a8a',
      color: '#f8fafc',
      border: '#dc2626',
      w: 4.2,
      h: 1.6,
      y: 2.7,
      zOff: -2.4,
    },
  });

  add1985Building({
    x: -26.0,
    z: -47,
    w: 14.5,
    h: 9.2,
    d: 11,
    facing: 1,
    stories: 2,
    wallColor: 0xc9beaa,
    trimColor: 0x6b6156,
    turret: true,
    mainSign: { text: 'ESSEX', sub: 'CATTLE QUEEN OF MONTANA', bg: '#d4cab8', color: '#b91c1c', border: '#7f1d1d', w: 9.5, h: 1.85, y: 5.2 },
  });

  add1985Building({
    x: -25.5,
    z: -60,
    w: 11.5,
    h: 5.6,
    d: 10,
    facing: 1,
    wallColor: 0xaac4b0,
    trimColor: 0xd8d4c8,
    awning: { colorA: '#b91c1c', colorB: '#e2dfd5', depth: 1.9 },
    mainSign: { text: "HOLT'S DINER", bg: '#d8d4c8', color: '#b91c1c', border: '#3f5e4b', w: 8.6, h: 1.45, rooftop: true },
  });

  // --- RIGHT MAIN STREET STRIP (facing -X, foreground to square) ---
  add1985Building({
    x: 25.4,
    z: -8,
    w: 15.0,
    h: 5.8,
    d: 10.5,
    facing: -1,
    wallColor: 0x9ec4a6,
    trimColor: 0xdcdad2,
    mainSign: { text: 'STATLER MOTORS', sub: 'TOYOTA · 1985', bg: '#dcdad2', color: '#b91c1c', border: '#365543', w: 11.6, h: 1.75, rooftop: true },
  });

  add1985Building({
    x: 25.8,
    z: -25,
    w: 15.0,
    h: 8.8,
    d: 11,
    facing: -1,
    stories: 2,
    brick: true,
    wallColor: 0x946b4f,
    trimColor: 0x4ca6a8,
    mainSign: { text: "LOU'S AEROBICS · ROY'S RECORDS", bg: '#2f8a90', color: '#f8fafc', border: '#d8d4c8', w: 12.2, h: 1.4, y: 3.9 },
    bladeSign: { text: "LOU'S", sub: 'FITNESS', bg: '#257075', color: '#fde68a', border: '#d8d4c8', w: 2.0, h: 2.2, y: 6.2, zOff: -5.4 },
  });

  add1985Building({
    x: 25.6,
    z: -42,
    w: 14.0,
    h: 7.4,
    d: 10.5,
    facing: -1,
    stories: 2,
    brick: true,
    wallColor: 0x8f5644,
    trimColor: 0xd2cec4,
    awning: { colorA: '#3e3a36', depth: 1.5, mansard: true },
    mainSign: { text: 'WESTERN AUTO', sub: "RUTH'S FROCK SHOP", bg: '#991b1b', color: '#f8fafc', border: '#d8d4c8', w: 10.5, h: 1.5, y: 4.9 },
  });

  add1985Building({
    x: 26.0,
    z: -58,
    w: 14.0,
    h: 7.0,
    d: 11,
    facing: -1,
    wallColor: 0xd1b983,
    trimColor: 0x3b8a6b,
    artDecoTower: true,
    mainSign: { text: 'TOWN', sub: 'THEATER · 1985', bg: '#274f40', color: '#f5d08a', border: '#d8d4c8', w: 9.8, h: 1.75, y: 4.8 },
    bladeSign: { text: 'TOWN', sub: 'CINEMA', bg: '#3b8a6b', color: '#fef3c7', border: '#27272a', w: 2.4, h: 1.5, y: 6.4, zOff: 2.6 },
  });

  // --- TOWN SQUARE PERIMETER FLANKS (framing Courthouse Park) ---
  // Left Square Flank (x = -54, facing +X)
  add1985Building({
    x: -54,
    z: -78,
    w: 14,
    h: 9.2,
    d: 10,
    facing: 1,
    stories: 2,
    brick: true,
    wallColor: 0xa68362,
    mainSign: { text: 'SHERWIN WILLIAMS', bg: '#6794b8', color: '#f8fafc', w: 10, h: 1.3, y: 4.5 },
  });
  add1985Building({
    x: -54,
    z: -97,
    w: 16,
    h: 11.4,
    d: 11,
    facing: 1,
    stories: 3,
    wallColor: 0xc9c6be,
    trimColor: 0x3f8f8f,
    awning: { colorA: '#2d7a7a', depth: 1.8 },
    mainSign: { text: 'BANK OF AMERICA', bg: '#c9c6be', color: '#1e3a8a', border: '#2d7a7a', w: 12.2, h: 1.5, y: 4.8 },
  });
  add1985Building({
    x: -54,
    z: -116,
    w: 14,
    h: 8.6,
    d: 10,
    facing: 1,
    stories: 2,
    brick: true,
    wallColor: 0x8f5848,
    mainSign: { text: 'HILL VALLEY STATIONERS', bg: '#8a2b25', color: '#f8fafc', w: 10.2, h: 1.35, y: 4.6 },
  });

  // Right Square Flank (x = +54, facing -X)
  add1985Building({
    x: 54,
    z: -78,
    w: 14,
    h: 8.8,
    d: 10,
    facing: -1,
    stories: 2,
    brick: true,
    wallColor: 0xa47b5c,
    mainSign: { text: 'CHRONAL TRAVEL', bg: '#7c4d3a', color: '#fde68a', w: 10, h: 1.3, y: 4.5 },
  });
  add1985Building({
    x: 54,
    z: -97,
    w: 16,
    h: 6.4,
    d: 10,
    facing: -1,
    wallColor: 0xc9c2b2,
    serviceCanopy: true,
    mainSign: { text: 'TEXACO · SERVICE', bg: '#dcdad2', color: '#b91c1c', border: '#18181b', w: 10.6, h: 1.35, y: 5.3 },
  });
  add1985Building({
    x: 54,
    z: -116,
    w: 14,
    h: 8.8,
    d: 10,
    facing: -1,
    stories: 2,
    brick: true,
    wallColor: 0x9c8672,
    mainSign: { text: 'SCHWINN CYCLERY', bg: '#3f5e4b', color: '#f8fafc', w: 10.2, h: 1.35, y: 4.6 },
  });

  // Rear residential/civic background blocks behind Courthouse avenue
  [-44, -22, 22, 44].forEach((rx, idx) => {
    add1985Building({
      x: rx,
      z: -156,
      w: 16,
      h: 7.5 + (idx % 2) * 2.2,
      d: 10,
      facing: 0,
      stories: 2,
      brick: idx % 2 === 0,
      wallColor: idx % 2 === 0 ? 0x997058 : 0xbdb7a9,
    });
  });

  // Soft rolling wooded California foothills behind Hill Valley
  [
    { x: -135, z: -240, rx: 95, ry: 38, col: 0x526d4e },
    { x: 135, z: -245, rx: 95, ry: 42, col: 0x4c6749 },
    { x: 0, z: -275, rx: 145, ry: 48, col: 0x5c775c },
  ].forEach((hill) => {
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshStandardMaterial({ color: hill.col, roughness: 0.96, metalness: 0 })
    );
    mound.scale.set(hill.rx, hill.ry, 55);
    mound.position.set(hill.x, -4, hill.z);
    group.add(mound);
  });

  // =========================================================================
  // 5. 1985 STREET FURNITURE, US 8 / US 395 SIGNS, METERS & UTILITY POLES
  // =========================================================================

  // Iconic US 8 / US 395 / NO STOPPING / BUS sign assembly (front-right curb, Photo 1)
  {
    const postGroup = new THREE.Group();
    postGroup.position.set(13.2, 0.24, -10.0);

    [-0.9, 0.9].forEach((px) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 5.4, 8), steelMat);
      p.position.set(px, 2.7, 0);
      postGroup.add(p);
    });
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.08), steelMat);
    crossbar.position.set(0, 4.9, 0);
    postGroup.add(crossbar);

    const hwMat = new THREE.MeshStandardMaterial({
      map: TEX.highwaySign1985,
      transparent: true,
      alphaTest: 0.35,
      roughness: 0.65,
      side: THREE.DoubleSide,
    });
    const hwBoard = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.0), hwMat);
    hwBoard.position.set(0, 3.35, 0.08);
    postGroup.add(hwBoard);
    group.add(postGroup);
  }

  // Instanced 1980s parking meters along both curbs (x = ±12.55)
  {
    const meterZ: number[] = [];
    for (let z = 14; z >= -54; z -= 7.5) {
      meterZ.push(z);
    }
    const count = meterZ.length * 2;
    const mPosts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.06, 1.15, 8), steelMat, count);
    const mHeads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 0.28, 0.14), bronzeMat, count);
    let idx = 0;
    for (const z of meterZ) {
      for (const side of [-1, 1]) {
        const mx = side * 12.55;
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.position.set(mx, 0.81, z);
        dummy.updateMatrix();
        mPosts.setMatrixAt(idx, dummy.matrix);
        dummy.position.set(mx, 1.48, z);
        dummy.updateMatrix();
        mHeads.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    }
    group.add(mPosts, mHeads);
  }

  // Wooden utility poles + longitudinal wires (strictly along sidewalks x = ±14.8, never crossing center!)
  {
    const poleZs = [16, -12, -40, -64];
    const poleCount = poleZs.length * 2;
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.18, 10.5, 8), woodPoleMat, poleCount);
    const xArms = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 0.14, 0.14), woodPoleMat, poleCount);
    let idx = 0;
    for (const z of poleZs) {
      for (const side of [-1, 1]) {
        const px = side * 14.8;
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.position.set(px, 5.4, z);
        dummy.updateMatrix();
        poles.setMatrixAt(idx, dummy.matrix);
        dummy.position.set(px, 10.1, z);
        dummy.updateMatrix();
        xArms.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    }
    group.add(poles, xArms);

    // Longitudinal wires along each sidewalk
    [-1, 1].forEach((side) => {
      [-0.85, 0.85].forEach((wxOff) => {
        const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 82, 5), wireMat);
        wire.rotation.x = Math.PI / 2;
        wire.position.set(side * 14.8 + wxOff, 10.0, -24);
        group.add(wire);
      });
    });
  }

  // 1980s aluminum cobra-head streetlamps alternating along curbs (daytime unlit)
  {
    const lampZs = [22, -4, -30, -56];
    const n = lampZs.length * 2;
    const lPoles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.13, 8.6, 8), steelMat, n);
    const lArms = new THREE.InstancedMesh(new THREE.BoxGeometry(2.1, 0.1, 0.1), steelMat, n);
    const lHeads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.75, 0.16, 0.34), steelMat, n);
    let idx = 0;
    for (const z of lampZs) {
      for (const side of [-1, 1]) {
        const lx = side * 13.2;
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.position.set(lx, 4.5, z);
        dummy.updateMatrix();
        lPoles.setMatrixAt(idx, dummy.matrix);
        dummy.position.set(lx - side * 1.0, 8.75, z);
        dummy.updateMatrix();
        lArms.setMatrixAt(idx, dummy.matrix);
        dummy.position.set(lx - side * 1.9, 8.68, z);
        dummy.updateMatrix();
        lHeads.setMatrixAt(idx, dummy.matrix);
        idx++;
      }
    }
    group.add(lPoles, lArms, lHeads);
  }

  // Sidewalk props: yellow California fire hydrants & blue 1985 payphone booth
  const hydrantMat = new THREE.MeshStandardMaterial({ color: 0xd4a428, roughness: 0.52, metalness: 0.2 });
  [
    { x: -12.8, z: 3 },
    { x: 12.8, z: -20 },
    { x: -12.8, z: -48 },
  ].forEach((hp) => {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.72, 10), hydrantMat);
    body.position.set(hp.x, 0.6, hp.z);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), hydrantMat);
    cap.position.set(hp.x, 0.96, hp.z);
    group.add(body, cap);
  });

  // Blue 1985 phone booth outside Motel
  {
    const booth = new THREE.Group();
    booth.position.set(-18.2, 0.24, -27);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5, metalness: 0.3 });
    const shell = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.25, 1.05), frameMat);
    shell.position.y = 1.125;
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.5, 0.82), glassDayMat);
    glass.position.y = 1.25;
    booth.add(shell, glass);
    group.add(booth);
  }

  // =========================================================================
  // 6. 1985 VEHICLES (PARKED + SLOW ANIMATED AMBIENT TRAFFIC, PHOTO 1)
  // =========================================================================

  function create1985Car(style: CarStyle, bodyColor: number): THREE.Group {
    const car = new THREE.Group();
    const paintMat = carPaintSharedMat;

    const addWheel = (wx: number, wy: number, wz: number, r = 0.36, w = 0.22): void => {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(wx, wy, wz);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.02, 10), rimMat);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(wx, wy, wz);
      car.add(tire, rim);
    };

    if (style === 'jeep_cj7') {
      // Iconic open-top dark blue Jeep CJ-7 (Photo 1)
      const tub = new THREE.Mesh(bakeVertexColor(new THREE.BoxGeometry(1.72, 0.68, 3.65), bodyColor), paintMat);
      tub.position.set(0, 0.72, 0);
      tub.castShadow = true;
      const hood = new THREE.Mesh(bakeVertexColor(new THREE.BoxGeometry(1.6, 0.38, 1.35), bodyColor), paintMat);
      hood.position.set(0, 1.08, 1.12);
      const grille = new THREE.Mesh(bakeVertexColor(new THREE.BoxGeometry(1.42, 0.5, 0.1), bodyColor), paintMat);
      grille.position.set(0, 0.96, 1.82);

      // Red interior seats + black rollbar + tilted windshield frame
      [-0.4, 0.4].forEach((sx) => {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 0.55), redSeatSharedMat);
        seat.position.set(sx, 1.15, -0.2);
        car.add(seat);
      });
      const wsFrame = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.64, 0.08), darkTrimMat);
      wsFrame.position.set(0, 1.46, 0.42);
      wsFrame.rotation.x = -0.24;
      const wsGlass = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.48, 0.1), glassDayMat);
      wsGlass.position.set(0, 1.46, 0.42);
      wsGlass.rotation.x = -0.24;
      car.add(wsFrame, wsGlass);

      // Tubular rollbar hoop
      [-0.72, 0.72].forEach((rx) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), darkTrimMat);
        post.position.set(rx, 1.48, -0.55);
        car.add(post);
      });
      const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8), darkTrimMat);
      topBar.rotation.z = Math.PI / 2;
      topBar.position.set(0, 1.92, -0.55);
      car.add(topBar);

      // Black fender flares + bumpers + rear spare tire
      [-0.88, 0.88].forEach((fx) => {
        [-1.18, 1.18].forEach((fz) => {
          const flare = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.85), darkTrimMat);
          flare.position.set(fx, 0.88, fz);
          car.add(flare);
        });
      });
      const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 14), tireMat);
      spare.rotation.x = Math.PI / 2;
      spare.position.set(0, 0.88, -1.94);
      car.add(tub, hood, grille, spare);

      addWheel(-0.92, 0.4, 1.18, 0.4, 0.26);
      addWheel(0.92, 0.4, 1.18, 0.4, 0.26);
      addWheel(-0.92, 0.4, -1.18, 0.4, 0.26);
      addWheel(0.92, 0.4, -1.18, 0.4, 0.26);
    } else if (style === 'van_80s') {
      const body = new THREE.Mesh(bakeVertexColor(new THREE.BoxGeometry(1.94, 1.42, 4.55), bodyColor), paintMat);
      body.position.set(0, 1.04, 0);
      body.castShadow = true;
      const winBand = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.56, 3.9), glassDayMat);
      winBand.position.set(0, 1.38, 0.12);
      const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.2, 0.14), chromeMat);
      bumperF.position.set(0, 0.44, 2.3);
      const bumperR = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.2, 0.14), chromeMat);
      bumperR.position.set(0, 0.44, -2.3);
      car.add(body, winBand, bumperF, bumperR);
      addWheel(-0.95, 0.38, 1.38);
      addWheel(0.95, 0.38, 1.38);
      addWheel(-0.95, 0.38, -1.38);
      addWheel(0.95, 0.38, -1.38);
    } else if (style === 'hatchback_80s') {
      const lower = new THREE.Mesh(bakeVertexColor(new THREE.BoxGeometry(1.74, 0.62, 3.85), bodyColor), paintMat);
      lower.position.set(0, 0.62, 0);
      lower.castShadow = true;
      const cabin = new THREE.Mesh(bakeVertexColor(new THREE.BoxGeometry(1.56, 0.54, 2.15), bodyColor), paintMat);
      cabin.position.set(0, 1.16, -0.45);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.42, 1.98), glassDayMat);
      glass.position.set(0, 1.16, -0.45);
      const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.16, 0.12), darkTrimMat);
      bumperF.position.set(0, 0.42, 1.95);
      const bumperR = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.16, 0.12), darkTrimMat);
      bumperR.position.set(0, 0.42, -1.95);
      car.add(lower, cabin, glass, bumperF, bumperR);
      addWheel(-0.84, 0.34, 1.2);
      addWheel(0.84, 0.34, 1.2);
      addWheel(-0.84, 0.34, -1.2);
      addWheel(0.84, 0.34, -1.2);
    } else {
      // Classic boxy 1980s sedan / wedge coupe
      const lower = new THREE.Mesh(bakeVertexColor(new THREE.BoxGeometry(1.84, 0.64, 4.45), bodyColor), paintMat);
      lower.position.set(0, 0.64, 0);
      lower.castShadow = true;
      const cabin = new THREE.Mesh(bakeVertexColor(new THREE.BoxGeometry(1.62, 0.52, 2.05), bodyColor), paintMat);
      cabin.position.set(0, 1.18, -0.15);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.4, 1.88), glassDayMat);
      glass.position.set(0, 1.18, -0.15);
      const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.18, 0.14), chromeMat);
      bumperF.position.set(0, 0.42, 2.24);
      const bumperR = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.18, 0.14), chromeMat);
      bumperR.position.set(0, 0.42, -2.24);
      car.add(lower, cabin, glass, bumperF, bumperR);
      addWheel(-0.9, 0.35, 1.36);
      addWheel(0.9, 0.35, 1.36);
      addWheel(-0.9, 0.35, -1.36);
      addWheel(0.9, 0.35, -1.36);
    }

    // Headlights (+Z front) & taillights (-Z rear)
    [-0.56, 0.56].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), headlightMat);
      hl.position.set(lx, 0.72, style === 'jeep_cj7' ? 1.85 : style === 'van_80s' ? 2.28 : style === 'hatchback_80s' ? 1.93 : 2.23);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.06), taillightMat);
      tl.position.set(lx, 0.72, style === 'jeep_cj7' ? -1.84 : style === 'van_80s' ? -2.28 : style === 'hatchback_80s' ? -1.93 : -2.23);
      car.add(hl, tl);
    });

    return car;
  }

  // Parked 1985 vehicles along Main Street curbs (|x| = 9.9, keeping center + Act I liftoff clear!)
  const parkedSpecs: Array<{ style: CarStyle; color: number; x: number; z: number; ry: number }> = [
    { style: 'sedan_80s', color: 0xd6cbb2, x: -9.9, z: -2.0, ry: Math.PI }, // Cream GM coupe outside Bonds/Loans (Photo 1)
    { style: 'hatchback_80s', color: 0x6b7c8e, x: -9.9, z: -15.5, ry: Math.PI },
    { style: 'sedan_80s', color: 0x7d4c3b, x: -9.9, z: -31.0, ry: Math.PI },
    { style: 'van_80s', color: 0xc2bcb0, x: -9.9, z: -48.0, ry: Math.PI },
    { style: 'sedan_80s', color: 0x5c725a, x: 9.9, z: -10.5, ry: 0 }, // Statler Motors curb
    { style: 'hatchback_80s', color: 0xc49c48, x: 9.9, z: -24.5, ry: 0 },
    { style: 'sedan_80s', color: 0x8b95a1, x: 9.9, z: -40.0, ry: 0 },
    { style: 'sedan_80s', color: 0x7a2b2b, x: 9.9, z: -53.0, ry: 0 },
    { style: 'sedan_80s', color: 0xd4cfc2, x: -24.5, z: -86.0, ry: Math.PI }, // Bank of America curb
    { style: 'van_80s', color: 0x486280, x: 43.0, z: -96.0, ry: -Math.PI * 0.5 }, // Service Station bay
  ];

  for (const ps of parkedSpecs) {
    const c = create1985Car(ps.style, ps.color);
    c.position.set(ps.x, 0, ps.z);
    c.rotation.y = ps.ry;
    group.add(c);
  }

  // Slow Animated Ambient 1985 Traffic (5 vehicles, zero allocations in update)
  const trafficCars: TrafficCar[] = [];
  const spawnTraffic = (
    style: CarStyle,
    color: number,
    axis: 'z' | 'x',
    pos: number,
    laneCoord: number,
    speed: number,
    minBound: number,
    maxBound: number
  ): void => {
    const mesh = create1985Car(style, color);
    optimizeStaticSubtree(mesh);
    if (axis === 'z') {
      mesh.position.set(laneCoord, 0, pos);
      mesh.rotation.y = speed >= 0 ? 0 : Math.PI;
    } else {
      mesh.position.set(pos, 0, laneCoord);
      mesh.rotation.y = speed >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    }
    group.add(mesh);
    trafficCars.push({ mesh, axis, pos, laneCoord, speed, minBound, maxBound });
  };

  // Start left-lane Jeep at z = -18 (well clear of Act I liftoff at (-5, 0.9, -2))
  spawnTraffic('jeep_cj7', 0x28478a, 'z', -18, -6.8, -5.6, -62, 24);
  spawnTraffic('hatchback_80s', 0x7f2629, 'z', -46, -6.8, -5.6, -62, 24);
  spawnTraffic('sedan_80s', 0x9aa6b4, 'z', -36, 6.8, 5.2, -62, 24);
  // Cross-traffic on Town Square front avenue in front of Courthouse Park
  spawnTraffic('van_80s', 0xd6d4cc, 'x', -24, -67.0, 5.4, -56, 56);
  spawnTraffic('sedan_80s', 0xc8b99a, 'x', 22, -70.8, -5.0, -56, 56);

  // Batch all static 1985 meshes by material/shadow flags while keeping animated flag & traffic intact
  const skipStatic = new Set<THREE.Object3D>([flagMesh]);
  for (let i = 0; i < trafficCars.length; i++) {
    skipStatic.add(trafficCars[i].mesh);
  }
  optimizeStaticSubtree(group, skipStatic);

  return {
    group,
    update(dt: number, t: number): void {
      // Gently wave the Courthouse US flag
      flagMesh.rotation.y = Math.sin(t * 2.4) * 0.14;

      // Advance ambient 1985 traffic along lanes without any allocations
      for (let i = 0; i < trafficCars.length; i++) {
        const tc = trafficCars[i];
        const span = tc.maxBound - tc.minBound;
        tc.pos += tc.speed * dt;
        if (tc.pos < tc.minBound) tc.pos += span;
        else if (tc.pos > tc.maxBound) tc.pos -= span;

        if (tc.axis === 'z') {
          tc.mesh.position.z = tc.pos;
        } else {
          tc.mesh.position.x = tc.pos;
        }
      }
    },
  };
}
