import { isGameModeId, type LeaderboardResponseDto } from '../../../shared/src/index.ts';
import { DomainError } from '../domain/errors.ts';
import type { IScoreRepository } from '../domain/ports.ts';

export class GetLeaderboardUseCase {
  private readonly scores: IScoreRepository;

  constructor(scores: IScoreRepository) {
    this.scores = scores;
  }

  async execute(
    rawMode: string,
    rawLimit: number | undefined,
    viewerPlayerId: string | null
  ): Promise<LeaderboardResponseDto> {
    if (!isGameModeId(rawMode)) {
      throw new DomainError('INVALID_GAME_MODE', 400, 'Unsupported leaderboard mode.');
    }
    const limit = Number.isFinite(rawLimit)
      ? Math.max(1, Math.min(50, Math.floor(rawLimit as number)))
      : 15;

    const { entries, viewerEntry } = await this.scores.getLeaderboard(
      rawMode,
      limit,
      viewerPlayerId
    );
    return {
      gameMode: rawMode,
      entries,
      viewerEntry,
      updatedAt: new Date().toISOString(),
    };
  }
}
