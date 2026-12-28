import * as THREE from 'three';
import { U } from '../../core/math';
import { bakeVertexColor, optimizeStaticSubtree } from '../mergeStatic';
import { TEX } from '../textures';

export interface EraLandscape {
  group: THREE.Group;
  update?: (dt: number, t: number) => void;
}

interface DustSprite {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  speed: number;
  phase: number;
  range: number;
}

/**
 * Hill Valley 1885 (Old West) 3D Landscape:
 * - Red sandstone Monument Valley mesas & spire buttes + pine-covered foothills
 * - Unfinished 1885 Courthouse wrapped in dense 3D timber scaffolding & crane jib
 * - Giant 1885 Roman-numeral dedication clock on wooden easel stage
 * - Frontier wooden Main Street (Saloon, Hotel, General Store, Forge, Livery, Water Tower, Corral)
 * - Covered Conestoga wagon, settler camp tents, stacked timber, and sagebrush desert
 * - Timber railway trestle viaduct spanning the rear canyon
 * - Zero additional THREE.*Light instances (respects constant 5-light budget)
 */
export function createWestern1885Landscape(): EraLandscape {
  const group = new THREE.Group();
  const dummy = new THREE.Object3D();

  // Shared PBR Materials
  const desertMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: TEX.desertGround,
    roughness: 0.94,
    metalness: 0,
  });
  const dirtRoadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: TEX.dirtRoad,
    roughness: 0.92,
    metalness: 0,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xc29a76,
    map: TEX.woodPlanks,
    roughness: 0.86,
    metalness: 0.02,
  });
  const woodTintedMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: TEX.woodPlanks,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.02,
  });
  const woodDarkMat = new THREE.MeshStandardMaterial({
    color: 0x5c3c24,
    map: TEX.woodPlanks,
    roughness: 0.88,
    metalness: 0.02,
  });
  const scaffoldMat = new THREE.MeshStandardMaterial({
    color: 0xc49a64,
    roughness: 0.84,
    metalness: 0.02,
  });
  const shingleMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a1e,
    roughness: 0.9,
    metalness: 0.02,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: TEX.brickWall,
    roughness: 0.88,
    metalness: 0.02,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xb5a695,
    roughness: 0.86,
    metalness: 0.04,
  });
  const canvasMat = new THREE.MeshStandardMaterial({
    color: 0xdccdb4,
    roughness: 0.92,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2a2623,
    roughness: 0.58,
    metalness: 0.65,
  });
  const rockMainMat = new THREE.MeshStandardMaterial({
    color: 0xa44d32,
    roughness: 0.93,
    metalness: 0.02,
  });
  const rockDarkMat = new THREE.MeshStandardMaterial({
    color: 0x863b25,
    roughness: 0.94,
    metalness: 0.02,
  });
  const rockTalusMat = new THREE.MeshStandardMaterial({
    color: 0xb96441,
    roughness: 0.95,
    metalness: 0.01,
  });
  const hillMat = new THREE.MeshStandardMaterial({
    color: 0x7b5638,
    roughness: 0.94,
    metalness: 0,
  });
  const pineBarkMat = new THREE.MeshStandardMaterial({
    color: 0x4b3322,
    roughness: 0.92,
  });
  const pineFoliageMat = new THREE.MeshStandardMaterial({
    color: 0x2d4026,
    roughness: 0.9,
  });
  const sageMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
  });
  const warmWinMat = new THREE.MeshStandardMaterial({
    color: 0xffcf87,
    emissive: 0xffa238,
    emissiveIntensity: 0.72,
    roughness: 0.4,
  });
  const lanternMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xffb44c).multiplyScalar(1.15),
    toneMapped: false,
  });
  const darkVoidMat = new THREE.MeshStandardMaterial({
    color: 0x1e1511,
    roughness: 0.95,
  });

  // =========================================================================
  // 1. RED DESERT PLAIN & WAGON-RUT DIRT MAIN STREET
  // =========================================================================

  const desert = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), desertMat);
  desert.rotation.x = -Math.PI / 2;
  desert.position.set(0, -0.05, -320);
  desert.receiveShadow = true;
  group.add(desert);

  const mainStreet = new THREE.Mesh(new THREE.PlaneGeometry(24, 175), dirtRoadMat);
  mainStreet.rotation.x = -Math.PI / 2;
  mainStreet.position.set(0, 0.01, -42);
  mainStreet.receiveShadow = true;
  group.add(mainStreet);

  const square = new THREE.Mesh(new THREE.CircleGeometry(28, 28), dirtRoadMat);
  square.rotation.x = -Math.PI / 2;
  square.position.set(0, 0.015, -104);
  square.receiveShadow = true;
  group.add(square);

  // Subtle side dirt tracks branching off Main Street
  [-1, 1].forEach((side) => {
    const track = new THREE.Mesh(new THREE.PlaneGeometry(36, 9), dirtRoadMat);
    track.rotation.x = -Math.PI / 2;
    track.rotation.z = side * 0.14;
    track.position.set(side * 28, 0.008, -28);
    track.receiveShadow = true;
    group.add(track);
  });

  // =========================================================================
  // 2. HERO CENTERPIECE — UNFINISHED 1885 COURTHOUSE UNDER CONSTRUCTION
  // =========================================================================

  const courthouse = new THREE.Group();
  courthouse.position.set(0, 0, -116);

  // Front stone staircase steps
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(15.2 - s * 0.4, 0.34, 4.4 - s * 0.65),
      stoneMat
    );
    step.position.set(0, 0.17 + s * 0.34, 10.6 - s * 0.32);
    step.receiveShadow = true;
    courthouse.add(step);
  }

  // Central portico block & recessed doorway
  const centerCore = new THREE.Mesh(new THREE.BoxGeometry(15.6, 13.2, 11.4), brickMat);
  centerCore.position.set(0, 8.2, 1.4);
  centerCore.castShadow = true;
  centerCore.receiveShadow = true;
  courthouse.add(centerCore);

  const porticoEntry = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.8, 0.4), darkVoidMat);
  porticoEntry.position.set(0, 4.6, 7.1);
  courthouse.add(porticoEntry);

  // 4 Classical limestone columns across portico
  [-5.6, -2.1, 2.1, 5.6].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.64, 11.4, 14), stoneMat);
    col.position.set(cx, 7.3, 8.4);
    col.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.5), stoneMat);
    cap.position.set(cx, 13.1, 8.4);
    courthouse.add(col, cap);
  });

  const entablature = new THREE.Mesh(new THREE.BoxGeometry(16.6, 1.4, 3.6), stoneMat);
  entablature.position.set(0, 14.0, 7.2);
  courthouse.add(entablature);

  // Extruded triangular pediment gable with hollow circular clock hole
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-8.8, 0);
  pedShape.lineTo(8.8, 0);
  pedShape.lineTo(0, 4.6);
  pedShape.closePath();

  const clockHole = new THREE.Path();
  clockHole.absarc(0, 1.85, 1.22, 0, Math.PI * 2, true);
  pedShape.holes.push(clockHole);

  const pedGeo = new THREE.ExtrudeGeometry(pedShape, {
    depth: 2.2,
    bevelEnabled: false,
  });
  pedGeo.translate(0, 0, -1.1);
  const pediment = new THREE.Mesh(pedGeo, brickMat);
  pediment.position.set(0, 14.7, 7.5);
  pediment.castShadow = true;
  courthouse.add(pediment);

  // Dark backing behind the hollow clock hole & slanted pediment cornice boards
  const holeVoid = new THREE.Mesh(new THREE.CircleGeometry(1.25, 20), darkVoidMat);
  holeVoid.position.set(0, 16.55, 6.5);
  courthouse.add(holeVoid);

  [-1, 1].forEach((s) => {
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.45, 2.8), woodDarkMat);
    cornice.position.set(s * 4.4, 17.0, 7.5);
    cornice.rotation.z = s * -0.48;
    courthouse.add(cornice);

    // Unfinished side brick wings + open window voids + exposed roof rafters
    const wing = new THREE.Mesh(new THREE.BoxGeometry(11.6, 10.8, 9.6), brickMat);
    wing.position.set(s * 13.4, 5.4, 0.2);
    wing.castShadow = true;
    wing.receiveShadow = true;
    courthouse.add(wing);

    [-16.4, -10.4].forEach((wxLocal) => {
      const wx = wxLocal * -s;
      [3.4, 7.8].forEach((wy) => {
        const winHole = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.7, 0.4), darkVoidMat);
        winHole.position.set(wx, wy, 5.05);
        courthouse.add(winHole);
      });
    });

    for (let r = 0; r < 6; r++) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 10.4), woodDarkMat);
      rafter.position.set(s * (9.0 + r * 1.85), 11.1, 0.2);
      courthouse.add(rafter);
    }
  });

  // Angled wooden construction crane jib rising above the pediment
  const craneMast = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.5, 0.45), woodDarkMat);
  craneMast.position.set(-4.2, 18.2, 7.0);
  const craneBoom = new THREE.Mesh(new THREE.BoxGeometry(0.34, 8.5, 0.34), woodDarkMat);
  craneBoom.position.set(-1.6, 20.4, 7.0);
  craneBoom.rotation.z = -0.68;
  courthouse.add(craneMast, craneBoom);

  // Dense 3D Timber Scaffolding wrapping the Courthouse (InstancedMesh)
  const scafMatrices: THREE.Matrix4[] = [];
  const pushBeam = (
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rx = 0,
    ry = 0,
    rz = 0
  ): void => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(rx, ry, rz);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    scafMatrices.push(dummy.matrix.clone());
  };

  // Front portico scaffold towers (3 tiers)
  const porticoZ = [9.5, 11.1];
  for (let px = -7.6; px <= 7.7; px += 2.53) {
    porticoZ.forEach((pz) => pushBeam(px, 7.2, pz, 0.22, 14.4, 0.22));
  }
  [3.6, 7.4, 11.2, 14.2].forEach((py) => {
    pushBeam(0, py, 11.1, 15.6, 0.2, 0.2);
    pushBeam(0, py, 9.5, 15.6, 0.2, 0.2);
    pushBeam(0, py + 0.14, 10.3, 15.6, 0.12, 1.55); // Plank walk deck
    for (let px = -7.6; px <= 7.7; px += 2.53) {
      pushBeam(px, py, 10.3, 0.18, 0.18, 1.75);
    }
  });
  // Diagonal X-bracing across portico front
  [-5.1, 0, 5.1].forEach((bx) => {
    [5.5, 9.3, 12.7].forEach((by) => {
      pushBeam(bx, by, 11.22, 0.14, 5.2, 0.14, 0, 0, 0.68);
      pushBeam(bx, by, 11.22, 0.14, 5.2, 0.14, 0, 0, -0.68);
    });
  });

  // Wing scaffolding towers (left & right)
  [-1, 1].forEach((side) => {
    const startX = side > 0 ? 8.2 : -19.2;
    const endX = side > 0 ? 19.2 : -8.2;
    for (let wx = startX; wx <= endX + 0.01; wx += 2.75) {
      pushBeam(wx, 5.7, 5.8, 0.2, 11.4, 0.2);
      pushBeam(wx, 5.7, 7.2, 0.2, 11.4, 0.2);
    }
    const midX = side * 13.7;
    [3.2, 6.8, 10.2].forEach((wy) => {
      pushBeam(midX, wy, 7.2, 11.4, 0.18, 0.18);
      pushBeam(midX, wy + 0.12, 6.5, 11.4, 0.1, 1.35);
    });
    [5.0, 8.5].forEach((wy) => {
      pushBeam(midX - 2.6, wy, 7.3, 0.13, 5.0, 0.13, 0, 0, 0.72);
      pushBeam(midX + 2.6, wy, 7.3, 0.13, 5.0, 0.13, 0, 0, -0.72);
    });
  });

  const scafInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), scaffoldMat, scafMatrices.length);
  scafMatrices.forEach((m, i) => scafInst.setMatrixAt(i, m));
  courthouse.add(scafInst);

  // Construction material piles at base (bricks, lumber, barrels)
  [-14, 13.5].forEach((bx) => {
    const brickPallet = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 2.0), brickMat);
    brickPallet.position.set(bx, 0.65, 9.8);
    const lumberPile = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 1.6), scaffoldMat);
    lumberPile.position.set(bx + (bx > 0 ? -4.2 : 4.2), 0.45, 11.2);
    courthouse.add(brickPallet, lumberPile);
  });

  group.add(courthouse);

  // =========================================================================
  // 3. GIANT 1885 ROMAN-NUMERAL CLOCK DEDICATION STAND (x = 0, z = -92)
  // =========================================================================

  const clockStand = new THREE.Group();
  clockStand.position.set(0, 0, -92);

  const stageDeck = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.0, 5.2), woodDarkMat);
  stageDeck.position.set(0, 0.5, 0);
  stageDeck.receiveShadow = true;
  clockStand.add(stageDeck);

  // Easel A-frame supports behind clock
  [-2.1, 2.1].forEach((ex) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.2, 0.32), woodDarkMat);
    leg.position.set(ex, 3.6, -1.2);
    leg.rotation.x = 0.28;
    clockStand.add(leg);
  });

  const clockRim = new THREE.Mesh(new THREE.CylinderGeometry(3.35, 3.35, 0.65, 32), woodDarkMat);
  clockRim.rotation.x = Math.PI / 2;
  clockRim.position.set(0, 4.9, 0.2);
  clockRim.castShadow = true;
  clockStand.add(clockRim);

  const clockFaceMat = new THREE.MeshStandardMaterial({
    map: TEX.westernClock,
    roughness: 0.65,
    metalness: 0.08,
  });
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(3.18, 32), clockFaceMat);
  clockFace.position.set(0, 4.9, 0.55);
  clockStand.add(clockFace);

  // Two warm festival lanterns flanking the clock dedication
  [-4.2, 4.2].forEach((lx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 4.2, 8), woodDarkMat);
    post.position.set(lx, 3.1, 1.8);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.45, 8), lanternMat);
    lantern.position.set(lx, 5.25, 1.8);
    clockStand.add(post, lantern);
  });
  group.add(clockStand);

  // =========================================================================
  // 4. FRONTIER WOODEN MAIN STREET, CORRAL, CONESTOGA WAGON & SETTLER CAMP
  // =========================================================================

  function addFrontierBuilding(opts: {
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    facing: 1 | -1; // +1 faces +X (left side of street), -1 faces -X (right side)
    stories?: 1 | 2;
    falseFront?: boolean;
    balcony?: boolean;
    tint?: number;
  }): void {
    const b = new THREE.Group();
    b.position.set(opts.x, 0, opts.z);
    if (opts.facing < 0) b.rotation.y = Math.PI;

    const wallMat = opts.tint ? woodTintedMat : woodMat;

    // Main timber cabin box (local +X faces the street)
    const bodyGeo = new THREE.BoxGeometry(opts.d, opts.h, opts.w);
    if (opts.tint) bakeVertexColor(bodyGeo, opts.tint);
    const body = new THREE.Mesh(bodyGeo, wallMat);
    body.position.set(0, opts.h * 0.5, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    b.add(body);

    // Pitched shingle gable roof
    const roofH = 2.4;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(opts.w, opts.d) * 0.72, roofH, 4), shingleMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(opts.d / Math.max(opts.w, opts.d), 1, opts.w / Math.max(opts.w, opts.d));
    roof.position.set(0, opts.h + roofH * 0.48, 0);
    b.add(roof);

    // Signature Old West stepped false-front facade facing the street (+X)
    if (opts.falseFront !== false) {
      const ffH = opts.h + 2.2;
      const ffGeo = new THREE.BoxGeometry(0.45, ffH, opts.w + 0.3);
      if (opts.tint) bakeVertexColor(ffGeo, opts.tint);
      const ff = new THREE.Mesh(ffGeo, wallMat);
      ff.position.set(opts.d * 0.5 + 0.1, ffH * 0.5, 0);
      ff.castShadow = true;
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, opts.w * 0.58), woodDarkMat);
      crest.position.set(opts.d * 0.5 + 0.12, ffH + 0.35, 0);
      b.add(ff, crest);
    }

    // Covered wooden boardwalk porch + support posts
    const porchD = 2.8;
    const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(porchD, 0.36, opts.w + 0.6), woodDarkMat);
    porchDeck.position.set(opts.d * 0.5 + porchD * 0.5, 0.18, 0);
    porchDeck.receiveShadow = true;
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(porchD + 0.3, 0.24, opts.w + 0.6), shingleMat);
    porchRoof.position.set(opts.d * 0.5 + porchD * 0.5, 3.6, 0);
    porchRoof.rotation.z = -0.14;
    b.add(porchDeck, porchRoof);

    const postCount = 4;
    for (let p = 0; p < postCount; p++) {
      const pz = -opts.w * 0.45 + (p / (postCount - 1)) * (opts.w * 0.9);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.4, 0.22), woodDarkMat);
      post.position.set(opts.d * 0.5 + porchD - 0.2, 1.85, pz);
      b.add(post);
    }

    // Optional upper story balcony (Saloon / Hotel)
    if (opts.balcony && opts.stories === 2) {
      const balcRail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, opts.w + 0.2), woodDarkMat);
      balcRail.position.set(opts.d * 0.5 + porchD - 0.15, 4.15, 0);
      const upperRoof = new THREE.Mesh(new THREE.BoxGeometry(porchD + 0.2, 0.22, opts.w + 0.4), shingleMat);
      upperRoof.position.set(opts.d * 0.5 + porchD * 0.5, 6.7, 0);
      upperRoof.rotation.z = -0.14;
      b.add(balcRail, upperRoof);
    }

    // Warm oil-lamp glowing windows + central doorway + porch lantern
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.5, 1.4), woodDarkMat);
    door.position.set(opts.d * 0.5 + 0.25, 1.6, 0);
    b.add(door);

    [-opts.w * 0.28, opts.w * 0.28].forEach((wz) => {
      const w1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.5, 1.25), warmWinMat);
      w1.position.set(opts.d * 0.5 + 0.25, 1.9, wz);
      b.add(w1);
      if (opts.stories === 2) {
        const w2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.5, 1.25), warmWinMat);
        w2.position.set(opts.d * 0.5 + 0.25, 5.1, wz);
        b.add(w2);
      }
    });

    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), lanternMat);
    lantern.position.set(opts.d * 0.5 + porchD - 0.25, 3.1, 0);
    b.add(lantern);

    group.add(b);
  }

  // Left side of Main Street (facing +X)
  addFrontierBuilding({ x: -29, z: -16, w: 12, h: 5.0, d: 10, facing: 1, falseFront: false, tint: 0x8a6449 }); // Forge Barn
  addFrontierBuilding({ x: -30, z: -36, w: 14, h: 7.4, d: 11, facing: 1, stories: 2, balcony: true, tint: 0xb68d65 }); // Saloon
  addFrontierBuilding({ x: -29, z: -56, w: 12, h: 5.2, d: 10, facing: 1, tint: 0xa47a56 }); // General Store
  addFrontierBuilding({ x: -30, z: -74, w: 14, h: 7.6, d: 11, facing: 1, stories: 2, balcony: true, tint: 0x99704e }); // Frontier Hotel

  // Right side of Main Street (facing -X)
  addFrontierBuilding({ x: 30, z: -52, w: 14, h: 5.4, d: 12, facing: -1, falseFront: false, tint: 0x7e583e }); // Livery Barn
  addFrontierBuilding({ x: 29, z: -72, w: 13, h: 5.6, d: 10, facing: -1, tint: 0xb38a62 }); // Sheriff & Bank

  // Settler Camp on front-left desert edge (z = +4, x = -22..-34)
  [
    { x: -23, z: 6, r: 0.25, s: 1.0 },
    { x: -28, z: -2, r: -0.4, s: 1.15 },
    { x: -34, z: 8, r: 0.7, s: 0.9 },
  ].forEach((t) => {
    const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6 * t.s, 3.2 * t.s, 4), canvasMat);
    tent.position.set(t.x, 1.5 * t.s, t.z);
    tent.rotation.y = Math.PI / 4 + t.r;
    group.add(tent);
  });
  // Firewood log pile + warm campfire embers near settler camp
  for (let i = 0; i < 4; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 3.4, 8), woodDarkMat);
    log.rotation.z = Math.PI / 2;
    log.position.set(-20.5, 0.25 + (i > 2 ? 0.38 : 0), 11.0 + (i % 3) * 0.52);
    group.add(log);
  }
  const campfire = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), lanternMat);
  campfire.position.set(-24, 0.25, 2.2);
  group.add(campfire);

  // Covered Conestoga Wagon on right street shoulder (x = 20, z = 2)
  {
    const wagon = new THREE.Group();
    wagon.position.set(20.5, 0, 2.0);
    wagon.rotation.y = -0.35;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 4.2), woodDarkMat);
    bed.position.set(0, 1.15, 0);
    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.12, 4.1, 14, 1, false, 0, Math.PI), canvasMat);
    hoop.rotation.z = Math.PI / 2;
    hoop.rotation.y = Math.PI / 2;
    hoop.position.set(0, 1.58, 0);
    wagon.add(bed, hoop);
    [-1.12, 1.12].forEach((wx) => {
      [-1.35, 1.35].forEach((wz) => {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.08, 6, 14), woodDarkMat);
        wheel.rotation.y = Math.PI / 2;
        wheel.position.set(wx, 0.66, wz);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 8), ironMat);
        hub.rotation.z = Math.PI / 2;
        hub.position.set(wx, 0.66, wz);
        wagon.add(wheel, hub);
      });
    });
    group.add(wagon);
  }

  // Wooden Cattle Corral (x ∈ [20, 38], z ∈ [-12, -38]) via InstancedMesh
  {
    const fenceMats: THREE.Matrix4[] = [];
    const pushFence = (x: number, y: number, z: number, sx: number, sy: number, sz: number): void => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      fenceMats.push(dummy.matrix.clone());
    };
    const x0 = 20;
    const x1 = 38;
    const z0 = -12;
    const z1 = -38;
    for (let z = z0; z >= z1; z -= 3.25) {
      pushFence(x0, 0.85, z, 0.2, 1.7, 0.2);
      pushFence(x1, 0.85, z, 0.2, 1.7, 0.2);
    }
    for (let x = x0 + 3.0; x < x1; x += 3.0) {
      pushFence(x, 0.85, z0, 0.2, 1.7, 0.2);
      pushFence(x, 0.85, z1, 0.2, 1.7, 0.2);
    }
    [0.55, 1.05, 1.5].forEach((ry) => {
      pushFence(x0, ry, (z0 + z1) * 0.5, 0.12, 0.14, z0 - z1);
      pushFence(x1, ry, (z0 + z1) * 0.5, 0.12, 0.14, z0 - z1);
      pushFence((x0 + x1) * 0.5, ry, z0, x1 - x0, 0.14, 0.12);
      pushFence((x0 + x1) * 0.5, ry, z1, x1 - x0, 0.14, 0.12);
    });
    const corralMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), woodDarkMat, fenceMats.length);
    fenceMats.forEach((m, i) => corralMesh.setMatrixAt(i, m));
    group.add(corralMesh);

    const trough = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.6, 3.6), woodDarkMat);
    trough.position.set(23.5, 0.3, -24);
    group.add(trough);
  }

  // Elevated Wooden Water Tower (x = +38, z = -86)
  {
    const tower = new THREE.Group();
    tower.position.set(38, 0, -86);
    [-1.4, 1.4].forEach((lx) => {
      [-1.4, 1.4].forEach((lz) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 7.6, 0.32), woodDarkMat);
        leg.position.set(lx, 3.8, lz);
        tower.add(leg);
      });
    });
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 3.8, 16), woodMat);
    tank.position.set(0, 9.4, 0);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.6, 16), shingleMat);
    cap.position.set(0, 12.1, 0);
    tower.add(tank, cap);
    group.add(tower);
  }

  // =========================================================================
  // 5. TIMBER RAILWAY TRESTLE VIADUCT (z = -168, x ∈ [-130, +130])
  // =========================================================================

  {
    const trestleMats: THREE.Matrix4[] = [];
    const pushT = (x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, rz = 0): void => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(rx, 0, rz);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      trestleMats.push(dummy.matrix.clone());
    };
    const tz = -168;
    const deckY = 18;
    // Continuous deck stringers + upper & lower rails
    pushT(0, deckY, tz, 260, 0.9, 4.2);
    for (let x = -124; x <= 124; x += 12) {
      pushT(x, deckY * 0.5, tz - 1.5, 0.55, deckY, 0.55, -0.09, 0);
      pushT(x, deckY * 0.5, tz + 1.5, 0.55, deckY, 0.55, 0.09, 0);
      pushT(x, 6.2, tz, 0.4, 0.4, 4.4);
      pushT(x, 12.4, tz, 0.4, 0.4, 3.6);
      if (x < 124) {
        pushT(x + 6, 9.5, tz + 1.4, 0.34, 15.2, 0.34, 0, 0.66);
        pushT(x + 6, 9.5, tz - 1.4, 0.34, 15.2, 0.34, 0, -0.66);
      }
    }
    const trestleInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), woodDarkMat, trestleMats.length);
    trestleMats.forEach((m, i) => trestleInst.setMatrixAt(i, m));
    group.add(trestleInst);

    // Twin steel railway tracks atop the viaduct
    [-1.1, 1.1].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(260, 0.24, 0.22), ironMat);
      rail.position.set(0, deckY + 0.58, tz + rz);
      group.add(rail);
    });
  }

  // =========================================================================
  // 6. MONUMENT VALLEY 3D RED SANDSTONE BUTTES & PINE FOOTHILLS
  // =========================================================================

  // Flanking foothill ridges + instanced Western Ponderosa Pines
  const treeCoords: Array<{ x: number; y: number; z: number; s: number }> = [];
  [-1, 1].forEach((side) => {
    for (let i = 0; i < 6; i++) {
      const hx = side * U.rand(92, 165);
      const hz = -35 - i * 32 + U.rand(-10, 10);
      const hr = U.rand(36, 56);
      const hh = U.rand(18, 32);
      const mound = new THREE.Mesh(new THREE.ConeGeometry(hr, hh, 10), hillMat);
      mound.position.set(hx, hh * 0.42 - 2, hz);
      mound.scale.set(1.25, 1, 1.35);
      group.add(mound);

      for (let t = 0; t < 11; t++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = U.rand(4, hr * 0.65);
        const tx = hx + Math.cos(ang) * rad;
        const tz = hz + Math.sin(ang) * rad;
        const ty = Math.max(0, (1 - rad / hr) * hh * 0.62 - 0.5);
        treeCoords.push({ x: tx, y: ty, z: tz, s: U.rand(0.85, 1.45) });
      }
    }
  });

  // Scatter extra pines along distant hillside behind town (|x| > 26, z ∈ [-115, -155])
  for (let i = 0; i < 42; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    treeCoords.push({
      x: side * U.rand(44, 118),
      y: 0,
      z: U.rand(-155, -88),
      s: U.rand(0.8, 1.35),
    });
  }

  {
    const tc = treeCoords.length;
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.36, 3.2, 6), pineBarkMat, tc);
    const crownLow = new THREE.InstancedMesh(new THREE.ConeGeometry(1.9, 4.4, 7), pineFoliageMat, tc);
    const crownTop = new THREE.InstancedMesh(new THREE.ConeGeometry(1.35, 3.8, 7), pineFoliageMat, tc);
    treeCoords.forEach((tr, i) => {
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.setScalar(tr.s);
      dummy.position.set(tr.x, tr.y + 1.5 * tr.s, tr.z);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tr.x, tr.y + 4.0 * tr.s, tr.z);
      dummy.updateMatrix();
      crownLow.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tr.x, tr.y + 6.4 * tr.s, tr.z);
      dummy.updateMatrix();
      crownTop.setMatrixAt(i, dummy.matrix);
    });
    group.add(trunks, crownLow, crownTop);
  }

  // Monument Valley 3D Sandstone Buttes & Spires
  function addSandstoneButte(
    x: number,
    z: number,
    baseR: number,
    talusH: number,
    cliffR: number,
    cliffH: number,
    spires: Array<{ ox: number; oz: number; r: number; h: number }>
  ): void {
    const b = new THREE.Group();
    b.position.set(x, 0, z);

    const talus = new THREE.Mesh(new THREE.CylinderGeometry(cliffR * 1.18, baseR, talusH, 10), rockTalusMat);
    talus.position.y = talusH * 0.5 - 0.5;
    b.add(talus);

    const cliff = new THREE.Mesh(new THREE.CylinderGeometry(cliffR * 0.88, cliffR, cliffH, 9), rockMainMat);
    cliff.position.y = talusH + cliffH * 0.5 - 1.2;
    b.add(cliff);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(cliffR * 0.84, cliffR * 0.9, 2.6, 9), rockDarkMat);
    cap.position.y = talusH + cliffH - 0.6;
    b.add(cap);

    spires.forEach((sp) => {
      const peakY = talusH + cliffH * 0.5 + sp.h * 0.85;
      const fullH = peakY + 0.5;
      const spire = new THREE.Mesh(
        new THREE.CylinderGeometry(sp.r * 0.65, sp.r * 1.12, fullH, 7),
        rockDarkMat
      );
      spire.position.set(sp.ox, peakY * 0.5 - 0.25, sp.oz);
      b.add(spire);

      if (Math.hypot(sp.ox, sp.oz) > cliffR * 0.85) {
        const skirtH = talusH * 0.92;
        const skirt = new THREE.Mesh(
          new THREE.CylinderGeometry(sp.r * 0.95, sp.r * 2.35, skirtH, 8),
          rockTalusMat
        );
        skirt.position.set(sp.ox, skirtH * 0.5 - 0.5, sp.oz);
        b.add(skirt);
      }
    });
    group.add(b);
  }

  // Left "Mitten" Butte, Central Massive Mesa + Needle Spire, Right Triple-Column Butte
  addSandstoneButte(-128, -255, 58, 22, 22, 26, [{ ox: -7, oz: 2, r: 7.5, h: 22 }]);
  addSandstoneButte(-12, -312, 92, 24, 48, 34, [{ ox: 56, oz: 12, r: 5.5, h: 30 }]);
  addSandstoneButte(130, -266, 62, 22, 26, 28, [
    { ox: -12, oz: 2, r: 7.0, h: 20 },
    { ox: 12, oz: -4, r: 6.2, h: 16 },
  ]);

  // =========================================================================
  // 7. INSTANCED SAGEBRUSH DESERT SCRUB & ANIMATED DRIFTING DUST CLOUDS
  // =========================================================================

  {
    const bushPositions: Array<{ x: number; z: number; sx: number; sy: number; sz: number }> = [];
    for (let i = 0; i < 320 && bushPositions.length < 240; i++) {
      const x = U.rand(-125, 125);
      const z = U.rand(-150, 26);
      // Keep dirt Main Street, Courthouse square, buildings, and corral clear
      if (Math.abs(x) < 13.5) continue;
      if (z < -76 && Math.abs(x) < 32) continue;
      if (Math.abs(x) > 19 && Math.abs(x) < 42 && z < 14 && z > -90) continue;
      bushPositions.push({
        x,
        z,
        sx: U.rand(0.75, 1.75),
        sy: U.rand(0.45, 0.95),
        sz: U.rand(0.75, 1.65),
      });
    }
    const bushes = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), sageMat, bushPositions.length);
    const sageColor = new THREE.Color();
    bushPositions.forEach((bp, i) => {
      dummy.position.set(bp.x, bp.sy * 0.42, bp.z);
      dummy.rotation.set(0, U.rand(0, Math.PI * 2), 0);
      dummy.scale.set(bp.sx, bp.sy, bp.sz);
      dummy.updateMatrix();
      bushes.setMatrixAt(i, dummy.matrix);
      sageColor.setRGB(U.rand(0.32, 0.44), U.rand(0.36, 0.47), U.rand(0.24, 0.34));
      bushes.setColorAt(i, sageColor);
    });
    group.add(bushes);
  }

  // Animated drifting desert dust clouds
  const dustMat = new THREE.MeshBasicMaterial({
    map: TEX.smoke,
    color: 0xd89b72,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const dustGeo = new THREE.PlaneGeometry(18, 9);
  const dustSprites: DustSprite[] = [];
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(dustGeo, dustMat);
    const bx = U.rand(-55, 55);
    const by = U.rand(1.4, 4.8);
    const bz = U.rand(-110, 12);
    m.position.set(bx, by, bz);
    m.scale.setScalar(U.rand(0.85, 1.85));
    group.add(m);
    dustSprites.push({
      mesh: m,
      baseX: bx,
      baseY: by,
      baseZ: bz,
      speed: U.rand(1.6, 3.6),
      phase: Math.random() * Math.PI * 2,
      range: 130,
    });
  }

  const skipStatic = new Set<THREE.Object3D>();
  for (let i = 0; i < dustSprites.length; i++) skipStatic.add(dustSprites[i].mesh);
  optimizeStaticSubtree(group, skipStatic);

  return {
    group,
    update(_dt: number, t: number): void {
      for (let i = 0; i < dustSprites.length; i++) {
        const d = dustSprites[i];
        const span = d.range;
        const wrappedX = ((((d.baseX + t * d.speed) % span) + span) % span) - span * 0.5;
        d.mesh.position.set(wrappedX, d.baseY + Math.sin(t * 0.65 + d.phase) * 0.35, d.baseZ);
      }
    },
  };
}
