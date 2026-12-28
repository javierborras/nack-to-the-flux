import {
  DEFAULT_AVATAR_PRESET_ID,
  isAvatarPresetId,
  type AvatarPresetId,
  type AuthSessionDto,
  type GameModeId,
  type LeaderboardEntryDto,
  type LeaderboardResponseDto,
  type PlatformId,
  type PlayerProfileDto,
  type ScoreSubmissionRequestDto,
  type ScoreSubmissionResponseDto,
  type UpdateProfileRequestDto,
  type UsernameCheckResponseDto,
} from '@shared/index';
import { Store } from '../core/store';
import { BackendApiError, type HealthInfo, type IGameBackendPort } from './ports';

interface LocalSeedPlayer {
  playerId: string;
  username: string;
  avatarPresetId: AvatarPresetId;
  platform: PlatformId;
  scores: Record<GameModeId, number>;
}

const LOCAL_SEEDS: readonly LocalSeedPlayer[] = [
  {
    playerId: 'seed-doc',
    username: 'doc_emmett',
    avatarPresetId: 'flux_capacitor',
    platform: 'web',
    scores: { flux_chase: 48200, wild_gunman: 9800 },
  },
  {
    playerId: 'seed-goldie',
    username: 'goldie_hover',
    avatarPresetId: 'neon_hoverboard',
    platform: 'web',
    scores: { flux_chase: 36500, wild_gunman: 7400 },
  },
  {
    playerId: 'seed-clint',
    username: 'clint_1885',
    avatarPresetId: 'outlaw_1885',
    platform: 'steam',
    scores: { flux_chase: 24900, wild_gunman: 14200 },
  },
  {
    playerId: 'seed-holomax',
    username: 'holomax_ace',
    avatarPresetId: 'holomax_shark',
    platform: 'roblox',
    scores: { flux_chase: 18400, wild_gunman: 6150 },
  },
  {
    playerId: 'seed-v19',
    username: 'v19_engineer',
    avatarPresetId: 'chrono_loco',
    platform: 'web',
    scores: { flux_chase: 12100, wild_gunman: 4800 },
  },
];

const LOCAL_PROFILE_KEY = 'localPilotProfile';

/**
 * Offline-safe fallback adapter implementing IGameBackendPort via Store (localStorage).
 * Keeps the main menu Hub, username checks, avatars, and leaderboard usable without a running API.
 */
export class LocalFallbackBackendAdapter implements IGameBackendPort {
  readonly mode = 'local_fallback' as const;

  private readProfile(): PlayerProfileDto | null {
    return Store.get<PlayerProfileDto | null>(LOCAL_PROFILE_KEY, null);
  }

  private writeProfile(profile: PlayerProfileDto): void {
    Store.set(LOCAL_PROFILE_KEY, profile);
  }

  private ensureProfile(suggestedName = 'pilot_local'): PlayerProfileDto {
    const existing = this.readProfile();
    if (existing) return existing;
    const now = new Date().toISOString();
    const localBest = Store.get<number>('best', 0);
    const localArcadeBest = Store.get<number>('arcadeBest', 0);
    const bestScores: Partial<Record<GameModeId, number>> = {};
    if (localBest > 0) bestScores.flux_chase = localBest;
    if (localArcadeBest > 0) bestScores.wild_gunman = localArcadeBest;

    const created: PlayerProfileDto = {
      id: 'local-pilot',
      username: suggestedName,
      avatarKind: 'preset',
      avatarPresetId: DEFAULT_AVATAR_PRESET_ID,
      avatarUrl: null,
      needsProfileSetup: true,
      providers: ['google'],
      bestScores,
      createdAt: now,
      updatedAt: now,
    };
    this.writeProfile(created);
    return created;
  }

