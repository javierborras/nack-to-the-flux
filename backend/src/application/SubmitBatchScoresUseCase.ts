import type {
  BatchScoreSubmissionRequestDto,
  BatchScoreSubmissionResponseDto,
} from '../../../shared/src/index.ts';
import { DomainError } from '../domain/errors.ts';
import type { AuthenticatePlayerUseCase } from './AuthenticatePlayerUseCase.ts';
import type { SubmitScoreUseCase } from './SubmitScoreUseCase.ts';

const MAX_BATCH_ITEMS = 50;

/**
 * Supports server-to-server score flushes (e.g. Roblox ServerScriptService)
 * to stay comfortably inside platform HttpService rate limits (500 req/min).
 */
export class SubmitBatchScoresUseCase {
  private readonly auth: AuthenticatePlayerUseCase;
  private readonly submitScore: SubmitScoreUseCase;

  constructor(auth: AuthenticatePlayerUseCase, submitScore: SubmitScoreUseCase) {
    this.auth = auth;
    this.submitScore = submitScore;
  }

  async execute(
    batch: BatchScoreSubmissionRequestDto
  ): Promise<BatchScoreSubmissionResponseDto> {
    if (!Array.isArray(batch.items) || batch.items.length === 0) {
      throw new DomainError('EMPTY_BATCH', 400, 'Batch must contain at least one score item.');
    }
    if (batch.items.length > MAX_BATCH_ITEMS) {
      throw new DomainError(
        'BATCH_TOO_LARGE',
        400,
        `Batch cannot exceed ${MAX_BATCH_ITEMS} items.`
      );
    }

    let accepted = 0;
    const results: BatchScoreSubmissionResponseDto['results'] = [];

    for (const item of batch.items) {
      if (
        (item.provider !== 'roblox' && item.provider !== 'steam') ||
        typeof item.providerSubject !== 'string' ||
        item.providerSubject.trim().length === 0 ||
        item.providerSubject.length > 64
      ) {
        results.push({
          clientRunId: item.clientRunId ?? '',
          ok: false,
          error: {
            code: 'INVALID_BATCH_IDENTITY',
            message: 'Batch item must specify provider (roblox|steam) and providerSubject.',
          },
        });
        continue;
      }

      try {
        const session = await this.auth.upsertAndSign({
          provider: item.provider,
          providerSubject: item.providerSubject.trim(),
          email: null,
          displayName: item.suggestedUsername ?? `${item.provider}_${item.providerSubject.trim()}`,
          avatarUrl: null,
        });
        const result = await this.submitScore.execute(session.profile.id, {
          clientRunId: item.clientRunId,
          gameMode: item.gameMode,
          score: item.score,
          durationMs: item.durationMs,
          platform: item.platform,
          meta: item.meta,
        });
        accepted++;
        results.push({ clientRunId: item.clientRunId, ok: true, result });
      } catch (err) {
        if (err instanceof DomainError) {
          results.push({
            clientRunId: item.clientRunId ?? '',
            ok: false,
            error: { code: err.code, message: err.message },
          });
        } else {
          results.push({
            clientRunId: item.clientRunId ?? '',
            ok: false,
            error: { code: 'INTERNAL_ERROR', message: 'Failed to persist batch score item.' },
          });
        }
      }
    }

    return { accepted, results };
  }
}
