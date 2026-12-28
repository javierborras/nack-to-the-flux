import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TEX } from '../render/textures';

export type ChassisId =
  | 'sedan_80s'
  | 'hatchback_80s'
  | 'van_80s'
  | 'jeep_cj7'
  | 'classic_50s'
  | 'sport_coupe'
  | 'monolith_sedan'
  | 'micro_pod'
  | 'roadster'
  | 'aero_coupe'
  | 'angular_van'
  | 'scooter';

export type LocomotionMode = 'ground' | 'hover';

export type EraSkinId = '1985' | '1985-alt' | '2015' | 'voyage';

export interface VehicleSkin {
  body: number;
  accent?: number;
  glass: number;
  trim: number;
  chrome: number;
  wheelHousing: number;
  rim: number;
  headlight: number;
  taillight: number;
  hoverCore: number;
  emissiveGain: number;
  seat?: number;
  roofBeacon?: number;
  hasStripe?: boolean;
}

export interface VehicleBlueprint {
  chassis: ChassisId;
  locomotion: LocomotionMode;
  skin: VehicleSkin;
  scale?: number;
  allowHoverGlow?: boolean;
  castShadow?: boolean;
}

export interface BuiltExtraVehicle {
  root: THREE.Group;
  glowMesh: THREE.Mesh | null;
}

export type TrafficLaneSpec =
  | {
      axis: 'x' | 'z';
      blueprint: VehicleBlueprint;
      pos: number;
      laneCoord: number;
      speed: number;
      minBound: number;
      maxBound: number;
      baseY?: number;
      phase?: number;
      hoverAmplitude?: number;
      hoverFrequency?: number;
    }
  | {
      axis: 'ring';
      blueprint: VehicleBlueprint;
      radius: number;
      angle: number;
      speed: number;
      centerX?: number;
      centerZ?: number;
      baseY?: number;
      phase?: number;
      hoverAmplitude?: number;
      hoverFrequency?: number;
    };

export interface TrafficSystem {
  group: THREE.Group;
  update: (dt: number, t: number) => void;
  count: number;
}

// =============================================================================
// SHARED ZERO-REFLECTION / ZERO-TRANSPARENCY MATERIALS (2 CORE + 1 HOVER GLOW)
// =============================================================================

const SHARED_EXTRA_BODY_MAT = new THREE.MeshLambertMaterial({
  color: 0xffffff,
  vertexColors: true,
});

const SHARED_EXTRA_EMISSIVE_MAT = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  vertexColors: true,
  toneMapped: false,
});

const hoverGlowGeo = new THREE.PlaneGeometry(3.2, 5.2);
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

/** Updates the shared hover glow pulse without per-vehicle allocations. */
export function pulseHoverGlow(t: number): void {
  hoverGlowMat.opacity = 0.34 + 0.16 * Math.sin(t * 6.0);
}

// =============================================================================
// ERA SKIN PRESETS
// =============================================================================

const ERA_SKIN_BASE: Record<EraSkinId, Omit<VehicleSkin, 'body'>> = {
  '1985': {
    glass: 0x223042,
    trim: 0x22262c,
    chrome: 0xd0d5dc,
    wheelHousing: 0x181b20,
    rim: 0xbcc3cc,
    headlight: 0xe8ecf2,
    taillight: 0x991b1b,
    hoverCore: 0x22d3ee,
    emissiveGain: 0.95,
  },
  '1985-alt': {
    glass: 0x0e1018,
    trim: 0x262024,
    chrome: 0x6b7078,
    wheelHousing: 0x14151a,
    rim: 0x6e737d,
    headlight: 0xffd28a,
    taillight: 0xff2b38,
    hoverCore: 0xf59e0b,
    emissiveGain: 1.55,
  },
  '2015': {
    glass: 0x101c2d,
    trim: 0x0f172a,
    chrome: 0xd8e0ea,
    wheelHousing: 0x0f172a,
    rim: 0x94a3b8,
    headlight: 0xe0f2fe,
    taillight: 0xff2a36,
    hoverCore: 0x22d3ee,
    emissiveGain: 1.6,
  },
  voyage: {
    glass: 0x101c2d,
    trim: 0x1a2234,
    chrome: 0xcbd5e1,
    wheelHousing: 0x161b24,
    rim: 0x94a3b8,
    headlight: 0xfff3d1,
    taillight: 0xff2a36,
    hoverCore: 0x38bdf8,
    emissiveGain: 1.5,
  },
};

export function createEraSkin(
  era: EraSkinId,
  bodyColor: number,
  overrides: Partial<VehicleSkin> = {}
): VehicleSkin {
  return {
    ...ERA_SKIN_BASE[era],
    body: bodyColor,
    ...overrides,
  };
}

// =============================================================================
// GEOMETRY BAKING & PROTOTYPE CACHE
// =============================================================================

interface CachedVehiclePrototype {
  opaqueGeo: THREE.BufferGeometry;
  emissiveGeo: THREE.BufferGeometry | null;
}

const prototypeCache = new Map<string, CachedVehiclePrototype>();

const _bakeCol = new THREE.Color();
const _partMat = new THREE.Matrix4();
const _partPos = new THREE.Vector3();
const _partQuat = new THREE.Quaternion();
const _partEuler = new THREE.Euler();
const _partScale = new THREE.Vector3(1, 1, 1);

