import * as THREE from 'three';
import {
  createEraSkin,
  createExtraVehicle,
  createTrafficSystem,
  type TrafficLaneSpec,
  type VehicleBlueprint,
} from '../../models/vehicleBlueprint';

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

const BLUEPRINT_BY_ID: Record<VehicleId, VehicleBlueprint> = {
  '01_deportivo_cupe_rojo_negro': {
    chassis: 'sport_coupe',
    locomotion: 'hover',
    skin: createEraSkin('2015', 0xc1121f, { accent: 0x0f172a }),
  },
  '02_furgoneta_aerea_petroleo': {
    chassis: 'van_80s',
    locomotion: 'hover',
    skin: createEraSkin('2015', 0x115e59, {
      accent: 0xca8a04,
      trim: 0x2a3444,
      wheelHousing: 0x2a3444,
      hasStripe: true,
      roofBeacon: 0xf59e0b,
    }),
  },
  '03_sedan_monolitico_plateado': {
    chassis: 'monolith_sedan',
    locomotion: 'hover',
    skin: createEraSkin('2015', 0x9aa6b5, {
      trim: 0x2a3444,
      hoverCore: 0x38bdf8,
    }),
  },
  '04_microcoche_capsula_naranja': {
    chassis: 'micro_pod',
    locomotion: 'hover',
    skin: createEraSkin('2015', 0xea580c),
  },
  '05_clasico_hover_rosa_dorado': {
    chassis: 'classic_50s',
    locomotion: 'hover',
    skin: createEraSkin('2015', 0xf472b6, {
      accent: 0x0f172a,
      wheelHousing: 0xd99b1e,
      hoverCore: 0xf59e0b,
    }),
  },
  '06_descapotable_deportivo_rojo': {
    chassis: 'roadster',
    locomotion: 'hover',
    skin: createEraSkin('2015', 0xdc2626, {
      trim: 0x2a3444,
      seat: 0x2a3444,
      wheelHousing: 0xdc2626,
    }),
  },
  '07_cupe_blanco_aerodinamico': {
    chassis: 'aero_coupe',
    locomotion: 'hover',
    skin: createEraSkin('2015', 0xe2e8f0, {
      trim: 0x2a3444,
      hoverCore: 0x38bdf8,
    }),
  },
  '08_furgon_negro_angular': {
    chassis: 'angular_van',
    locomotion: 'hover',
    skin: createEraSkin('2015', 0x1e293b),
  },
  '09_scooter_futurista_blanco': {
    chassis: 'scooter',
    locomotion: 'hover',
    skin: createEraSkin('2015', 0xe2e8f0, {
      accent: 0xef4444,
      trim: 0x2a3444,
    }),
  },
};

/**
 * Creates a procedural 3D hover vehicle faithful to the SVG catalog in
 * `_assets/hill_valley_2015_fleet_pack`. Local forward is `+Z`.
 */
