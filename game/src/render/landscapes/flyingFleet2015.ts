import * as THREE from 'three';
import { optimizeStaticSubtree } from '../mergeStatic';
import { TEX } from '../textures';

export type VehicleId =
  | '01_deportivo_cupe_rojo_negro'
  | '02_furgoneta_aerea_petroleo'
  | '03_sedan_monolitico_plateado'
  | '04_microcoche_capsula_naranja'
  | '05_clasico_hover_rosa_dorado'
  | '06_descapotable_deportivo_rojo'
  | '07_cupe_blanco_aerodinamico'
  | '08_furgon_negro_angular'
  | '09_scooter_futurista_blanco';

export type LaneDepth = 'FAR' | 'MID' | 'NEAR';

export interface VehicleArchetype2015 {
  id: VehicleId;
  name: string;
  speedMultiplier: number;
  allowedLanes: readonly LaneDepth[];
  hoverAmplitude: number;
  hoverFrequency: number;
  naturalScaleRatio: number;
}

export const FLEET_2015_CATALOG: readonly VehicleArchetype2015[] = [
  {
    id: '01_deportivo_cupe_rojo_negro',
    name: 'Deportivo cupé de perfil bajo',
    speedMultiplier: 1.4,
    allowedLanes: ['MID', 'NEAR'],
    hoverAmplitude: 2.5,
    hoverFrequency: 4.2,
    naturalScaleRatio: 1.0,
  },
  {
    id: '02_furgoneta_aerea_petroleo',
    name: 'Furgoneta aérea utilitaria',
    speedMultiplier: 0.75,
    allowedLanes: ['FAR', 'MID'],
    hoverAmplitude: 6.0,
    hoverFrequency: 1.8,
    naturalScaleRatio: 1.15,
  },
  {
    id: '03_sedan_monolitico_plateado',
    name: 'Sedán monolítico en cuña',
    speedMultiplier: 1.15,
    allowedLanes: ['FAR', 'MID', 'NEAR'],
    hoverAmplitude: 3.5,
    hoverFrequency: 2.6,
    naturalScaleRatio: 1.0,
  },
  {
    id: '04_microcoche_capsula_naranja',
    name: 'Microcoche cápsula urbano',
    speedMultiplier: 1.0,
    allowedLanes: ['FAR', 'MID'],
    hoverAmplitude: 3.0,
    hoverFrequency: 4.8,
    naturalScaleRatio: 0.88,
  },
  {
    id: '05_clasico_hover_rosa_dorado',
    name: 'Clásico retrofuturista Hover-Converted',
    speedMultiplier: 0.9,
    allowedLanes: ['MID', 'NEAR'],
    hoverAmplitude: 7.0,
    hoverFrequency: 2.1,
    naturalScaleRatio: 1.05,
  },
  {
    id: '06_descapotable_deportivo_rojo',
    name: 'Descapotable deportivo rojo con alerón',
    speedMultiplier: 1.35,
    allowedLanes: ['MID', 'NEAR'],
    hoverAmplitude: 2.8,
    hoverFrequency: 4.0,
    naturalScaleRatio: 0.98,
  },
  {
    id: '07_cupe_blanco_aerodinamico',
    name: 'Cupé blanco aerodinámico',
    speedMultiplier: 1.2,
    allowedLanes: ['FAR', 'MID', 'NEAR'],
    hoverAmplitude: 3.2,
    hoverFrequency: 2.9,
    naturalScaleRatio: 1.0,
  },
  {
    id: '08_furgon_negro_angular',
    name: 'Furgón negro angular',
    speedMultiplier: 0.72,
    allowedLanes: ['FAR', 'MID'],
    hoverAmplitude: 5.5,
    hoverFrequency: 1.7,
    naturalScaleRatio: 1.18,
  },
  {
    id: '09_scooter_futurista_blanco',
    name: 'Moto / scooter futurista blanca',
    speedMultiplier: 1.55,
    allowedLanes: ['MID', 'NEAR'],
    hoverAmplitude: 2.2,
    hoverFrequency: 5.6,
    naturalScaleRatio: 0.72,
  },
];

