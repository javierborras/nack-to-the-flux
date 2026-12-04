export type CosmicSpawnPattern =
  | 'wave_weave'
  | 'flank_alternate'
  | 'quadrant_hop'
  | 'perimeter_orbit'
  | 'diagonal_cross'
  | 'apex_gauntlet';

export interface CosmicImpulseTier {
  readonly level: number;
  readonly yellow: number;
  readonly orange: number;
  readonly red: number;
  readonly total: number;
  readonly duration: number;
  readonly speedMult: number;
  readonly ringSpeed: number;
  readonly spawnInterval: number;
  readonly ringScale: number;
  readonly steerDamp: number;
  readonly pattern: CosmicSpawnPattern;
  readonly minRadialFromCenter: number;
  readonly minDeltaFromPrev: number;
  readonly driftAmp: number;
  readonly missPenaltySec: number;
  readonly clearBonus: number;
}

export interface CosmicTierCounts {
  yellow: number;
  orange: number;
  red: number;
  total: number;
}

export const COSMIC_BASE_HIT_RADIUS = 4.6;

/** Reachable impact envelope aligned to locomotive center (trainPos.y + 1.8 in [7.3, 19.3]). */
export const COSMIC_BOUNDS = {
  minX: -10.4,
  maxX: 10.4,
  minY: 8.0,
  maxY: 17.6,
  centerX: 0,
  centerY: 13.0,
} as const;

export const FLUX_STREAK_STEP = 3;
export const FLUX_TIME_BONUS = 1.8;
export const FLUX_PROGRESS_VALUE = 2;
export const TIME_BANK_RATIO = 0.35;
export const TIME_BANK_MAX = 2.0;

export const COSMIC_IMPULSE_TIERS: readonly CosmicImpulseTier[] = [
  {
    level: 0,
    yellow: 2,
    orange: 2,
    red: 3,
    total: 7,
    duration: 15.0,
    speedMult: 1.0,
    ringSpeed: 60,
    spawnInterval: 1.18,
    ringScale: 1.0,
    steerDamp: 9.0,
    pattern: 'wave_weave',
    minRadialFromCenter: 4.5,
    minDeltaFromPrev: 5.5,
    driftAmp: 0,
    missPenaltySec: 0,
    clearBonus: 0,
  },
  {
    level: 1,
    yellow: 2,
    orange: 2,
    red: 4,
    total: 8,
    duration: 13.5,
    speedMult: 1.65,
    ringSpeed: 88,
    spawnInterval: 0.9,
    ringScale: 0.93,
    steerDamp: 11.5,
    pattern: 'flank_alternate',
    minRadialFromCenter: 5.6,
    minDeltaFromPrev: 7.4,
    driftAmp: 0,
    missPenaltySec: 0,
    clearBonus: 1200,
  },
  {
    level: 2,
    yellow: 2,
    orange: 3,
    red: 5,
    total: 10,
    duration: 12.5,
    speedMult: 2.15,
    ringSpeed: 108,
    spawnInterval: 0.78,
    ringScale: 0.87,
    steerDamp: 13.5,
    pattern: 'quadrant_hop',
    minRadialFromCenter: 6.2,
    minDeltaFromPrev: 8.4,
    driftAmp: 0,
    missPenaltySec: 0.6,
    clearBonus: 2400,
  },
  {
    level: 3,
    yellow: 2,
    orange: 4,
    red: 6,
    total: 12,
    duration: 11.5,
    speedMult: 2.6,
    ringSpeed: 126,
    spawnInterval: 0.68,
    ringScale: 0.81,
    steerDamp: 15.5,
    pattern: 'perimeter_orbit',
    minRadialFromCenter: 6.7,
    minDeltaFromPrev: 9.0,
    driftAmp: 1.5,
    missPenaltySec: 0.8,
    clearBonus: 3800,
  },
  {
    level: 4,
    yellow: 3,
    orange: 4,
    red: 7,
    total: 14,
    duration: 10.5,
    speedMult: 3.0,
    ringSpeed: 142,
    spawnInterval: 0.6,
    ringScale: 0.76,
    steerDamp: 17.5,
    pattern: 'diagonal_cross',
    minRadialFromCenter: 7.1,
    minDeltaFromPrev: 9.6,
    driftAmp: 1.9,
    missPenaltySec: 1.0,
    clearBonus: 5500,
  },
  {
    level: 5,
    yellow: 3,
    orange: 5,
    red: 8,
    total: 16,
    duration: 9.5,
    speedMult: 3.35,
    ringSpeed: 156,
    spawnInterval: 0.54,
    ringScale: 0.71,
    steerDamp: 19.0,
    pattern: 'apex_gauntlet',
    minRadialFromCenter: 7.5,
    minDeltaFromPrev: 10.2,
    driftAmp: 2.3,
    missPenaltySec: 1.2,
    clearBonus: 7500,
  },
] as const;

export function getCosmicImpulseTier(level: number): CosmicImpulseTier {
  const idx = Math.min(Math.max(0, level), COSMIC_IMPULSE_TIERS.length - 1);
  return COSMIC_IMPULSE_TIERS[idx];
}

export function getCosmicTierCounts(level: number, out: CosmicTierCounts): void {
  const base = getCosmicImpulseTier(level);
  if (level <= 5) {
    out.yellow = base.yellow;
    out.orange = base.orange;
    out.red = base.red;
    out.total = base.total;
    return;
  }
  const extra = level - 5;
  const maxExtra = 4; // Caps total at 24 (16 + 8)
  const clampedExtra = Math.min(extra, maxExtra);
  out.yellow = base.yellow;
  out.orange = base.orange + clampedExtra;
  out.red = base.red + clampedExtra;
  out.total = Math.min(24, out.yellow + out.orange + out.red);
}

export function getCosmicTierDuration(level: number): number {
  const tier = getCosmicImpulseTier(level);
  return level <= 5 ? tier.duration : Math.max(8.5, 9.5 - (level - 5) * 0.25);
}

export function getCosmicSpeedMult(level: number): number {
  const tier = getCosmicImpulseTier(level);
  return level <= 5 ? tier.speedMult : Math.min(3.65, 3.35 + (level - 5) * 0.1);
}

export function getCosmicRingSpeed(level: number): number {
  const tier = getCosmicImpulseTier(level);
  return level <= 5 ? tier.ringSpeed : Math.min(172, 156 + (level - 5) * 4);
}

export function getCosmicSpawnInterval(level: number): number {
  const tier = getCosmicImpulseTier(level);
  return level <= 5 ? tier.spawnInterval : Math.max(0.46, 0.54 - (level - 5) * 0.02);
}

export function getCosmicRingScale(level: number): number {
  const tier = getCosmicImpulseTier(level);
  return level <= 5 ? tier.ringScale : Math.max(0.68, 0.71 - (level - 5) * 0.01);
}

export function getCosmicClearBonus(level: number): number {
  const tier = getCosmicImpulseTier(level);
  return level <= 5 ? tier.clearBonus : 7500 + (level - 5) * 2500;
}

export function getBoilerPhase(progress: number, yellow: number, orange: number): 1 | 2 | 3 {
  if (progress < yellow) return 1;
  if (progress < yellow + orange) return 2;
  return 3;
}
