import {
  DEFAULT_AVATAR_PRESET_ID,
  isAvatarPresetId,
  isPlatformId,
  type AvatarKind,
  type GameModeId,
  type LeaderboardEntryDto,
  type PlatformId,
  type ScoreSubmissionResponseDto,
} from '../../../../shared/src/index.ts';
import type { IScoreRepository, RecordScoreInput } from '../../domain/ports.ts';
import type { ID1DatabaseLike } from './d1Types.ts';

interface ExistingRunRow {
  id: string;
  score: number;
}

interface HighScoreRow {
  best_score: number;
  achieved_at: string;
}

interface LeaderboardRow {
  player_id: string;
  username: string;
  avatar_kind: string;
  avatar_preset_id: string;
  avatar_url: string | null;
  best_score: number;
  platform: string;
  achieved_at: string;
}

function mapLeaderboardRow(row: LeaderboardRow, rank: number): LeaderboardEntryDto {
  const avatarKind: AvatarKind =
    row.avatar_kind === 'oauth' && row.avatar_url ? 'oauth' : 'preset';
  const avatarPresetId = isAvatarPresetId(row.avatar_preset_id)
    ? row.avatar_preset_id
    : DEFAULT_AVATAR_PRESET_ID;
  const platform: PlatformId = isPlatformId(row.platform) ? row.platform : 'web';

  return {
    rank,
    playerId: row.player_id,
    username: row.username,
    avatarKind,
    avatarPresetId,
    avatarUrl: row.avatar_url,
    score: row.best_score,
    platform,
    achievedAt: row.achieved_at,
  };
}

export class D1ScoreRepository implements IScoreRepository {
  private readonly db: ID1DatabaseLike;

  constructor(db: ID1DatabaseLike) {
    this.db = db;
  }

  private async getPlayerRank(gameMode: GameModeId, playerId: string): Promise<number | null> {
    const mine = await this.db
      .prepare(
        'SELECT best_score, achieved_at FROM player_high_scores WHERE player_id = ? AND game_mode = ?'
      )
      .bind(playerId, gameMode)
      .first<HighScoreRow>();
    if (!mine) return null;

    const ahead = await this.db
      .prepare(
        `SELECT COUNT(*) AS cnt
         FROM player_high_scores
         WHERE game_mode = ?
           AND (best_score > ? OR (best_score = ? AND achieved_at < ?))`
      )
      .bind(gameMode, mine.best_score, mine.best_score, mine.achieved_at)
      .first<{ cnt: number }>();

    return Number(ahead?.cnt ?? 0) + 1;
  }

  async recordScoreRun(input: RecordScoreInput): Promise<ScoreSubmissionResponseDto> {
    // Idempotency guard: repeated retries with the same clientRunId return the original run.
    const existingRun = await this.db
      .prepare('SELECT id, score FROM score_runs WHERE client_run_id = ?')
      .bind(input.clientRunId)
      .first<ExistingRunRow>();

    if (existingRun) {
      const currentBest = await this.db
        .prepare(
          'SELECT best_score FROM player_high_scores WHERE player_id = ? AND game_mode = ?'
        )
        .bind(input.playerId, input.gameMode)
        .first<{ best_score: number }>();
      const rank = await this.getPlayerRank(input.gameMode, input.playerId);
      return {
        runId: existingRun.id,
        gameMode: input.gameMode,
        score: existingRun.score,
        bestScore: currentBest?.best_score ?? existingRun.score,
        isNewBest: false,
        deduplicated: true,
        rank,
      };
    }

    await this.db
      .prepare(
        `INSERT INTO score_runs
           (id, client_run_id, player_id, game_mode, score, duration_ms, platform, meta_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        input.runId,
        input.clientRunId,
        input.playerId,
        input.gameMode,
        input.score,
        input.durationMs,
        input.platform,
        input.metaJson,
        input.nowIso
      )
      .run();

    const prevBest = await this.db
      .prepare(
        'SELECT best_score, achieved_at FROM player_high_scores WHERE player_id = ? AND game_mode = ?'
      )
      .bind(input.playerId, input.gameMode)
      .first<HighScoreRow>();

    let isNewBest = false;
    let bestScore = input.score;

    if (!prevBest) {
      isNewBest = true;
      await this.db
        .prepare(
          `INSERT INTO player_high_scores
             (player_id, game_mode, best_score, best_run_id, platform, meta_json, achieved_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          input.playerId,
          input.gameMode,
          input.score,
          input.runId,
          input.platform,
          input.metaJson,
          input.nowIso
        )
        .run();
    } else if (input.score > prevBest.best_score) {
      isNewBest = true;
      await this.db
        .prepare(
          `UPDATE player_high_scores
           SET best_score = ?, best_run_id = ?, platform = ?, meta_json = ?, achieved_at = ?
           WHERE player_id = ? AND game_mode = ? AND best_score < ?`
        )
        .bind(
          input.score,
          input.runId,
          input.platform,
          input.metaJson,
          input.nowIso,
          input.playerId,
          input.gameMode,
          input.score
        )
        .run();
    } else {
      bestScore = prevBest.best_score;
    }

    const rank = await this.getPlayerRank(input.gameMode, input.playerId);
    return {
      runId: input.runId,
      gameMode: input.gameMode,
      score: input.score,
      bestScore,
      isNewBest,
      deduplicated: false,
      rank,
    };
  }

  async getLeaderboard(
    gameMode: GameModeId,
    limit: number,
    viewerPlayerId: string | null
  ): Promise<{ entries: LeaderboardEntryDto[]; viewerEntry: LeaderboardEntryDto | null }> {
    const topRows = await this.db
      .prepare(
        `SELECT s.player_id, p.username, p.avatar_kind, p.avatar_preset_id, p.avatar_url,
                s.best_score, s.platform, s.achieved_at
         FROM player_high_scores s
         JOIN players p ON p.id = s.player_id
         WHERE s.game_mode = ?
         ORDER BY s.best_score DESC, s.achieved_at ASC
         LIMIT ?`
      )
      .bind(gameMode, limit)
      .all<LeaderboardRow>();

    const entries = topRows.results.map((row, idx) => mapLeaderboardRow(row, idx + 1));

    let viewerEntry: LeaderboardEntryDto | null = null;
    if (viewerPlayerId) {
      const inTop = entries.find((entry) => entry.playerId === viewerPlayerId);
      if (inTop) {
        viewerEntry = inTop;
      } else {
        const viewerRow = await this.db
          .prepare(
            `SELECT s.player_id, p.username, p.avatar_kind, p.avatar_preset_id, p.avatar_url,
                    s.best_score, s.platform, s.achieved_at
             FROM player_high_scores s
             JOIN players p ON p.id = s.player_id
             WHERE s.game_mode = ? AND s.player_id = ?`
          )
          .bind(gameMode, viewerPlayerId)
          .first<LeaderboardRow>();
        if (viewerRow) {
          const rank = await this.getPlayerRank(gameMode, viewerPlayerId);
          if (rank !== null) {
            viewerEntry = mapLeaderboardRow(viewerRow, rank);
          }
        }
      }
    }

    return { entries, viewerEntry };
  }
}