interface PartPlacement {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  color: number;
  gain?: number;
  emissive?: boolean;
}

function bakeVertexColorHDR(geo: THREE.BufferGeometry, hex: number, gain = 1): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  if (!pos) return geo;
  _bakeCol.setHex(hex);
  const count = pos.count;
  const arr = new Float32Array(count * 3);
  const r = _bakeCol.r * gain;
  const g = _bakeCol.g * gain;
  const b = _bakeCol.b * gain;
  for (let i = 0; i < count; i++) {
    const o = i * 3;
    arr[o] = r;
    arr[o + 1] = g;
    arr[o + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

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

interface PartCollector {
  opaque: THREE.BufferGeometry[];
  emissive: THREE.BufferGeometry[];
  add: (rawGeo: THREE.BufferGeometry, opts: PartPlacement) => void;
}

function createPartCollector(): PartCollector {
  const opaque: THREE.BufferGeometry[] = [];
  const emissive: THREE.BufferGeometry[] = [];

  return {
    opaque,
    emissive,
    add(rawGeo: THREE.BufferGeometry, opts: PartPlacement): void {
      const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
      rawGeo.dispose();

      _partPos.set(opts.x ?? 0, opts.y ?? 0, opts.z ?? 0);
      _partEuler.set(opts.rx ?? 0, opts.ry ?? 0, opts.rz ?? 0);
      _partQuat.setFromEuler(_partEuler);
      _partMat.compose(_partPos, _partQuat, _partScale);
      g.applyMatrix4(_partMat);

      if (!g.attributes.normal) g.computeVertexNormals();
      for (const attr of Object.keys(g.attributes)) {
        if (attr !== 'position' && attr !== 'normal') {
          g.deleteAttribute(attr);
        }
      }

      bakeVertexColorHDR(g, opts.color, opts.gain ?? 1);
      if (opts.emissive) {
        emissive.push(g);
      } else {
        opaque.push(g);
      }
    },
  };
}

function mergePreparedGeometries(list: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (list.length === 0) return null;
  if (list.length === 1) return list[0];
  const merged = mergeGeometries(list, false);
  for (let i = 0; i < list.length; i++) list[i].dispose();
  return merged;
}

// =============================================================================
// CHASSIS + LOCOMOTION KIT SPECIFICATIONS
// =============================================================================

type PodStyle = 'round' | 'rect' | 'rail';

interface ChassisAnchorSpec {
  wheels: ReadonlyArray<readonly [number, number]>;
  wheelRadius: number;
  wheelWidth: number;
  podStyle: PodStyle;
  groundBodyOffsetY: number;
  hoverBodyOffsetY: number;
  hoverPodY: number;
}

const CHASSIS_ANCHORS: Record<ChassisId, ChassisAnchorSpec> = {
  sedan_80s: {
    wheels: [[-0.9, 1.36], [0.9, 1.36], [-0.9, -1.36], [0.9, -1.36]],
    wheelRadius: 0.35,
    wheelWidth: 0.22,
    podStyle: 'round',
    groundBodyOffsetY: 0,
    hoverBodyOffsetY: -0.18,
    hoverPodY: 0.06,
  },
  hatchback_80s: {
    wheels: [[-0.84, 1.2], [0.84, 1.2], [-0.84, -1.2], [0.84, -1.2]],
    wheelRadius: 0.34,
    wheelWidth: 0.22,
    podStyle: 'round',
    groundBodyOffsetY: 0,
    hoverBodyOffsetY: -0.18,
    hoverPodY: 0.06,
  },
  van_80s: {
    wheels: [[-0.92, 1.32], [0.92, 1.32], [-0.92, -1.32], [0.92, -1.32]],
    wheelRadius: 0.38,
    wheelWidth: 0.24,
    podStyle: 'rect',
    groundBodyOffsetY: 0,
    hoverBodyOffsetY: -0.24,
    hoverPodY: -0.08,
  },
  jeep_cj7: {
    wheels: [[-0.92, 1.18], [0.92, 1.18], [-0.92, -1.18], [0.92, -1.18]],
    wheelRadius: 0.4,
    wheelWidth: 0.26,
    podStyle: 'round',
    groundBodyOffsetY: 0,
    hoverBodyOffsetY: -0.22,
    hoverPodY: 0.06,
  },
  classic_50s: {
    wheels: [[-0.92, 1.32], [0.92, 1.32], [-0.92, -1.32], [0.92, -1.32]],
    wheelRadius: 0.36,
    wheelWidth: 0.22,
    podStyle: 'round',
    groundBodyOffsetY: 0.18,
    hoverBodyOffsetY: 0,
    hoverPodY: 0.0,
  },
  sport_coupe: {
    wheels: [[-0.9, 1.25], [0.9, 1.25], [-0.9, -1.25], [0.9, -1.25]],
    wheelRadius: 0.34,
    wheelWidth: 0.22,
    podStyle: 'round',
    groundBodyOffsetY: 0.22,
    hoverBodyOffsetY: 0,
    hoverPodY: 0.08,
  },
  monolith_sedan: {
    wheels: [[-0.9, 1.3], [0.9, 1.3], [-0.9, -1.3], [0.9, -1.3]],
    wheelRadius: 0.34,
    wheelWidth: 0.22,
    podStyle: 'rail',
    groundBodyOffsetY: 0.22,
    hoverBodyOffsetY: 0,
    hoverPodY: -0.1,
  },
  micro_pod: {
    wheels: [[-0.82, 0.85], [0.82, 0.85], [-0.82, -0.85], [0.82, -0.85]],
    wheelRadius: 0.3,
    wheelWidth: 0.2,
    podStyle: 'round',
    groundBodyOffsetY: 0.16,
    hoverBodyOffsetY: 0,
    hoverPodY: 0.14,
  },
  roadster: {
    wheels: [[-0.9, 1.25], [0.9, 1.25], [-0.9, -1.25], [0.9, -1.25]],
    wheelRadius: 0.34,
    wheelWidth: 0.22,
    podStyle: 'round',
    groundBodyOffsetY: 0.22,
    hoverBodyOffsetY: 0,
    hoverPodY: 0.06,
  },
  aero_coupe: {
    wheels: [[-0.88, 1.22], [0.88, 1.22], [-0.88, -1.22], [0.88, -1.22]],
    wheelRadius: 0.34,
    wheelWidth: 0.22,
    podStyle: 'round',
    groundBodyOffsetY: 0.22,
    hoverBodyOffsetY: 0,
    hoverPodY: 0.06,
  },
  angular_van: {
    wheels: [[-0.88, 1.28], [0.88, 1.28], [-0.88, -1.28], [0.88, -1.28]],
    wheelRadius: 0.36,
    wheelWidth: 0.24,
    podStyle: 'rect',
    groundBodyOffsetY: 0.24,
    hoverBodyOffsetY: 0,
    hoverPodY: -0.06,
  },
  scooter: {
    wheels: [[0, 0.75], [0, -0.75]],
    wheelRadius: 0.28,
    wheelWidth: 0.18,
    podStyle: 'round',
    groundBodyOffsetY: 0.18,
    hoverBodyOffsetY: 0,
    hoverPodY: 0.08,
  },
};

function addGroundWheelKit(
  parts: PartCollector,
  spec: ChassisAnchorSpec,
  skin: VehicleSkin
): void {
  const r = spec.wheelRadius;
  const w = spec.wheelWidth;
  for (let i = 0; i < spec.wheels.length; i++) {
    const [wx, wz] = spec.wheels[i];
    parts.add(new THREE.CylinderGeometry(r, r, w, 14), {
      x: wx,
      y: r,
      z: wz,
      rz: Math.PI / 2,
      color: skin.wheelHousing,
    });
    parts.add(new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.02, 10), {
      x: wx,
      y: r,
      z: wz,
      rz: Math.PI / 2,
      color: skin.rim,
    });
  }
}

function addHoverThrusterKit(
  parts: PartCollector,
  chassis: ChassisId,
  spec: ChassisAnchorSpec,
  skin: VehicleSkin
): void {
  const gain = skin.emissiveGain;
  if (spec.podStyle === 'rail') {
    const rails = [-0.86, 0.86];
    for (let i = 0; i < rails.length; i++) {
      parts.add(new THREE.BoxGeometry(0.14, 0.07, 3.6), {
        x: rails[i],
        y: spec.hoverPodY,
        z: 0,
        color: skin.hoverCore,
        gain,
        emissive: true,
      });
    }
    return;
  }

  if (spec.podStyle === 'rect') {
    for (let i = 0; i < spec.wheels.length; i++) {
      const [px, pz] = spec.wheels[i];
      parts.add(new THREE.BoxGeometry(0.46, 0.22, 0.86), {
        x: px,
        y: spec.hoverPodY,
        z: pz,
        color: skin.wheelHousing,
      });
      parts.add(new THREE.BoxGeometry(0.38, 0.06, 0.72), {
        x: px,
        y: spec.hoverPodY - 0.12,
        z: pz,
        color: skin.hoverCore,
        gain,
        emissive: true,
      });
    }
    return;
  }

  const podRadius = chassis === 'scooter' ? 0.3 : chassis === 'micro_pod' ? 0.34 : 0.36;
  const podHeight = chassis === 'scooter' || chassis === 'micro_pod' ? 0.24 : 0.22;
  for (let i = 0; i < spec.wheels.length; i++) {
    const [px, pz] = spec.wheels[i];
    parts.add(new THREE.CylinderGeometry(podRadius, podRadius * 0.9, podHeight, 12), {
      x: px,
      y: spec.hoverPodY,
      z: pz,
      color: skin.wheelHousing,
    });
    parts.add(new THREE.TorusGeometry(podRadius * 0.86, 0.045, 6, 16), {
      x: px,
      y: spec.hoverPodY - podHeight * 0.52,
      z: pz,
      rx: Math.PI / 2,
      color: skin.hoverCore,
      gain,
      emissive: true,
    });
    parts.add(new THREE.CircleGeometry(podRadius * 0.72, 12), {
      x: px,
      y: spec.hoverPodY - podHeight * 0.51,
      z: pz,
      rx: Math.PI / 2,
      color: skin.hoverCore,
      gain,
      emissive: true,
    });
  }
}

function buildChassisParts(
  parts: PartCollector,
  chassis: ChassisId,
  yOff: number,
  skin: VehicleSkin
): void {
  const gain = skin.emissiveGain;

  if (chassis === 'sedan_80s') {
    parts.add(new THREE.BoxGeometry(1.84, 0.64, 4.45), { y: 0.64 + yOff, color: skin.body });
    parts.add(new THREE.BoxGeometry(1.62, 0.52, 2.05), { y: 1.18 + yOff, z: -0.15, color: skin.body });
    parts.add(new THREE.BoxGeometry(1.66, 0.4, 1.88), { y: 1.18 + yOff, z: -0.15, color: skin.glass });
    parts.add(new THREE.BoxGeometry(1.88, 0.18, 0.14), { y: 0.42 + yOff, z: 2.24, color: skin.chrome });
    parts.add(new THREE.BoxGeometry(1.88, 0.18, 0.14), { y: 0.42 + yOff, z: -2.24, color: skin.chrome });
    if (skin.hasStripe && skin.accent !== undefined) {
      parts.add(new THREE.BoxGeometry(1.88, 0.11, 4.46), { y: 0.62 + yOff, color: skin.accent });
    }
    if (skin.roofBeacon !== undefined) {
      parts.add(new THREE.BoxGeometry(0.68, 0.12, 0.24), {
        y: 1.5 + yOff,
        z: -0.05,
        color: skin.roofBeacon,
        gain,
        emissive: true,
      });
    }
    [-0.56, 0.56].forEach((lx) => {
      parts.add(new THREE.BoxGeometry(0.28, 0.14, 0.06), {
        x: lx,
        y: 0.72 + yOff,
        z: 2.23,
        color: skin.headlight,
        gain,
        emissive: true,
      });
      parts.add(new THREE.BoxGeometry(0.34, 0.14, 0.06), {
        x: lx,
        y: 0.72 + yOff,
        z: -2.23,
        color: skin.taillight,
        gain,
        emissive: true,
      });
    });
    return;
  }

  if (chassis === 'hatchback_80s') {
    parts.add(new THREE.BoxGeometry(1.74, 0.62, 3.85), { y: 0.62 + yOff, color: skin.body });
    parts.add(new THREE.BoxGeometry(1.56, 0.54, 2.15), { y: 1.16 + yOff, z: -0.45, color: skin.body });
    parts.add(new THREE.BoxGeometry(1.6, 0.42, 1.98), { y: 1.16 + yOff, z: -0.45, color: skin.glass });
    parts.add(new THREE.BoxGeometry(1.78, 0.16, 0.12), { y: 0.42 + yOff, z: 1.95, color: skin.trim });
    parts.add(new THREE.BoxGeometry(1.78, 0.16, 0.12), { y: 0.42 + yOff, z: -1.95, color: skin.trim });
    if (skin.roofBeacon !== undefined) {
      parts.add(new THREE.BoxGeometry(0.56, 0.11, 0.22), {
        y: 1.48 + yOff,
        z: -0.35,
        color: skin.roofBeacon,
        gain,
        emissive: true,
      });
    }
    [-0.56, 0.56].forEach((lx) => {
      parts.add(new THREE.BoxGeometry(0.28, 0.14, 0.06), {
        x: lx,
        y: 0.72 + yOff,
        z: 1.93,
        color: skin.headlight,
        gain,
        emissive: true,
      });
      parts.add(new THREE.BoxGeometry(0.34, 0.14, 0.06), {
        x: lx,
        y: 0.72 + yOff,
        z: -1.93,
        color: skin.taillight,
        gain,
        emissive: true,
      });
    });
    return;
  }

  if (chassis === 'van_80s') {
    parts.add(new THREE.BoxGeometry(1.98, 1.34, 4.45), { y: 0.96 + yOff, color: skin.body });
    parts.add(new THREE.BoxGeometry(2.02, 0.52, 1.15), { y: 1.26 + yOff, z: 1.35, color: skin.glass });
    parts.add(new THREE.BoxGeometry(2.02, 0.48, 1.25), { y: 1.26 + yOff, z: -0.05, color: skin.glass });
    parts.add(new THREE.BoxGeometry(2.04, 0.2, 4.3), { y: 0.34 + yOff, color: skin.trim });
    parts.add(new THREE.BoxGeometry(2.02, 0.18, 0.14), { y: 0.42 + yOff, z: 2.26, color: skin.chrome });
    parts.add(new THREE.BoxGeometry(2.02, 0.18, 0.14), { y: 0.42 + yOff, z: -2.26, color: skin.chrome });
    if (skin.hasStripe && skin.accent !== undefined) {
      parts.add(new THREE.BoxGeometry(2.03, 0.1, 4.46), { y: 0.62 + yOff, color: skin.accent });
      parts.add(new THREE.BoxGeometry(1.6, 0.1, 2.8), { y: 1.68 + yOff, z: -0.2, color: skin.trim });
      parts.add(new THREE.CylinderGeometry(0.02, 0.03, 0.42, 6), {
        x: 0.65,
        y: 1.86 + yOff,
        z: -1.9,
        color: skin.trim,
      });
      parts.add(new THREE.SphereGeometry(0.05, 6, 6), {
        x: 0.65,
        y: 2.08 + yOff,
        z: -1.9,
        color: skin.taillight,
        gain,
        emissive: true,
      });
    }
    if (skin.roofBeacon !== undefined) {
      parts.add(new THREE.BoxGeometry(0.45, 0.12, 0.24), {
        y: 1.78 + yOff,
        z: 0.95,
        color: skin.roofBeacon,
        gain,
        emissive: true,
      });
    }
    [-0.56, 0.56].forEach((lx) => {
      parts.add(new THREE.BoxGeometry(0.32, 0.16, 0.08), {
        x: lx,
        y: 0.68 + yOff,
        z: 2.25,
        color: skin.headlight,
        gain,
        emissive: true,
      });
      parts.add(new THREE.BoxGeometry(0.36, 0.2, 0.08), {
        x: lx,
        y: 0.78 + yOff,
        z: -2.25,
        color: skin.taillight,
        gain,
        emissive: true,
      });
    });
    return;
  }

  if (chassis === 'jeep_cj7') {
    const seatColor = skin.seat ?? 0x7c1f1f;
    parts.add(new THREE.BoxGeometry(1.72, 0.68, 3.65), { y: 0.72 + yOff, color: skin.body });
    parts.add(new THREE.BoxGeometry(1.6, 0.38, 1.35), { y: 1.08 + yOff, z: 1.12, color: skin.body });
    parts.add(new THREE.BoxGeometry(1.42, 0.5, 0.1), { y: 0.96 + yOff, z: 1.82, color: skin.body });
    [-0.4, 0.4].forEach((sx) => {
      parts.add(new THREE.BoxGeometry(0.55, 0.65, 0.55), { x: sx, y: 1.15 + yOff, z: -0.2, color: seatColor });
    });
    parts.add(new THREE.BoxGeometry(1.56, 0.64, 0.08), {
      y: 1.46 + yOff,
      z: 0.42,
      rx: -0.24,
      color: skin.trim,
    });
    parts.add(new THREE.BoxGeometry(1.4, 0.48, 0.1), {
      y: 1.46 + yOff,
      z: 0.42,
      rx: -0.24,
      color: skin.glass,
    });
    [-0.72, 0.72].forEach((rx) => {
      parts.add(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), {
        x: rx,
        y: 1.48 + yOff,
        z: -0.55,
        color: skin.trim,
      });
    });
    parts.add(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8), {
      y: 1.92 + yOff,
      z: -0.55,
      rz: Math.PI / 2,
      color: skin.trim,
    });
    [-0.88, 0.88].forEach((fx) => {
      [-1.18, 1.18].forEach((fz) => {
        parts.add(new THREE.BoxGeometry(0.18, 0.18, 0.85), {
          x: fx,
          y: 0.88 + yOff,
          z: fz,
          color: skin.trim,
        });
      });
    });
    parts.add(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 14), {
      y: 0.88 + yOff,
      z: -1.94,
      rx: Math.PI / 2,
      color: skin.wheelHousing,
    });
    [-0.56, 0.56].forEach((lx) => {
      parts.add(new THREE.BoxGeometry(0.28, 0.14, 0.06), {
        x: lx,
        y: 0.84 + yOff,
        z: 1.85,
        color: skin.headlight,
        gain,
        emissive: true,
      });
      parts.add(new THREE.BoxGeometry(0.34, 0.14, 0.06), {
        x: lx,
        y: 0.74 + yOff,
        z: -1.84,
        color: skin.taillight,
        gain,
        emissive: true,
      });
    });
    return;
  }

  if (chassis === 'classic_50s') {
    const accent = skin.accent ?? skin.trim;
    parts.add(new THREE.BoxGeometry(1.88, 0.62, 4.65), { y: 0.44 + yOff, color: skin.body });
    parts.add(new THREE.BoxGeometry(1.56, 0.48, 2.05), { y: 0.96 + yOff, z: -0.1, color: accent });
    parts.add(new THREE.BoxGeometry(1.62, 0.36, 1.82), { y: 0.96 + yOff, z: -0.1, color: skin.glass });
    parts.add(new THREE.BoxGeometry(1.94, 0.08, 4.55), { y: 0.52 + yOff, color: skin.chrome });
    parts.add(new THREE.BoxGeometry(1.96, 0.18, 0.18), { y: 0.24 + yOff, z: 2.38, color: skin.chrome });
    parts.add(new THREE.BoxGeometry(1.96, 0.18, 0.18), { y: 0.24 + yOff, z: -2.38, color: skin.chrome });
    parts.add(new THREE.BoxGeometry(1.68, 0.14, 3.45), { y: 0.08 + yOff, color: skin.wheelHousing });
    [-0.84, 0.84].forEach((fx) => {
      parts.add(new THREE.BoxGeometry(0.12, 0.36, 1.05), {
        x: fx,
        y: 0.84 + yOff,
        z: -1.8,
        rx: 0.16,
        color: skin.body,
      });
    });
    [-0.66, 0.66].forEach((lx) => {
      parts.add(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10), {
        x: lx,
        y: 0.5 + yOff,
        z: 2.35,
        rx: Math.PI / 2,
        color: skin.headlight,
        gain,
        emissive: true,
      });
      parts.add(new THREE.BoxGeometry(0.14, 0.28, 0.08), {
        x: lx * 1.24,
        y: 0.78 + yOff,
        z: -2.35,
        color: skin.taillight,
        gain,
        emissive: true,
      });
    });
    return;
  }

  if (chassis === 'sport_coupe') {
    const accent = skin.accent ?? skin.trim;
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
    parts.add(hullGeo, { y: yOff, ry: -Math.PI / 2, color: skin.body });
    parts.add(new THREE.BoxGeometry(1.56, 0.34, 1.85), { y: 0.94 + yOff, z: -0.15, color: accent });
    parts.add(new THREE.BoxGeometry(1.62, 0.28, 1.6), { y: 0.88 + yOff, z: -0.1, color: skin.glass });
    parts.add(new THREE.BoxGeometry(0.75, 0.05, 1.15), {
      y: 0.62 + yOff,
      z: 1.38,
      rx: 0.22,
      color: accent,
    });
    parts.add(new THREE.BoxGeometry(1.94, 0.14, 4.15), { y: 0.02 + yOff, color: accent });
    parts.add(new THREE.BoxGeometry(1.88, 0.08, 0.36), { y: 1.04 + yOff, z: -2.05, color: accent });
    [-0.65, 0.65].forEach((sx) => {
      parts.add(new THREE.BoxGeometry(0.08, 0.34, 0.2), {
        x: sx,
        y: 0.86 + yOff,
        z: -2.0,
        color: skin.body,
      });
    });
    parts.add(new THREE.BoxGeometry(1.5, 0.09, 0.08), {
      y: 0.38 + yOff,
      z: 2.28,
      color: skin.headlight,
      gain,
      emissive: true,
    });
    parts.add(new THREE.BoxGeometry(1.66, 0.11, 0.08), {
      y: 0.56 + yOff,
      z: -2.2,
      color: skin.taillight,
      gain,
      emissive: true,
    });
    return;
  }

  if (chassis === 'monolith_sedan') {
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
    parts.add(wedgeGeo, { y: yOff, ry: -Math.PI / 2, color: skin.body });
    parts.add(new THREE.BoxGeometry(1.56, 0.38, 2.45), { y: 0.88 + yOff, z: -0.05, color: skin.glass });
    parts.add(new THREE.BoxGeometry(0.55, 0.12, 0.35), { y: 1.14 + yOff, z: -0.35, color: skin.trim });
    parts.add(new THREE.BoxGeometry(1.94, 0.18, 4.3), { y: 0.0 + yOff, color: skin.trim });
    parts.add(new THREE.SphereGeometry(0.06, 6, 6), {
      y: 1.22 + yOff,
      z: -0.35,
      color: skin.hoverCore,
      gain,
      emissive: true,
    });
    parts.add(new THREE.BoxGeometry(1.65, 0.08, 0.08), {
      y: 0.32 + yOff,
      z: 2.38,
      color: skin.headlight,
      gain,
      emissive: true,
    });
    parts.add(new THREE.BoxGeometry(1.72, 0.09, 0.08), {
      y: 0.58 + yOff,
      z: -2.26,
      color: skin.taillight,
      gain,
      emissive: true,
    });
    return;
  }

  if (chassis === 'micro_pod') {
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
    parts.add(capGeo, { y: yOff, ry: -Math.PI / 2, color: skin.body });
    parts.add(new THREE.BoxGeometry(1.42, 0.56, 2.15), { y: 1.0 + yOff, color: skin.glass });
    parts.add(new THREE.BoxGeometry(1.46, 0.18, 2.5), { y: 0.04 + yOff, color: skin.trim });
    parts.add(new THREE.BoxGeometry(1.05, 0.14, 0.08), {
      y: 0.48 + yOff,
      z: 1.62,
      color: skin.headlight,
      gain,
      emissive: true,
    });
    parts.add(new THREE.BoxGeometry(1.05, 0.14, 0.08), {
      y: 0.48 + yOff,
      z: -1.62,
      color: skin.taillight,
      gain,
      emissive: true,
    });
    return;
  }

  if (chassis === 'roadster') {
    const seatColor = skin.seat ?? skin.trim;
    parts.add(new THREE.BoxGeometry(1.86, 0.56, 4.35), { y: 0.38 + yOff, color: skin.body });
    parts.add(new THREE.BoxGeometry(1.66, 0.44, 0.08), {
      y: 0.82 + yOff,
      z: 0.68,
      rx: -0.52,
      color: skin.glass,
    });
    parts.add(new THREE.BoxGeometry(1.44, 0.34, 0.1), { y: 0.82 + yOff, z: -0.78, color: skin.trim });
    [-0.42, 0.42].forEach((sx) => {
      parts.add(new THREE.BoxGeometry(0.48, 0.42, 0.34), {
        x: sx,
        y: 0.76 + yOff,
        z: -0.28,
        color: seatColor,
      });
    });
    parts.add(new THREE.BoxGeometry(1.92, 0.09, 0.42), { y: 1.06 + yOff, z: -1.96, color: skin.body });
    [-0.64, 0.64].forEach((sx) => {
      parts.add(new THREE.BoxGeometry(0.08, 0.4, 0.22), {
        x: sx,
        y: 0.85 + yOff,
        z: -1.94,
        color: skin.body,
      });
    });
    parts.add(new THREE.BoxGeometry(1.88, 0.14, 4.05), { y: 0.04 + yOff, color: skin.trim });
    parts.add(new THREE.BoxGeometry(1.5, 0.1, 0.08), {
      y: 0.4 + yOff,
      z: 2.2,
      color: skin.headlight,
      gain,
      emissive: true,
    });
    parts.add(new THREE.BoxGeometry(1.62, 0.12, 0.08), {
      y: 0.48 + yOff,
      z: -2.2,
      color: skin.taillight,
      gain,
      emissive: true,
    });
    return;
  }

  if (chassis === 'aero_coupe') {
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
    parts.add(aeroGeo, { y: yOff, ry: -Math.PI / 2, color: skin.body });
    parts.add(new THREE.BoxGeometry(1.54, 0.36, 2.15), { y: 0.9 + yOff, z: -0.05, color: skin.glass });
    parts.add(new THREE.BoxGeometry(1.88, 0.14, 4.05), { y: 0.02 + yOff, color: skin.trim });
    parts.add(new THREE.BoxGeometry(1.58, 0.08, 0.08), {
      y: 0.38 + yOff,
      z: 2.3,
      color: skin.headlight,
      gain,
      emissive: true,
    });
    parts.add(new THREE.BoxGeometry(1.66, 0.1, 0.08), {
      y: 0.56 + yOff,
      z: -2.25,
      color: skin.taillight,
      gain,
      emissive: true,
    });
    return;
  }

  if (chassis === 'angular_van') {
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
    parts.add(angGeo, { y: yOff, ry: -Math.PI / 2, color: skin.body });
    parts.add(new THREE.BoxGeometry(2.04, 0.44, 3.25), { y: 1.04 + yOff, z: 0.15, color: skin.glass });
    if (skin.roofBeacon !== undefined) {
      parts.add(new THREE.BoxGeometry(0.45, 0.12, 0.24), {
        y: 1.48 + yOff,
        z: 0.85,
        color: skin.roofBeacon,
        gain,
        emissive: true,
      });
    }
    parts.add(new THREE.BoxGeometry(1.56, 0.12, 0.08), {
      y: 0.38 + yOff,
      z: 2.3,
      color: skin.headlight,
      gain,
      emissive: true,
    });
    parts.add(new THREE.BoxGeometry(1.66, 0.18, 0.08), {
      y: 0.54 + yOff,
      z: -2.26,
      color: skin.taillight,
      gain,
      emissive: true,
    });
    return;
  }

  // scooter
  const accent = skin.accent ?? 0xef4444;
  parts.add(new THREE.BoxGeometry(0.84, 0.74, 2.45), { y: 0.56 + yOff, color: skin.body });
  parts.add(new THREE.BoxGeometry(0.68, 0.44, 0.12), {
    y: 1.04 + yOff,
    z: 0.75,
    rx: -0.38,
    color: skin.glass,
  });
  parts.add(new THREE.BoxGeometry(0.58, 0.22, 0.95), { y: 0.96 + yOff, z: -0.45, color: skin.trim });
  parts.add(new THREE.BoxGeometry(1.06, 0.08, 0.1), { y: 1.08 + yOff, z: 0.48, color: skin.trim });
  parts.add(new THREE.BoxGeometry(0.88, 0.09, 2.3), { y: 0.46 + yOff, color: accent });
  parts.add(new THREE.BoxGeometry(0.52, 0.14, 0.08), {
    y: 0.62 + yOff,
    z: 1.24,
    color: skin.headlight,
    gain,
    emissive: true,
  });
  parts.add(new THREE.BoxGeometry(0.46, 0.12, 0.08), {
    y: 0.66 + yOff,
    z: -1.24,
    color: skin.taillight,
    gain,
    emissive: true,
  });
}

