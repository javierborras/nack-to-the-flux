import {
  isGameModeId,
  isPlatformId,
  isValidUuid,
  validateScoreSubmission,
  type ScoreSubmissionRequestDto,
  type ScoreSubmissionResponseDto,
} from '../../../shared/src/index.ts';
import { DomainError } from '../domain/errors.ts';
import type { IScoreRepository } from '../domain/ports.ts';

function sanitizeMetaJson(req: ScoreSubmissionRequestDto): string {
  const m = req.meta;
  if (!m || typeof m !== 'object') return '{}';
  const safe: Record<string, string | number | boolean> = {};
  if (typeof m.catches === 'number' && Number.isInteger(m.catches) && m.catches >= 0 && m.catches <= 10_000) {
    safe.catches = m.catches;
  }
  if (typeof m.maxCombo === 'number' && Number.isInteger(m.maxCombo) && m.maxCombo >= 1 && m.maxCombo <= 1_000) {
    safe.maxCombo = m.maxCombo;
  }
  if (typeof m.eraId === 'string' && m.eraId.length <= 32) {
    safe.eraId = m.eraId;
  }
  if (
    typeof m.roundsCleared === 'number' &&
    Number.isInteger(m.roundsCleared) &&
    m.roundsCleared >= 0 &&
    m.roundsCleared <= 100
  ) {
    safe.roundsCleared = m.roundsCleared;
  }
  if (
    typeof m.livesLeft === 'number' &&
    Number.isInteger(m.livesLeft) &&
    m.livesLeft >= 0 &&
    m.livesLeft <= 10
  ) {
    safe.livesLeft = m.livesLeft;
  }
  if (typeof m.won === 'boolean') {
    safe.won = m.won;
  }
  return JSON.stringify(safe);
}

export class SubmitScoreUseCase {
  private readonly scores: IScoreRepository;

  constructor(scores: IScoreRepository) {
    this.scores = scores;
  }

  async execute(
    playerId: string,
    req: ScoreSubmissionRequestDto
  ): Promise<ScoreSubmissionResponseDto> {
    if (!isValidUuid(req.clientRunId)) {
      throw new DomainError(
        'INVALID_CLIENT_RUN_ID',
        400,
        'clientRunId must be a valid UUID idempotency key.'
      );
    }
    if (!isGameModeId(req.gameMode)) {
      throw new DomainError('INVALID_GAME_MODE', 400, 'Unsupported game mode.');
    }
    if (!isPlatformId(req.platform)) {
      throw new DomainError('INVALID_PLATFORM', 400, 'Unsupported platform.');
    }

    const policyCheck = validateScoreSubmission(req);
    if (!policyCheck.ok) {
      throw new DomainError(policyCheck.code, 422, policyCheck.message);
    }

    return this.scores.recordScoreRun({
      runId: crypto.randomUUID(),
      clientRunId: req.clientRunId.toLowerCase(),
      playerId,
      gameMode: req.gameMode,
      score: req.score,
      durationMs: req.durationMs,
      platform: req.platform,
      metaJson: sanitizeMetaJson(req),
      nowIso: new Date().toISOString(),
    });
  }
}
