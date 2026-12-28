import type { GameModeId, ScoreSubmissionRequestDto } from './contracts.ts';

export type ScorePolicyResult =
  | { ok: true }
  | { ok: false; code: string; message: string };

/**
 * Open/Closed validation policy per game mode.
 * Add new modes by registering a new IScorePolicy entry in SCORE_POLICIES.
 */
export interface IScorePolicy {
  readonly gameMode: GameModeId;
  validate(req: ScoreSubmissionRequestDto): ScorePolicyResult;
}

interface ScoreBounds {
  readonly maxScore: number;
  readonly minDurationMs: number;
  readonly maxDurationMs: number;
  readonly baseGraceScore: number;
  readonly maxPointsPerSecond: number;
}

function createBoundedScorePolicy(gameMode: GameModeId, bounds: ScoreBounds): IScorePolicy {
  return {
    gameMode,
    validate(req: ScoreSubmissionRequestDto): ScorePolicyResult {
      if (req.gameMode !== gameMode) {
        return {
          ok: false,
          code: 'INVALID_GAME_MODE',
          message: `Score policy mismatch for mode "${req.gameMode}".`,
        };
      }
      if (!Number.isInteger(req.score) || req.score < 0 || req.score > bounds.maxScore) {
        return {
          ok: false,
          code: 'SCORE_OUT_OF_RANGE',
          message: `Score must be an integer between 0 and ${bounds.maxScore}.`,
        };
      }
      if (
        !Number.isInteger(req.durationMs) ||
        req.durationMs < bounds.minDurationMs ||
        req.durationMs > bounds.maxDurationMs
      ) {
        return {
          ok: false,
          code: 'DURATION_OUT_OF_RANGE',
          message: `Run duration must be between ${bounds.minDurationMs}ms and ${bounds.maxDurationMs}ms.`,
        };
      }
      const maxAllowedForDuration = Math.max(
        bounds.baseGraceScore,
        Math.ceil((req.durationMs / 1000) * bounds.maxPointsPerSecond)
      );
      if (req.score > maxAllowedForDuration) {
        return {
          ok: false,
          code: 'SCORE_RATE_EXCEEDED',
          message: 'Score exceeds plausible points-per-second ceiling for run duration.',
        };
      }
      return { ok: true };
    },
  };
}

export const FluxChaseScorePolicy: IScorePolicy = createBoundedScorePolicy('flux_chase', {
  maxScore: 5_000_000,
  minDurationMs: 2_500,
  maxDurationMs: 7_200_000,
  baseGraceScore: 8_000,
  maxPointsPerSecond: 6_500,
});

export const WildGunmanScorePolicy: IScorePolicy = createBoundedScorePolicy('wild_gunman', {
  maxScore: 120_000,
  minDurationMs: 2_500,
  maxDurationMs: 1_800_000,
  baseGraceScore: 6_000,
  maxPointsPerSecond: 4_500,
});

export const SCORE_POLICIES: Readonly<Record<GameModeId, IScorePolicy>> = {
  flux_chase: FluxChaseScorePolicy,
  wild_gunman: WildGunmanScorePolicy,
};

export function validateScoreSubmission(req: ScoreSubmissionRequestDto): ScorePolicyResult {
  const policy = SCORE_POLICIES[req.gameMode];
  if (!policy) {
    return {
      ok: false,
      code: 'UNSUPPORTED_GAME_MODE',
      message: `Unsupported game mode "${String(req.gameMode)}".`,
    };
  }
  return policy.validate(req);
}