const ARCHETYPE_BY_ID: Record<VehicleId, VehicleArchetype2015> = {
  '01_deportivo_cupe_rojo_negro': FLEET_2015_CATALOG[0],
  '02_furgoneta_aerea_petroleo': FLEET_2015_CATALOG[1],
  '03_sedan_monolitico_plateado': FLEET_2015_CATALOG[2],
  '04_microcoche_capsula_naranja': FLEET_2015_CATALOG[3],
  '05_clasico_hover_rosa_dorado': FLEET_2015_CATALOG[4],
  '06_descapotable_deportivo_rojo': FLEET_2015_CATALOG[5],
  '07_cupe_blanco_aerodinamico': FLEET_2015_CATALOG[6],
  '08_furgon_negro_angular': FLEET_2015_CATALOG[7],
  '09_scooter_futurista_blanco': FLEET_2015_CATALOG[8],
};

// Shared fleet materials (zero lights added, emissive + toneMapped:false for bloom)
const glassMat = new THREE.MeshStandardMaterial({
  color: 0x101c2d,
  roughness: 0.14,
  metalness: 0.72,
  envMapIntensity: 1.35,
});

const darkChassisMat = new THREE.MeshStandardMaterial({
  color: 0x0f172a,
  roughness: 0.62,
  metalness: 0.45,
});

const slateTrimMat = new THREE.MeshStandardMaterial({
  color: 0x2a3444,
  roughness: 0.48,
  metalness: 0.62,
});

const chromeMat = new THREE.MeshStandardMaterial({
  color: 0xd8e0ea,
  roughness: 0.2,
  metalness: 0.92,
  envMapIntensity: 1.3,
});

const goldHoverMat = new THREE.MeshStandardMaterial({
  color: 0xd99b1e,
  roughness: 0.26,
  metalness: 0.88,
  envMapIntensity: 1.25,
});

const headLedMat = new THREE.MeshBasicMaterial({
  color: 0xe0f2fe,
  toneMapped: false,
});
headLedMat.color.multiplyScalar(1.4);

const tailLedMat = new THREE.MeshBasicMaterial({
  color: 0xff2a36,
  toneMapped: false,
});
tailLedMat.color.multiplyScalar(1.55);

const cyanCoreMat = new THREE.MeshBasicMaterial({
  color: 0x22d3ee,
  toneMapped: false,
});
cyanCoreMat.color.multiplyScalar(1.65);

const skyCoreMat = new THREE.MeshBasicMaterial({
  color: 0x38bdf8,
  toneMapped: false,
});
skyCoreMat.color.multiplyScalar(1.5);

const amberCoreMat = new THREE.MeshBasicMaterial({
  color: 0xf59e0b,
  toneMapped: false,
});
amberCoreMat.color.multiplyScalar(1.55);

const paintRedSport = new THREE.MeshStandardMaterial({ color: 0xc1121f, roughness: 0.28, metalness: 0.42 });
const paintRedRoadster = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.28, metalness: 0.4 });
const paintTealVan = new THREE.MeshStandardMaterial({ color: 0x115e59, roughness: 0.42, metalness: 0.28 });
const paintSilverWedge = new THREE.MeshStandardMaterial({ color: 0x9aa6b5, roughness: 0.24, metalness: 0.85, envMapIntensity: 1.3 });
const paintOrangePod = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.3, metalness: 0.32 });
const paintPinkClassic = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.3, metalness: 0.35 });
const paintWhiteAero = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.35 });
const paintBlackVan = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.56, metalness: 0.38 });
const paintYellowStripe = new THREE.MeshStandardMaterial({ color: 0xca8a04, roughness: 0.45, metalness: 0.25 });
const paintRedAccent = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.3 });

