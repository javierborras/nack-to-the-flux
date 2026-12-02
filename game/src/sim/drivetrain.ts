import * as THREE from 'three';
import { V3 } from '../core/math';

/** 5-gear drivetrain constants and state for the interceptor. */
export const GEARS = [0, 260, 150, 106, 80, 64] as const;
export const GEAR_K = [0, 1.25, 1.12, 1.0, 0.9, 0.8] as const;

export type CarPhase = 'idle' | 'run' | 'escape' | 'captured';

export interface CarState {
  active: boolean;
  phase: CarPhase;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  mph: number;
  gear: number;
  rpm: number;
  shift: number;
  load: number;
  wp: THREE.Vector3;
  wpT: number;
  evadeT: number;
  boundT: number;
  A0: number;
  vmax: number;
  speedMult: number;
  evasion: number;
  agility: number;
  hist: THREE.Vector3[];
  histT: number;
  escT: number;
  capT: number;
  matT: number;
  charge: number;
  step: number;
  crackT: number;
  q: THREE.Quaternion;
  yawRate: number;
  prevYaw: number;
  bank: number;
  escOrigin: THREE.Vector3;
}

export const car: CarState = {
  active: false,
  phase: 'idle',
  pos: V3(),
  vel: V3(),
  mph: 0,
  gear: 1,
  rpm: 900,
  shift: 0,
  load: 0,
  wp: V3(),
  wpT: 0,
  evadeT: 0,
  boundT: 0,
  A0: 20,
  vmax: 112,
  speedMult: 1,
  evasion: 0,
  agility: 1,
  hist: [],
  histT: 0,
  escT: 0,
  capT: 0,
  matT: 0,
  charge: 0,
  step: 0,
  crackT: 0,
  q: new THREE.Quaternion(),
  yawRate: 0,
  prevYaw: 0,
  bank: 0,
  escOrigin: V3(),
};

export const worldSpeed = (mph: number, mult = 1): number => (5 + mph * 0.16) * mult;

export const gearFor = (mph: number): number => {
  for (let g = 1; g <= 5; g++) {
    if (900 + mph * GEARS[g] < 6200) return g;
  }
  return 5;
};
