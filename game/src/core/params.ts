import { reducedMotion } from './math';
import { Store } from './store';

export type QualityPreset = 'alta' | 'media' | 'baja';
export type HolomaxMode = 'full' | 'subtle' | 'off';

export interface LiveParams {
  quality: QualityPreset;
  adaptive: boolean;
  bloom: number;
  grain: number;
  rainDensity: number;
  holomaxMode: HolomaxMode;
  exposure: number;
  powerBase: number;
  lockTime: number;
  agility: number;
  riftRate: number;
  shake: number;
  effectsReduced: boolean;
  touchSensitivity: number;
  showHitboxes: boolean;
}

export const PARAMS: LiveParams = {
  quality: Store.get<QualityPreset>('quality', 'alta'),
  adaptive: true,
  bloom: 0.62,
  grain: 0.03,
  rainDensity: 1.0,
  holomaxMode: Store.get<HolomaxMode>('holomaxMode', 'full'),
  exposure: 0.98,
  powerBase: 13.5,
  lockTime: 0.38,
  agility: 1.0,
  riftRate: 1.0,
  shake: reducedMotion ? 0.25 : 1.0,
  effectsReduced: Store.get<boolean>('effectsReduced', reducedMotion),
  touchSensitivity: Store.get<number>('touchSensitivity', 1.45),
  showHitboxes: false,
};

export function setEffectsReduced(next: boolean): boolean {
  PARAMS.effectsReduced = next;
  Store.set('effectsReduced', next);
  return next;
}

export function toggleEffectsReduced(): boolean {
  return setEffectsReduced(!PARAMS.effectsReduced);
}

export const THRESHOLD = 88;
