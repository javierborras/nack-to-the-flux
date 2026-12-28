import type {
  AuthSessionDto,
  GameModeId,
  LeaderboardResponseDto,
  PlayerProfileDto,
  ScoreSubmissionRequestDto,
  ScoreSubmissionResponseDto,
  UpdateProfileRequestDto,
  UsernameCheckResponseDto,
} from '@shared/contracts';

export class BackendApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, status: number, message: string) {
    super(message);
    this.name = 'BackendApiError';
    this.code = code;
    this.status = status;
  }
}

export interface HealthInfo {
  ok: boolean;
  google: boolean;
  steam: boolean;
  devLogin: boolean;
}

/** Narrow authentication port (ISP). */
export interface IAuthClientPort {
  getHealth(): Promise<HealthInfo>;
  signInWithGoogle(idToken: string): Promise<AuthSessionDto>;
  signInDev(displayName?: string): Promise<AuthSessionDto>;
}

/** Narrow profile port (ISP). */
export interface IProfileClientPort {
  getMe(accessToken: string): Promise<PlayerProfileDto>;
  updateMe(accessToken: string, input: UpdateProfileRequestDto): Promise<PlayerProfileDto>;
  checkUsername(username: string, accessToken?: string | null): Promise<UsernameCheckResponseDto>;
}

/** Narrow scoring & leaderboard port (ISP). */
export interface IScoreClientPort {
  submitScore(
    accessToken: string,
    payload: ScoreSubmissionRequestDto
  ): Promise<ScoreSubmissionResponseDto>;
  getLeaderboard(
    gameMode: GameModeId,
    limit: number,
    accessToken?: string | null
  ): Promise<LeaderboardResponseDto>;
}

export interface IGameBackendPort
  extends IAuthClientPort,
    IProfileClientPort,
    IScoreClientPort {
  readonly mode: 'remote' | 'local_fallback';
}