  private buildSortedBoard(gameMode: GameModeId): LeaderboardEntryDto[] {
    const now = new Date().toISOString();
    const items: LeaderboardEntryDto[] = LOCAL_SEEDS.map((s) => ({
      rank: 0,
      playerId: s.playerId,
      username: s.username,
      avatarKind: 'preset',
      avatarPresetId: s.avatarPresetId,
      avatarUrl: null,
      score: s.scores[gameMode],
      platform: s.platform,
      achievedAt: now,
    }));

    const profile = this.readProfile();
    const playerScore =
      profile?.bestScores[gameMode] ??
      (gameMode === 'flux_chase'
        ? Store.get<number>('best', 0)
        : Store.get<number>('arcadeBest', 0));

    if (profile && playerScore > 0) {
      items.push({
        rank: 0,
        playerId: profile.id,
        username: profile.username,
        avatarKind: profile.avatarKind,
        avatarPresetId: profile.avatarPresetId,
        avatarUrl: profile.avatarUrl,
        score: playerScore,
        platform: 'web',
        achievedAt: profile.updatedAt,
      });
    }

    items.sort((a, b) => b.score - a.score);
    for (let i = 0; i < items.length; i++) {
      items[i].rank = i + 1;
    }
    return items;
  }

  async getHealth(): Promise<HealthInfo> {
    return { ok: true, google: false, steam: false, devLogin: true };
  }

  async signInWithGoogle(): Promise<AuthSessionDto> {
    const profile = this.ensureProfile();
    return {
      accessToken: 'local-session',
      expiresAt: new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
      isNewPlayer: profile.needsProfileSetup,
      profile,
    };
  }

  async signInDev(displayName = 'pilot_local'): Promise<AuthSessionDto> {
    const profile = this.ensureProfile(displayName);
    return {
      accessToken: 'local-session',
      expiresAt: new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
      isNewPlayer: profile.needsProfileSetup,
      profile,
    };
  }

  async getMe(): Promise<PlayerProfileDto> {
    return this.ensureProfile();
  }

  async checkUsername(username: string): Promise<UsernameCheckResponseDto> {
    const trimmed = username.trim();
    const norm = trimmed.toLowerCase();
    const takenBySeed = LOCAL_SEEDS.some((s) => s.username.toLowerCase() === norm);
    return {
      username: trimmed,
      normalized: norm,
      available: !takenBySeed && /^[A-Za-z0-9][A-Za-z0-9_]{2,19}$/.test(trimmed),
      reason: takenBySeed ? 'TAKEN' : 'OK',
    };
  }

  async updateMe(
    _accessToken: string,
    input: UpdateProfileRequestDto
  ): Promise<PlayerProfileDto> {
    const profile = { ...this.ensureProfile() };
    if (input.username !== undefined) {
      const check = await this.checkUsername(input.username);
      if (!check.available) {
        throw new BackendApiError(
          check.reason === 'TAKEN' ? 'USERNAME_TAKEN' : 'USERNAME_INVALID_FORMAT',
          check.reason === 'TAKEN' ? 409 : 400,
          'Invalid or unavailable username.'
        );
      }
      profile.username = check.username;
    }
    if (input.avatarPresetId && isAvatarPresetId(input.avatarPresetId)) {
      profile.avatarPresetId = input.avatarPresetId;
    }
    if (input.avatarKind === 'preset' || (input.avatarKind === 'oauth' && profile.avatarUrl)) {
      profile.avatarKind = input.avatarKind;
    }
    profile.needsProfileSetup = false;
    profile.updatedAt = new Date().toISOString();
    this.writeProfile(profile);
    return profile;
  }

  async submitScore(
    _accessToken: string,
    payload: ScoreSubmissionRequestDto
  ): Promise<ScoreSubmissionResponseDto> {
    const profile = this.ensureProfile();
    const prevBest = profile.bestScores[payload.gameMode] ?? 0;
    const isNewBest = payload.score > prevBest;
    const bestScore = Math.max(prevBest, payload.score);
    profile.bestScores = { ...profile.bestScores, [payload.gameMode]: bestScore };
    profile.updatedAt = new Date().toISOString();
    this.writeProfile(profile);

    const board = this.buildSortedBoard(payload.gameMode);
    const mine = board.find((e) => e.playerId === profile.id);
    return {
      runId: payload.clientRunId,
      gameMode: payload.gameMode,
      score: payload.score,
      bestScore,
      isNewBest,
      deduplicated: false,
      rank: mine?.rank ?? null,
    };
  }

  async getLeaderboard(
    gameMode: GameModeId,
    limit: number
  ): Promise<LeaderboardResponseDto> {
    const all = this.buildSortedBoard(gameMode);
    const profile = this.readProfile();
    const viewerEntry = profile ? all.find((e) => e.playerId === profile.id) ?? null : null;
    return {
      gameMode,
      entries: all.slice(0, limit),
      viewerEntry,
      updatedAt: new Date().toISOString(),
    };
  }
}