export function create2015HoverVehicle(
  id: VehicleId,
  options: { allowHoverGlow?: boolean } = {}
): { root: THREE.Group; thrusterGroup: THREE.Group; glowMesh: THREE.Mesh | null } {
  const base = BLUEPRINT_BY_ID[id];
  const built = createExtraVehicle({
    chassis: base.chassis,
    locomotion: base.locomotion,
    skin: base.skin,
    allowHoverGlow: options.allowHoverGlow ?? true,
  });
  return {
    root: built.root,
    thrusterGroup: new THREE.Group(),
    glowMesh: built.glowMesh,
  };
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
  const specs: TrafficLaneSpec[] = [];

  const addLane = (
    id: VehicleId,
    lane: LaneDepth,
    axis: 'x' | 'z',
    pos: number,
    laneCoord: number,
    baseY: number,
    dir: 1 | -1,
    minBound: number,
    maxBound: number,
    phase: number
  ): void => {
    const arch = ARCHETYPE_BY_ID[id];
    const base = BLUEPRINT_BY_ID[id];
    const laneBaseSpeed = lane === 'FAR' ? 14 : lane === 'MID' ? 19 : 25;
    const laneScale = lane === 'FAR' ? 0.65 : lane === 'MID' ? 0.85 : 1.04;
    specs.push({
      axis,
      pos,
      laneCoord,
      baseY,
      speed: dir * laneBaseSpeed * arch.speedMultiplier,
      minBound,
      maxBound,
      phase,
      hoverAmplitude: arch.hoverAmplitude,
      hoverFrequency: arch.hoverFrequency,
      blueprint: {
        chassis: base.chassis,
        locomotion: 'hover',
        skin: base.skin,
        scale: laneScale * arch.naturalScaleRatio,
        allowHoverGlow: lane !== 'FAR',
      },
    });
  };

  // NEAR lanes (high lateral skyways + high Town Square cross-stream, allowHoverGlow = true)
  addLane('01_deportivo_cupe_rojo_negro', 'NEAR', 'z', -110, -19.2, 19.2, 1, -155, 28, 0.2);
  addLane('05_clasico_hover_rosa_dorado', 'NEAR', 'z', -35, -19.2, 19.6, 1, -155, 28, 1.4);
  addLane('06_descapotable_deportivo_rojo', 'NEAR', 'z', -18, 19.2, 20.4, -1, -155, 28, 2.3);
  addLane('09_scooter_futurista_blanco', 'NEAR', 'z', -95, 19.2, 21.0, -1, -155, 28, 3.1);
  addLane('03_sedan_monolitico_plateado', 'NEAR', 'x', -55, -67, 21.5, 1, -95, 95, 0.9);
  addLane('07_cupe_blanco_aerodinamico', 'NEAR', 'x', 35, -72, 22.8, -1, -95, 95, 2.7);

  // MID lanes (Town Square cross-streams over pond/mall + outer avenue corridors)
  addLane('02_furgoneta_aerea_petroleo', 'MID', 'x', -75, -88, 17.5, 1, -115, 115, 0.5);
  addLane('04_microcoche_capsula_naranja', 'MID', 'x', 20, -88, 18.2, 1, -115, 115, 1.9);
  addLane('08_furgon_negro_angular', 'MID', 'x', 60, -104, 19.4, -1, -115, 115, 2.8);
  addLane('05_clasico_hover_rosa_dorado', 'MID', 'x', -25, -104, 19.8, -1, -115, 115, 4.1);
  addLane('01_deportivo_cupe_rojo_negro', 'MID', 'z', -60, -33, 15.8, -1, -170, 24, 1.1);
  addLane('06_descapotable_deportivo_rojo', 'MID', 'z', -130, -33, 16.4, -1, -170, 24, 3.7);
  addLane('09_scooter_futurista_blanco', 'MID', 'z', -45, 33, 16.2, 1, -170, 24, 2.2);
  addLane('03_sedan_monolitico_plateado', 'MID', 'z', -120, 33, 16.8, 1, -170, 24, 4.8);

  // FAR lanes (distant high skyline skyways behind Courthouse Mall, allowHoverGlow = false)
  addLane('03_sedan_monolitico_plateado', 'FAR', 'x', -120, -162, 24.5, 1, -175, 175, 0.3);
  addLane('02_furgoneta_aerea_petroleo', 'FAR', 'x', 15, -162, 25.0, 1, -175, 175, 1.7);
  addLane('07_cupe_blanco_aerodinamico', 'FAR', 'x', 110, -182, 27.5, -1, -175, 175, 2.5);
  addLane('08_furgon_negro_angular', 'FAR', 'x', -40, -182, 28.0, -1, -175, 175, 3.9);
  addLane('04_microcoche_capsula_naranja', 'FAR', 'x', -85, -206, 31.0, 1, -175, 175, 5.1);
  addLane('07_cupe_blanco_aerodinamico', 'FAR', 'x', 50, -206, 31.6, 1, -175, 175, 0.8);
  addLane('03_sedan_monolitico_plateado', 'FAR', 'x', 95, -230, 34.2, -1, -175, 175, 2.1);
  addLane('04_microcoche_capsula_naranja', 'FAR', 'x', -30, -230, 34.6, -1, -175, 175, 4.4);

  const system = createTrafficSystem(specs);
  return {
    group: system.group,
    update: system.update,
  };
}