const hoverGlowMat = new THREE.MeshBasicMaterial({
  map: TEX.pool,
  color: 0x38bdf8,
  transparent: true,
  opacity: 0.45,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
  toneMapped: false,
});

function makeExtrudedSideBody(
  pts: ReadonlyArray<[number, number]>,
  width: number,
  bevel = 0.08
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width * 0.5);
  return geo;
}

function addHoverPod(
  parent: THREE.Group,
  x: number,
  y: number,
  z: number,
  radius: number,
  width: number,
  podMat: THREE.Material,
  ringMat: THREE.Material
): void {
  const pod = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.9, width, 12), podMat);
  pod.position.set(x, y, z);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.86, 0.045, 6, 16), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(x, y - width * 0.52, z);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.72, 12), ringMat);
  disc.rotation.x = Math.PI / 2;
  disc.position.set(x, y - width * 0.51, z);
  parent.add(pod, ring, disc);
}

interface CachedVehiclePart {
  geo: THREE.BufferGeometry;
  mat: THREE.Material;
}

const vehiclePrototypeCache = new Map<VehicleId, CachedVehiclePart[]>();

function buildHoverVehicleParts(id: VehicleId): CachedVehiclePart[] {
  const tempRoot = new THREE.Group();
  const body = new THREE.Group();
  const thrusterGroup = new THREE.Group();
  tempRoot.add(body, thrusterGroup);

  if (id === '01_deportivo_cupe_rojo_negro') {
    const hullGeo = makeExtrudedSideBody(
      [
        [-2.25, 0.06],
        [-2.15, 0.55],
        [-1.3, 0.75],
        [-0.5, 1.08],
        [0.45, 1.06],
        [1.15, 0.72],
        [2.2, 0.44],
        [2.32, 0.16],
        [2.1, 0.04],
      ],
      1.86,
      0.07
    );
    const hull = new THREE.Mesh(hullGeo, paintRedSport);
    hull.rotation.y = -Math.PI / 2;
    body.add(hull);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.34, 1.85), darkChassisMat);
    roof.position.set(0, 0.94, -0.15);
    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.28, 1.6), glassMat);
    cabinGlass.position.set(0, 0.88, -0.1);
    const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 1.15), darkChassisMat);
    hoodStripe.position.set(0, 0.62, 1.38);
    hoodStripe.rotation.x = 0.22;
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.14, 4.15), darkChassisMat);
    skirt.position.set(0, 0.02, 0);

    // Rear wing spoiler
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 0.36), darkChassisMat);
    wing.position.set(0, 1.04, -2.05);
    [-0.65, 0.65].forEach((sx) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.2), paintRedSport);
      strut.position.set(sx, 0.86, -2.0);
      body.add(strut);
    });
    body.add(roof, cabinGlass, hoodStripe, skirt, wing);

    // 4 faired hover pods + cyan thruster rings
    [-0.9, 0.9].forEach((px) => {
      [1.25, -1.25].forEach((pz) => {
        addHoverPod(thrusterGroup, px, 0.08, pz, 0.38, 0.22, darkChassisMat, cyanCoreMat);
      });
    });

    const headStrip = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.09, 0.08), headLedMat);
    headStrip.position.set(0, 0.38, 2.28);
    const tailStrip = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.11, 0.08), tailLedMat);
    tailStrip.position.set(0, 0.56, -2.2);
    thrusterGroup.add(headStrip, tailStrip);
  } else if (id === '02_furgoneta_aerea_petroleo') {
    const vanBody = new THREE.Mesh(new THREE.BoxGeometry(1.98, 1.34, 4.45), paintTealVan);
    vanBody.position.set(0, 0.72, 0);
    const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.52, 1.15), glassMat);
    cabGlass.position.set(0, 1.02, 1.35);
    const midGlass = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.48, 1.25), glassMat);
    midGlass.position.set(0, 1.02, -0.05);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.03, 0.1, 4.46), paintYellowStripe);
    stripe.position.set(0, 0.38, 0);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.22, 4.3), darkChassisMat);
    skirt.position.set(0, 0.02, 0);
    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 2.8), slateTrimMat);
    roofRack.position.set(0, 1.44, -0.2);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.42, 6), slateTrimMat);
    antenna.position.set(0.65, 1.62, -1.9);
    body.add(vanBody, cabGlass, midGlass, stripe, skirt, roofRack, antenna);

    // Amber roof beacon + antenna tip + rectangular hover pods
    const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.24), amberCoreMat);
    beacon.position.set(0, 1.54, 0.95);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 6), tailLedMat);
    tip.position.set(0.65, 1.84, -1.9);
    thrusterGroup.add(beacon, tip);

    [-0.86, 0.86].forEach((px) => {
      [1.3, -1.3].forEach((pz) => {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.85), slateTrimMat);
        pod.position.set(px, -0.08, pz);
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.72), cyanCoreMat);
        pad.position.set(px, -0.2, pz);
        thrusterGroup.add(pod, pad);
      });
    });

    const hl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.08), headLedMat);
    hl.position.set(0, 0.45, 2.25);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 0.08), tailLedMat);
    tl.position.set(0, 0.56, -2.25);
    thrusterGroup.add(hl, tl);
  } else if (id === '03_sedan_monolitico_plateado') {
    const wedgeGeo = makeExtrudedSideBody(
      [
        [-2.3, 0.08],
        [-2.2, 0.68],
        [-1.0, 1.06],
        [0.4, 1.06],
        [1.55, 0.66],
        [2.38, 0.34],
        [2.25, 0.08],
      ],
      1.9,
      0.06
    );
    const wedge = new THREE.Mesh(wedgeGeo, paintSilverWedge);
    wedge.rotation.y = -Math.PI / 2;
    const dome = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.38, 2.45), glassMat);
    dome.position.set(0, 0.88, -0.05);
    const sensorPod = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.35), slateTrimMat);
    sensorPod.position.set(0, 1.14, -0.35);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 4.3), darkChassisMat);
    skirt.position.set(0, 0.0, 0);
    body.add(wedge, dome, sensorPod, skirt);

    // Full-length cyan levitation rails + sensor LED
    const sensorLed = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), cyanCoreMat);
    sensorLed.position.set(0, 1.22, -0.35);
    [-0.86, 0.86].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 3.6), skyCoreMat);
      rail.position.set(rx, -0.1, 0);
      thrusterGroup.add(rail);
    });
    const hl = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.08, 0.08), headLedMat);
    hl.position.set(0, 0.32, 2.38);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.09, 0.08), tailLedMat);
    tl.position.set(0, 0.58, -2.26);
    thrusterGroup.add(sensorLed, hl, tl);
  } else if (id === '04_microcoche_capsula_naranja') {
    const capGeo = makeExtrudedSideBody(
      [
        [-1.45, 0.12],
        [-1.52, 0.72],
        [-1.0, 1.28],
        [0.0, 1.38],
        [1.0, 1.28],
        [1.52, 0.72],
        [1.45, 0.12],
      ],
      1.58,
      0.12
    );
    const cap = new THREE.Mesh(capGeo, paintOrangePod);
    cap.rotation.y = -Math.PI / 2;
    const bubble = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.56, 2.15), glassMat);
    bubble.position.set(0, 1.0, 0);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.18, 2.5), darkChassisMat);
    base.position.set(0, 0.04, 0);
    body.add(cap, bubble, base);

    [-0.82, 0.82].forEach((px) => {
      [0.85, -0.85].forEach((pz) => {
        addHoverPod(thrusterGroup, px, 0.14, pz, 0.34, 0.24, darkChassisMat, cyanCoreMat);
      });
    });

    const hl = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.14, 0.08), headLedMat);
    hl.position.set(0, 0.48, 1.62);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.14, 0.08), tailLedMat);
    tl.position.set(0, 0.48, -1.62);
    thrusterGroup.add(hl, tl);
  } else if (id === '05_clasico_hover_rosa_dorado') {
    // 1950s retrofuturistic Hover-Converted pink & gold classic with tailfins
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.62, 4.65), paintPinkClassic);
    hull.position.set(0, 0.44, 0);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.48, 2.05), darkChassisMat);
    cabin.position.set(0, 0.96, -0.1);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.36, 1.82), glassMat);
    win.position.set(0, 0.96, -0.1);
    const chromeBelt = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.08, 4.55), chromeMat);
    chromeBelt.position.set(0, 0.52, 0);
    const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.18, 0.18), chromeMat);
    bumperF.position.set(0, 0.24, 2.38);
    const bumperR = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.18, 0.18), chromeMat);
    bumperR.position.set(0, 0.24, -2.38);
    const goldFrame = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.14, 3.45), goldHoverMat);
    goldFrame.position.set(0, 0.08, 0);
    body.add(hull, cabin, win, chromeBelt, bumperF, bumperR, goldFrame);

    // Signature rear tailfins
    [-0.84, 0.84].forEach((fx) => {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 1.05), paintPinkClassic);
      fin.position.set(fx, 0.84, -1.8);
      fin.rotation.x = 0.16;
      body.add(fin);
    });

    [-0.92, 0.92].forEach((px) => {
      [1.32, -1.32].forEach((pz) => {
        addHoverPod(thrusterGroup, px, 0.0, pz, 0.38, 0.24, goldHoverMat, amberCoreMat);
      });
    });

    [-0.66, 0.66].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10), headLedMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(lx, 0.5, 2.35);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.08), tailLedMat);
      tl.position.set(lx * 1.24, 0.78, -2.35);
      thrusterGroup.add(hl, tl);
    });
  } else if (id === '06_descapotable_deportivo_rojo') {
    // Open-top red roadster with prominent high rear spoiler & red hover discs
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.56, 4.35), paintRedRoadster);
    hull.position.set(0, 0.38, 0);
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.44, 0.08), glassMat);
    ws.position.set(0, 0.82, 0.68);
    ws.rotation.x = -0.52;
    const rollHoop = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.34, 0.1), slateTrimMat);
    rollHoop.position.set(0, 0.82, -0.78);
    [-0.42, 0.42].forEach((sx) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.34), slateTrimMat);
      seat.position.set(sx, 0.76, -0.28);
      body.add(seat);
    });
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.09, 0.42), paintRedRoadster);
    wing.position.set(0, 1.06, -1.96);
    [-0.64, 0.64].forEach((sx) => {
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.4, 0.22), paintRedRoadster);
      st.position.set(sx, 0.85, -1.94);
      body.add(st);
    });
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.14, 4.05), darkChassisMat);
    skirt.position.set(0, 0.04, 0);
    body.add(hull, ws, rollHoop, wing, skirt);

    [-0.9, 0.9].forEach((px) => {
      [1.25, -1.25].forEach((pz) => {
        addHoverPod(thrusterGroup, px, 0.06, pz, 0.36, 0.22, paintRedRoadster, cyanCoreMat);
      });
    });

    const hl = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.08), headLedMat);
    hl.position.set(0, 0.4, 2.2);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 0.08), tailLedMat);
    tl.position.set(0, 0.48, -2.2);
    thrusterGroup.add(hl, tl);
  } else if (id === '07_cupe_blanco_aerodinamico') {
    const aeroGeo = makeExtrudedSideBody(
      [
        [-2.2, 0.08],
        [-2.12, 0.62],
        [-1.1, 1.05],
        [0.45, 1.06],
        [1.35, 0.72],
        [2.26, 0.4],
        [2.2, 0.08],
      ],
      1.84,
      0.1
    );
    const aero = new THREE.Mesh(aeroGeo, paintWhiteAero);
    aero.rotation.y = -Math.PI / 2;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.36, 2.15), glassMat);
    canopy.position.set(0, 0.9, -0.05);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.14, 4.05), slateTrimMat);
    skirt.position.set(0, 0.02, 0);
    body.add(aero, canopy, skirt);

    [-0.88, 0.88].forEach((px) => {
      [1.22, -1.22].forEach((pz) => {
        addHoverPod(thrusterGroup, px, 0.06, pz, 0.36, 0.22, darkChassisMat, skyCoreMat);
      });
    });

    const hl = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.08, 0.08), headLedMat);
    hl.position.set(0, 0.38, 2.3);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.1, 0.08), tailLedMat);
    tl.position.set(0, 0.56, -2.25);
    thrusterGroup.add(hl, tl);
  } else if (id === '08_furgon_negro_angular') {
    const angGeo = makeExtrudedSideBody(
      [
        [-2.25, 0.06],
        [-2.2, 1.02],
        [-1.75, 1.38],
        [1.35, 1.38],
        [2.1, 0.72],
        [2.28, 0.12],
      ],
      1.98,
      0.04
    );
    const ang = new THREE.Mesh(angGeo, paintBlackVan);
    ang.rotation.y = -Math.PI / 2;
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.44, 3.25), glassMat);
    winBand.position.set(0, 1.04, 0.15);
    body.add(ang, winBand);

    [-0.88, 0.88].forEach((px) => {
      [1.28, -1.28].forEach((pz) => {
        const pod = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.88), darkChassisMat);
        pod.position.set(px, -0.06, pz);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.72), cyanCoreMat);
        bar.position.set(px, -0.18, pz);
        thrusterGroup.add(pod, bar);
      });
    });

    const hl = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.12, 0.08), headLedMat);
    hl.position.set(0, 0.38, 2.3);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.18, 0.08), tailLedMat);
    tl.position.set(0, 0.54, -2.26);
    thrusterGroup.add(hl, tl);
  } else {
    // 09_scooter_futurista_blanco
    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.74, 2.45), paintWhiteAero);
    fairing.position.set(0, 0.56, 0);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.12), glassMat);
    shield.position.set(0, 1.04, 0.75);
    shield.rotation.x = -0.38;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.22, 0.95), slateTrimMat);
    seat.position.set(0, 0.96, -0.45);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 0.1), slateTrimMat);
    handle.position.set(0, 1.08, 0.48);
    const redStripe = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.09, 2.3), paintRedAccent);
    redStripe.position.set(0, 0.46, 0);
    body.add(fairing, shield, seat, handle, redStripe);

    [0.75, -0.75].forEach((pz) => {
      addHoverPod(thrusterGroup, 0, 0.08, pz, 0.3, 0.24, darkChassisMat, cyanCoreMat);
    });

    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.08), headLedMat);
    hl.position.set(0, 0.62, 1.24);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.08), tailLedMat);
    tl.position.set(0, 0.66, -1.24);
    thrusterGroup.add(hl, tl);
  }

  optimizeStaticSubtree(tempRoot);
  const parts: CachedVehiclePart[] = [];
  tempRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !Array.isArray(obj.material)) {
      parts.push({ geo: obj.geometry, mat: obj.material });
    }
  });
  return parts;
}