function getCacheKey(blueprint: VehicleBlueprint): string {
  const s = blueprint.skin;
  return [
    blueprint.chassis,
    blueprint.locomotion,
    s.body,
    s.accent ?? -1,
    s.glass,
    s.trim,
    s.chrome,
    s.wheelHousing,
    s.rim,
    s.headlight,
    s.taillight,
    s.hoverCore,
    s.emissiveGain,
    s.seat ?? -1,
    s.roofBeacon ?? -1,
    s.hasStripe ? 1 : 0,
  ].join('|');
}

function getOrBuildPrototype(blueprint: VehicleBlueprint): CachedVehiclePrototype {
  const key = getCacheKey(blueprint);
  const existing = prototypeCache.get(key);
  if (existing) return existing;

  const parts = createPartCollector();
  const anchor = CHASSIS_ANCHORS[blueprint.chassis];
  const yOff =
    blueprint.locomotion === 'ground' ? anchor.groundBodyOffsetY : anchor.hoverBodyOffsetY;

  buildChassisParts(parts, blueprint.chassis, yOff, blueprint.skin);
  if (blueprint.locomotion === 'ground') {
    addGroundWheelKit(parts, anchor, blueprint.skin);
  } else {
    addHoverThrusterKit(parts, blueprint.chassis, anchor, blueprint.skin);
  }

  const opaqueGeo =
    mergePreparedGeometries(parts.opaque) ?? new THREE.BoxGeometry(1, 0.5, 2);
  const emissiveGeo = mergePreparedGeometries(parts.emissive);

  const built: CachedVehiclePrototype = { opaqueGeo, emissiveGeo };
  prototypeCache.set(key, built);
  return built;
}

