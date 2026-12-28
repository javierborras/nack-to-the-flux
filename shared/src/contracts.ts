import type { AvatarPresetId } from './avatars.ts';

export type PlatformId = 'web' | 'roblox' | 'steam';
export type IdentityProviderId = 'google' | 'steam' | 'roblox';
export type GameModeId = 'flux_chase' | 'wild_gunman';
export type AvatarKind = 'preset' | 'oauth';

export const GAME_MODE_IDS: readonly GameModeId[] = ['flux_chase', 'wild_gunman'];
export const PLATFORM_IDS: readonly PlatformId[] = ['web', 'roblox', 'steam'];

export function isGameModeId(value: unknown): value is GameModeId {
  return value === 'flux_chase' || value === 'wild_gunman';
}

export function isPlatformId(value: unknown): value is PlatformId {
  return value === 'web' || value === 'roblox' || value === 'steam';
}

export interface PlayerProfileDto {
  id: string;
  username: string;
  avatarKind: AvatarKind;
  avatarPresetId: AvatarPresetId;
  avatarUrl: string | null;
  needsProfileSetup: boolean;
  providers: IdentityProviderId[];
  bestScores: Partial<Record<GameModeId, number>>;
  createdAt: string;
  updatedAt: string;
}

export interface AuthSessionDto {
  accessToken: string;
  expiresAt: string;
  isNewPlayer: boolean;
  profile: PlayerProfileDto;
}

export interface UpdateProfileRequestDto {
  username?: string;
  avatarKind?: AvatarKind;
  avatarPresetId?: AvatarPresetId;
}

export interface UsernameCheckResponseDto {
  username: string;
  normalized: string;
  available: boolean;
  reason: 'OK' | 'INVALID_FORMAT' | 'RESERVED' | 'TAKEN';
}

export interface ScoreRunMetaDto {
  catches?: number;
  maxCombo?: number;
  eraId?: string;
  roundsCleared?: number;
  livesLeft?: number;
  won?: boolean;
}

export interface ScoreSubmissionRequestDto {
  clientRunId: string;
  gameMode: GameModeId;
  score: number;
  durationMs: number;
  platform: PlatformId;
  meta?: ScoreRunMetaDto;
}

export interface BatchScoreItemDto extends ScoreSubmissionRequestDto {
  provider: 'roblox' | 'steam';
  providerSubject: string;
  suggestedUsername?: string;
}

export interface BatchScoreSubmissionRequestDto {
  items: BatchScoreItemDto[];
}

export interface ScoreSubmissionResponseDto {
  runId: string;
  gameMode: GameModeId;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  deduplicated: boolean;
  rank: number | null;
}

export interface BatchScoreSubmissionResponseDto {
  accepted: number;
  results: Array<{
    clientRunId: string;
    ok: boolean;
    result?: ScoreSubmissionResponseDto;
    error?: { code: string; message: string };
  }>;
}

export interface LeaderboardEntryDto {
  rank: number;
  playerId: string;
  username: string;
  avatarKind: AvatarKind;
  avatarPresetId: AvatarPresetId;
  avatarUrl: string | null;
  score: number;
  platform: PlatformId;
  achievedAt: string;
}

export interface LeaderboardResponseDto {
  gameMode: GameModeId;
  entries: LeaderboardEntryDto[];
  viewerEntry: LeaderboardEntryDto | null;
  updatedAt: string;
}

export interface ApiErrorDto {
  error: {
    code: string;
    message: string;
  };
}