const hoverGlowGeo = new THREE.PlaneGeometry(3.2, 5.2);

/**
 * Creates a procedural 3D hover vehicle faithful to the SVG catalog in
 * `_assets/hill_valley_2015_fleet_pack`. Local forward is `+Z`.
 */
export function create2015HoverVehicle(
  id: VehicleId,
  options: { allowHoverGlow?: boolean } = {}
): { root: THREE.Group; thrusterGroup: THREE.Group; glowMesh: THREE.Mesh | null } {
  let parts = vehiclePrototypeCache.get(id);
  if (!parts) {
    parts = buildHoverVehicleParts(id);
    vehiclePrototypeCache.set(id, parts);
  }

  const root = new THREE.Group();
  const thrusterGroup = new THREE.Group();
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    root.add(new THREE.Mesh(p.geo, p.mat));
  }

  const allowGlow = options.allowHoverGlow ?? true;
  let glowMesh: THREE.Mesh | null = null;
  if (allowGlow) {
    glowMesh = new THREE.Mesh(hoverGlowGeo, hoverGlowMat);
    glowMesh.rotation.x = -Math.PI / 2;
    glowMesh.position.set(0, -0.55, 0);
    root.add(glowMesh);
  }

  return { root, thrusterGroup, glowMesh };
}