// =============================================================================
// VEHICLE FACTORY & ZERO-GC TRAFFIC LANE SYSTEM
// =============================================================================

/**
 * Instantiates a lightweight procedural background vehicle from cached geometry.
 * Local forward is `+Z`. Guaranteed 1–2 draw calls (plus optional additive hover glow).
 */
export function createExtraVehicle(blueprint: VehicleBlueprint): BuiltExtraVehicle {
  const proto = getOrBuildPrototype(blueprint);
  const root = new THREE.Group();

  const opaqueMesh = new THREE.Mesh(proto.opaqueGeo, SHARED_EXTRA_BODY_MAT);
  opaqueMesh.castShadow = blueprint.castShadow ?? false;
  root.add(opaqueMesh);

  if (proto.emissiveGeo) {
    const emissiveMesh = new THREE.Mesh(proto.emissiveGeo, SHARED_EXTRA_EMISSIVE_MAT);
    root.add(emissiveMesh);
  }

  let glowMesh: THREE.Mesh | null = null;
  if (blueprint.locomotion === 'hover' && (blueprint.allowHoverGlow ?? true)) {
    glowMesh = new THREE.Mesh(hoverGlowGeo, hoverGlowMat);
    glowMesh.rotation.x = -Math.PI / 2;
    glowMesh.position.set(0, -0.55, 0);
    root.add(glowMesh);
  }

  if (blueprint.scale !== undefined && blueprint.scale !== 1) {
    root.scale.setScalar(blueprint.scale);
  }

  return { root, glowMesh };
}

