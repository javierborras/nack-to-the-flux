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
  touchSensitivity: number;
  showHitboxes: boolean;
}

export const PARAMS: LiveParams = {
  quality: Store.get<QualityPreset>('quality', 'alta'),
  adaptive: true,
  bloom: 0.85,
  grain: 0.03,
  rainDensity: 1.0,
  holomaxMode: Store.get<HolomaxMode>('holomaxMode', 'full'),
  exposure: 1.05,
  powerBase: 13.5,
  lockTime: 0.38,
  agility: 1.0,
  riftRate: 1.0,
  shake: reducedMotion ? 0.25 : 1.0,
  touchSensitivity: Store.get<number>('touchSensitivity', 1.45),
  showHitboxes: false,
};

export const THRESHOLD = 88;
