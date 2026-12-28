import type {
  ApiErrorDto,
  AuthSessionDto,
  GameModeId,
  LeaderboardResponseDto,
  PlayerProfileDto,
  ScoreSubmissionRequestDto,
  ScoreSubmissionResponseDto,
  UpdateProfileRequestDto,
  UsernameCheckResponseDto,
} from '@shared/contracts';
import { BackendApiError, type HealthInfo, type IGameBackendPort } from './ports';

const REQUEST_TIMEOUT_MS = 6500;

export class HttpGameBackendAdapter implements IGameBackendPort {
  readonly mode = 'remote' as const;
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/g, '');
  }

  private async requestJson<T>(
    path: string,
    init: RequestInit = {},
    accessToken?: string | null
  ): Promise<T> {
    const headers = new Headers(init.headers);
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    if (accessToken) {
      headers.set('Authorization', `Bearer ${accessToken}`);
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers,
        signal: controller.signal,
      });
      const text = await response.text();
      let parsed: unknown = null;
      if (text) {
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = null;
        }
      }
      if (!response.ok) {
        const apiErr = parsed as Partial<ApiErrorDto> | null;
        const code = apiErr?.error?.code ?? `HTTP_${response.status}`;
        const msg = apiErr?.error?.message ?? `Request failed (${response.status})`;
        throw new BackendApiError(code, response.status, msg);
      }
      return parsed as T;
    } catch (err) {
      if (err instanceof BackendApiError) throw err;
      throw new BackendApiError('NETWORK_ERROR', 0, 'Backend unreachable.');
    } finally {
      window.clearTimeout(timer);
    }
  }

  async getHealth(): Promise<HealthInfo> {
    const res = await this.requestJson<{
      ok: boolean;
      providers?: { google?: boolean; steam?: boolean; devLogin?: boolean };
    }>('/health');
    return {
      ok: Boolean(res.ok),
      google: Boolean(res.providers?.google),
      steam: Boolean(res.providers?.steam),
      devLogin: Boolean(res.providers?.devLogin),
    };
  }

  signInWithGoogle(idToken: string): Promise<AuthSessionDto> {
    return this.requestJson<AuthSessionDto>('/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
  }

  signInDev(displayName = 'pilot_local'): Promise<AuthSessionDto> {
    return this.requestJson<AuthSessionDto>('/auth/dev', {
      method: 'POST',
      body: JSON.stringify({ displayName }),
    });
  }

  async getMe(accessToken: string): Promise<PlayerProfileDto> {
    const res = await this.requestJson<{ profile: PlayerProfileDto }>('/me', {}, accessToken);
    return res.profile;
  }

  async updateMe(
    accessToken: string,
    input: UpdateProfileRequestDto
  ): Promise<PlayerProfileDto> {
    const res = await this.requestJson<{ profile: PlayerProfileDto }>(
      '/me',
      { method: 'PATCH', body: JSON.stringify(input) },
      accessToken
    );
    return res.profile;
  }

  checkUsername(
    username: string,
    accessToken?: string | null
  ): Promise<UsernameCheckResponseDto> {
    return this.requestJson<UsernameCheckResponseDto>(
      `/profiles/check-username?u=${encodeURIComponent(username)}`,
      {},
      accessToken
    );
  }

  submitScore(
    accessToken: string,
    payload: ScoreSubmissionRequestDto
  ): Promise<ScoreSubmissionResponseDto> {
    return this.requestJson<ScoreSubmissionResponseDto>(
      '/scores',
      { method: 'POST', body: JSON.stringify(payload) },
      accessToken
    );
  }

  getLeaderboard(
    gameMode: GameModeId,
    limit: number,
    accessToken?: string | null
  ): Promise<LeaderboardResponseDto> {
    return this.requestJson<LeaderboardResponseDto>(
      `/leaderboards/${encodeURIComponent(gameMode)}?limit=${Math.max(1, Math.min(50, limit))}`,
      {},
      accessToken
    );
  }
}