interface TrafficSlot {
  root: THREE.Group;
  locomotion: LocomotionMode;
  axis: 'x' | 'z' | 'ring';
  pos: number;
  laneCoord: number;
  baseY: number;
  speed: number;
  minBound: number;
  maxBound: number;
  radius: number;
  angle: number;
  centerX: number;
  centerZ: number;
  phase: number;
  pulsePhase: number;
  hoverAmplitude: number;
  hoverFrequency: number;
}

/**
 * Pre-allocated ambient vehicle traffic system supporting ground lanes and aerial hover corridors.
 * Zero heap allocations inside `update(dt, t)`.
 */
export function createTrafficSystem(specs: ReadonlyArray<TrafficLaneSpec>): TrafficSystem {
  const group = new THREE.Group();
  const slots: TrafficSlot[] = [];
  let hasHover = false;

  for (let i = 0; i < specs.length; i++) {
    const spec = specs[i];
    const built = createExtraVehicle(spec.blueprint);
    const root = built.root;
    root.rotation.order = 'YXZ';

    const baseY = spec.baseY ?? 0;
    const phase = spec.phase ?? i * 0.9;
    const hoverAmplitude = spec.hoverAmplitude ?? 3.5;
    const hoverFrequency = spec.hoverFrequency ?? 2.8;

    if (spec.blueprint.locomotion === 'hover') hasHover = true;

    if (spec.axis === 'ring') {
      const cx = spec.centerX ?? 0;
      const cz = spec.centerZ ?? 0;
      const x = cx + Math.cos(spec.angle) * spec.radius;
      const z = cz + Math.sin(spec.angle) * spec.radius;
      root.position.set(x, baseY, z);
      root.rotation.y = spec.speed >= 0 ? -spec.angle : Math.PI - spec.angle;
      group.add(root);

      slots.push({
        root,
        locomotion: spec.blueprint.locomotion,
        axis: 'ring',
        pos: 0,
        laneCoord: 0,
        baseY,
        speed: spec.speed,
        minBound: 0,
        maxBound: 0,
        radius: spec.radius,
        angle: spec.angle,
        centerX: cx,
        centerZ: cz,
        phase,
        pulsePhase: phase * 1.7,
        hoverAmplitude,
        hoverFrequency,
      });
    } else {
      if (spec.axis === 'z') {
        root.position.set(spec.laneCoord, baseY, spec.pos);
        root.rotation.y = spec.speed >= 0 ? 0 : Math.PI;
      } else {
        root.position.set(spec.pos, baseY, spec.laneCoord);
        root.rotation.y = spec.speed >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      }
      group.add(root);

      slots.push({
        root,
        locomotion: spec.blueprint.locomotion,
        axis: spec.axis,
        pos: spec.pos,
        laneCoord: spec.laneCoord,
        baseY,
        speed: spec.speed,
        minBound: spec.minBound,
        maxBound: spec.maxBound,
        radius: 0,
        angle: 0,
        centerX: 0,
        centerZ: 0,
        phase,
        pulsePhase: phase * 1.7,
        hoverAmplitude,
        hoverFrequency,
      });
    }
  }

  return {
    group,
    count: slots.length,
    update(dt: number, t: number): void {
      if (hasHover) pulseHoverGlow(t);

      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];

        if (s.axis === 'ring') {
          s.angle += (s.speed / s.radius) * dt;
          s.root.position.x = s.centerX + Math.cos(s.angle) * s.radius;
          s.root.position.z = s.centerZ + Math.sin(s.angle) * s.radius;
          s.root.rotation.y = s.speed >= 0 ? -s.angle : Math.PI - s.angle;
        } else {
          const span = s.maxBound - s.minBound;
          s.pos += s.speed * dt;
          if (s.pos < s.minBound) s.pos += span;
          else if (s.pos > s.maxBound) s.pos -= span;

          if (s.axis === 'z') {
            s.root.position.z = s.pos;
          } else {
            s.root.position.x = s.pos;
          }
        }

        if (s.locomotion === 'hover') {
          const bob = Math.sin(t * s.hoverFrequency + s.phase) * (s.hoverAmplitude * 0.065);
          const pitchCos = Math.cos(t * s.hoverFrequency + s.phase);
          const pitchRad = Math.max(-0.021, Math.min(0.021, pitchCos * 0.021));
          s.root.position.y = s.baseY + bob;
          s.root.rotation.x = s.speed >= 0 ? -pitchRad : pitchRad;
          s.root.rotation.z = Math.sin(t * 1.4 + s.pulsePhase) * 0.025;
        }
      }
    },
  };
}