interface SkywayVehicleSlot {
  archetype: VehicleArchetype2015;
  lane: LaneDepth;
  root: THREE.Group;
  glowMesh: THREE.Mesh | null;
  axis: 'x' | 'z';
  pos: number;
  laneX: number;
  baseY: number;
  laneZ: number;
  speed: number;
  minBound: number;
  maxBound: number;
  phase: number;
  pulsePhase: number;
}

export interface FlyingFleet2015System {
  group: THREE.Group;
  update: (dt: number, t: number) => void;
}

/**
 * Pre-allocated 22-vehicle 3D aerial traffic system using all 9 archetypes from
 * `hill_valley_2015_fleet_pack` across FAR, MID, and NEAR skyway corridors.
 * Strictly avoids the central gameplay corridor (|x| < 13 && y < 16).
 */
export function createFlyingFleet2015(): FlyingFleet2015System {
  const group = new THREE.Group();
  const slots: SkywayVehicleSlot[] = [];

  const spawn = (
    id: VehicleId,
    lane: LaneDepth,
    axis: 'x' | 'z',
    pos: number,
    otherA: number,
    baseY: number,
    dir: 1 | -1,
    minBound: number,
    maxBound: number,
    phase: number
  ): void => {
    const arch = ARCHETYPE_BY_ID[id];
    const laneBaseSpeed = lane === 'FAR' ? 14 : lane === 'MID' ? 19 : 25;
    const laneScale = lane === 'FAR' ? 0.65 : lane === 'MID' ? 0.85 : 1.04;
    const allowHoverGlow = lane !== 'FAR';
    const built = create2015HoverVehicle(id, { allowHoverGlow });
    built.root.scale.setScalar(laneScale * arch.naturalScaleRatio);

    if (axis === 'z') {
      built.root.position.set(otherA, baseY, pos);
      built.root.rotation.y = dir >= 0 ? 0 : Math.PI;
    } else {
      built.root.position.set(pos, baseY, otherA);
      built.root.rotation.y = dir >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    }
    group.add(built.root);

    slots.push({
      archetype: arch,
      lane,
      root: built.root,
      glowMesh: built.glowMesh,
      axis,
      pos,
      laneX: axis === 'z' ? otherA : pos,
      baseY,
      laneZ: axis === 'x' ? otherA : pos,
      speed: dir * laneBaseSpeed * arch.speedMultiplier,
      minBound,
      maxBound,
      phase,
      pulsePhase: phase * 1.7,
    });
  };

  // NEAR lanes (high lateral skyways + high Town Square cross-stream, allowHoverGlow = true)
  spawn('01_deportivo_cupe_rojo_negro', 'NEAR', 'z', -110, -19.2, 19.2, 1, -155, 28, 0.2);
  spawn('05_clasico_hover_rosa_dorado', 'NEAR', 'z', -35, -19.2, 19.6, 1, -155, 28, 1.4);
  spawn('06_descapotable_deportivo_rojo', 'NEAR', 'z', -18, 19.2, 20.4, -1, -155, 28, 2.3);
  spawn('09_scooter_futurista_blanco', 'NEAR', 'z', -95, 19.2, 21.0, -1, -155, 28, 3.1);
  spawn('03_sedan_monolitico_plateado', 'NEAR', 'x', -55, -67, 21.5, 1, -95, 95, 0.9);
  spawn('07_cupe_blanco_aerodinamico', 'NEAR', 'x', 35, -72, 22.8, -1, -95, 95, 2.7);

  // MID lanes (Town Square cross-streams over pond/mall + outer avenue corridors)
  spawn('02_furgoneta_aerea_petroleo', 'MID', 'x', -75, -88, 17.5, 1, -115, 115, 0.5);
  spawn('04_microcoche_capsula_naranja', 'MID', 'x', 20, -88, 18.2, 1, -115, 115, 1.9);
  spawn('08_furgon_negro_angular', 'MID', 'x', 60, -104, 19.4, -1, -115, 115, 2.8);
  spawn('05_clasico_hover_rosa_dorado', 'MID', 'x', -25, -104, 19.8, -1, -115, 115, 4.1);
  spawn('01_deportivo_cupe_rojo_negro', 'MID', 'z', -60, -33, 15.8, -1, -170, 24, 1.1);
  spawn('06_descapotable_deportivo_rojo', 'MID', 'z', -130, -33, 16.4, -1, -170, 24, 3.7);
  spawn('09_scooter_futurista_blanco', 'MID', 'z', -45, 33, 16.2, 1, -170, 24, 2.2);
  spawn('03_sedan_monolitico_plateado', 'MID', 'z', -120, 33, 16.8, 1, -170, 24, 4.8);

  // FAR lanes (distant high skyline skyways behind Courthouse Mall, allowHoverGlow = false)
  spawn('03_sedan_monolitico_plateado', 'FAR', 'x', -120, -162, 24.5, 1, -175, 175, 0.3);
  spawn('02_furgoneta_aerea_petroleo', 'FAR', 'x', 15, -162, 25.0, 1, -175, 175, 1.7);
  spawn('07_cupe_blanco_aerodinamico', 'FAR', 'x', 110, -182, 27.5, -1, -175, 175, 2.5);
  spawn('08_furgon_negro_angular', 'FAR', 'x', -40, -182, 28.0, -1, -175, 175, 3.9);
  spawn('04_microcoche_capsula_naranja', 'FAR', 'x', -85, -206, 31.0, 1, -175, 175, 5.1);
  spawn('07_cupe_blanco_aerodinamico', 'FAR', 'x', 50, -206, 31.6, 1, -175, 175, 0.8);
  spawn('03_sedan_monolitico_plateado', 'FAR', 'x', 95, -230, 34.2, -1, -175, 175, 2.1);
  spawn('04_microcoche_capsula_naranja', 'FAR', 'x', -30, -230, 34.6, -1, -175, 175, 4.4);

  return {
    group,
    update(dt: number, t: number): void {
      // Pulse shared hover glow softly (zero allocations)
      hoverGlowMat.opacity = 0.34 + 0.16 * Math.sin(t * 6.0);

      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        const span = s.maxBound - s.minBound;
        s.pos += s.speed * dt;
        if (s.pos < s.minBound) s.pos += span;
        else if (s.pos > s.maxBound) s.pos -= span;

        const arch = s.archetype;
        const bob = Math.sin(t * arch.hoverFrequency + s.phase) * (arch.hoverAmplitude * 0.065);
        // Clamp pitch to ±1.2° (±0.021 rad) per SPEC.md
        const pitchCos = Math.cos(t * arch.hoverFrequency + s.phase);
        const pitchRad = Math.max(-0.021, Math.min(0.021, pitchCos * 0.021));

        s.root.position.y = s.baseY + bob;
        if (s.axis === 'z') {
          s.root.position.z = s.pos;
        } else {
          s.root.position.x = s.pos;
        }
        s.root.rotation.x = s.speed >= 0 ? -pitchRad : pitchRad;
        s.root.rotation.z = Math.sin(t * 1.4 + s.pulsePhase) * 0.025;
      }
    },
  };
}
