import {
  DEFAULT_AVATAR_PRESET_ID,
  isAvatarPresetId,
  isGameModeId,
  type AvatarKind,
  type GameModeId,
  type IdentityProviderId,
  type PlayerProfileDto,
} from '../../../../shared/src/index.ts';
import type {
  CreatePlayerInput,
  IPlayerRepository,
  UpdatePlayerInput,
} from '../../domain/ports.ts';
import type { ID1DatabaseLike } from './d1Types.ts';

interface PlayerRow {
  id: string;
  username: string;
  avatar_kind: string;
  avatar_preset_id: string;
  avatar_url: string | null;
  needs_profile_setup: number;
  created_at: string;
  updated_at: string;
}

interface ProviderRow {
  provider: string;
}

interface BestScoreRow {
  game_mode: string;
  best_score: number;
}

export class D1PlayerRepository implements IPlayerRepository {
  private readonly db: ID1DatabaseLike;

  constructor(db: ID1DatabaseLike) {
    this.db = db;
  }

  private async hydrateProfile(row: PlayerRow): Promise<PlayerProfileDto> {
    const providerRows = await this.db
      .prepare('SELECT provider FROM player_identities WHERE player_id = ?')
      .bind(row.id)
      .all<ProviderRow>();
    const scoreRows = await this.db
      .prepare('SELECT game_mode, best_score FROM player_high_scores WHERE player_id = ?')
      .bind(row.id)
      .all<BestScoreRow>();

    const providers: IdentityProviderId[] = [];
    for (const p of providerRows.results) {
      if (p.provider === 'google' || p.provider === 'steam' || p.provider === 'roblox') {
        providers.push(p.provider);
      }
    }

    const bestScores: Partial<Record<GameModeId, number>> = {};
    for (const s of scoreRows.results) {
      if (isGameModeId(s.game_mode)) {
        bestScores[s.game_mode] = s.best_score;
      }
    }

    const avatarKind: AvatarKind =
      row.avatar_kind === 'oauth' && row.avatar_url ? 'oauth' : 'preset';
    const avatarPresetId = isAvatarPresetId(row.avatar_preset_id)
      ? row.avatar_preset_id
      : DEFAULT_AVATAR_PRESET_ID;

    return {
      id: row.id,
      username: row.username,
      avatarKind,
      avatarPresetId,
      avatarUrl: row.avatar_url,
      needsProfileSetup: row.needs_profile_setup === 1,
      providers,
      bestScores,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  async findByIdentity(
    provider: IdentityProviderId,
    providerSubject: string
  ): Promise<PlayerProfileDto | null> {
    const row = await this.db
      .prepare(
        `SELECT p.id, p.username, p.avatar_kind, p.avatar_preset_id, p.avatar_url,
                p.needs_profile_setup, p.created_at, p.updated_at
         FROM player_identities i
         JOIN players p ON p.id = i.player_id
         WHERE i.provider = ? AND i.provider_subject = ?`
      )
      .bind(provider, providerSubject)
      .first<PlayerRow>();
    return row ? this.hydrateProfile(row) : null;
  }

  async findById(playerId: string): Promise<PlayerProfileDto | null> {
    const row = await this.db
      .prepare(
        `SELECT id, username, avatar_kind, avatar_preset_id, avatar_url,
                needs_profile_setup, created_at, updated_at
         FROM players
         WHERE id = ?`
      )
      .bind(playerId)
      .first<PlayerRow>();
    return row ? this.hydrateProfile(row) : null;
  }

  async isUsernameTaken(usernameNorm: string, excludePlayerId?: string): Promise<boolean> {
    const row = excludePlayerId
      ? await this.db
          .prepare('SELECT id FROM players WHERE username_norm = ? AND id != ? LIMIT 1')
          .bind(usernameNorm, excludePlayerId)
          .first<{ id: string }>()
      : await this.db
          .prepare('SELECT id FROM players WHERE username_norm = ? LIMIT 1')
          .bind(usernameNorm)
          .first<{ id: string }>();
    return row !== null;
  }

  async createWithIdentity(input: CreatePlayerInput): Promise<PlayerProfileDto> {
    await this.db
      .prepare(
        `INSERT INTO players
           (id, username, username_norm, avatar_kind, avatar_preset_id, avatar_url,
            needs_profile_setup, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        input.id,
        input.username,
        input.usernameNorm,
        input.avatarKind,
        input.avatarPresetId,
        input.avatarUrl,
        input.needsProfileSetup ? 1 : 0,
        input.nowIso,
        input.nowIso
      )
      .run();

    await this.db
      .prepare(
        `INSERT INTO player_identities
           (provider, provider_subject, player_id, email, created_at)
         VALUES (?, ?, ?, ?, ?)`
      )
      .bind(
        input.provider,
        input.providerSubject,
        input.id,
        input.email,
        input.nowIso
      )
      .run();

    return {
      id: input.id,
      username: input.username,
      avatarKind: input.avatarKind,
      avatarPresetId: input.avatarPresetId,
      avatarUrl: input.avatarUrl,
      needsProfileSetup: input.needsProfileSetup,
      providers: [input.provider],
      bestScores: {},
      createdAt: input.nowIso,
      updatedAt: input.nowIso,
    };
  }

  async updateAvatarUrl(playerId: string, avatarUrl: string, nowIso: string): Promise<void> {
    await this.db
      .prepare('UPDATE players SET avatar_url = ?, updated_at = ? WHERE id = ?')
      .bind(avatarUrl, nowIso, playerId)
      .run();
  }

  async updateProfile(input: UpdatePlayerInput): Promise<PlayerProfileDto> {
    const sets: string[] = ['updated_at = ?'];
    const params: unknown[] = [input.nowIso];

    if (input.username !== undefined && input.usernameNorm !== undefined) {
      sets.push('username = ?', 'username_norm = ?');
      params.push(input.username, input.usernameNorm);
    }
    if (input.avatarKind !== undefined) {
      sets.push('avatar_kind = ?');
      params.push(input.avatarKind);
    }
    if (input.avatarPresetId !== undefined) {
      sets.push('avatar_preset_id = ?');
      params.push(input.avatarPresetId);
    }
    if (input.needsProfileSetup !== undefined) {
      sets.push('needs_profile_setup = ?');
      params.push(input.needsProfileSetup ? 1 : 0);
    }

    params.push(input.playerId);
    await this.db
      .prepare(`UPDATE players SET ${sets.join(', ')} WHERE id = ?`)
      .bind(...params)
      .run();

    const updated = await this.findById(input.playerId);
    if (!updated) {
      throw new Error('Updated player could not be reloaded.');
    }
    return updated;
  }
}
