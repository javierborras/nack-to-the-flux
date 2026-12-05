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

export type VehicleGroup = 'core' | 'extra';
export type LaneDepth = 'FAR' | 'MID' | 'NEAR';

export interface VehicleArchetype {
  id: VehicleId;
  file: string;
  name: string;
  group: VehicleGroup;
  clipRef: string;
  palette: [string, string, string];
  speedMultiplier: number;
  allowedLanes: LaneDepth[];
  hoverAmplitude: number;
  hoverFrequency: number;
  spawnWeight: number;
  naturalScaleRatio: number;
}

export interface LaneConfig {
  id: LaneDepth;
  baseY: number;
  scaleRange: [number, number];
  baseSpeed: number;
  direction: 1 | -1;
  ambientAlpha: number;
  allowHoverGlow: boolean;
  zIndex: number;
}

export interface CachedVehicleSprites {
  chassisCanvas: HTMLCanvasElement | OffscreenCanvas;
  emissiveCanvas: HTMLCanvasElement | OffscreenCanvas;
  glowCanvas: HTMLCanvasElement | OffscreenCanvas;
  logicalWidth: number;
  logicalHeight: number;
}

export interface FlyingVehicleInstance {
  archetypeId: VehicleId;
  laneId: LaneDepth;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  scale: number;
  pitchRad: number;
  phaseOffset: number;
  thrusterPulsePhase: number;
  isActive: boolean;
  update(dt: number, totalTime: number): void;
  render(
    ctx: CanvasRenderingContext2D,
    sprites: CachedVehicleSprites,
    allowHoverGlow: boolean,
    ambientAlpha: number,
    totalTime: number
  ): void;
}
