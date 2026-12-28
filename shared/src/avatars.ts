/**
 * Canonical cross-platform avatar preset catalog.
 * Web renders procedural inline SVGs keyed by AvatarPresetId;
 * Roblox maps robloxAssetKey to rbxassetid:// assets without changing user records.
 */

export const AVATAR_PRESET_IDS = [
  'flux_capacitor',
  'interceptor_88',
  'chrono_loco',
  'neon_hoverboard',
  'clocktower_bolt',
  'isotope_cell',
  'outlaw_1885',
  'holomax_shark',
  'fusion_core',
  'arcade_zapper',
  'cyber_visor',
  'cosmic_portal',
] as const;

export type AvatarPresetId = (typeof AVATAR_PRESET_IDS)[number];

export const DEFAULT_AVATAR_PRESET_ID: AvatarPresetId = 'interceptor_88';

export interface AvatarPresetMeta {
  readonly accentHex: string;
  readonly bgHex: string;
  readonly robloxAssetKey: string;
}

export const AVATAR_PRESET_META: Readonly<Record<AvatarPresetId, AvatarPresetMeta>> = {
  flux_capacitor: {
    accentHex: '#5fd4ff',
    bgHex: '#0b1829',
    robloxAssetKey: 'avatar_flux_capacitor',
  },
  interceptor_88: {
    accentHex: '#7fe0ff',
    bgHex: '#0a1624',
    robloxAssetKey: 'avatar_interceptor_88',
  },
  chrono_loco: {
    accentHex: '#ffb547',
    bgHex: '#20140a',
    robloxAssetKey: 'avatar_chrono_loco',
  },
  neon_hoverboard: {
    accentHex: '#ff5d9e',
    bgHex: '#210b1d',
    robloxAssetKey: 'avatar_neon_hoverboard',
  },
  clocktower_bolt: {
    accentHex: '#fde047',
    bgHex: '#181a0b',
    robloxAssetKey: 'avatar_clocktower_bolt',
  },
  isotope_cell: {
    accentHex: '#4ade80',
    bgHex: '#091f14',
    robloxAssetKey: 'avatar_isotope_cell',
  },
  outlaw_1885: {
    accentHex: '#f59e0b',
    bgHex: '#22140c',
    robloxAssetKey: 'avatar_outlaw_1885',
  },
  holomax_shark: {
    accentHex: '#38bdf8',
    bgHex: '#071c2b',
    robloxAssetKey: 'avatar_holomax_shark',
  },
  fusion_core: {
    accentHex: '#f8fafc',
    bgHex: '#161b26',
    robloxAssetKey: 'avatar_fusion_core',
  },
  arcade_zapper: {
    accentHex: '#fb7185',
    bgHex: '#240f17',
    robloxAssetKey: 'avatar_arcade_zapper',
  },
  cyber_visor: {
    accentHex: '#c48bff',
    bgHex: '#180d29',
    robloxAssetKey: 'avatar_cyber_visor',
  },
  cosmic_portal: {
    accentHex: '#a78bfa',
    bgHex: '#120c28',
    robloxAssetKey: 'avatar_cosmic_portal',
  },
};

const AVATAR_ID_SET: ReadonlySet<string> = new Set(AVATAR_PRESET_IDS);

export function isAvatarPresetId(value: unknown): value is AvatarPresetId {
  return typeof value === 'string' && AVATAR_ID_SET.has(value);
}
