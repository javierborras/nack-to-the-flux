import { Hono, type Context } from 'hono';
import {
  sanitizeUsernameSeed,
  type BatchScoreSubmissionRequestDto,
  type ScoreSubmissionRequestDto,
  type UpdateProfileRequestDto,
} from '../../../shared/src/index.ts';
import type { AuthenticatePlayerUseCase } from '../application/AuthenticatePlayerUseCase.ts';
import type { CheckUsernameUseCase } from '../application/CheckUsernameUseCase.ts';
import type { GetLeaderboardUseCase } from '../application/GetLeaderboardUseCase.ts';
import type { SubmitBatchScoresUseCase } from '../application/SubmitBatchScoresUseCase.ts';
import type { SubmitScoreUseCase } from '../application/SubmitScoreUseCase.ts';
import type { UpdatePlayerProfileUseCase } from '../application/UpdatePlayerProfileUseCase.ts';
import { DomainError } from '../domain/errors.ts';
import type {
  IPlayerRepository,
  IRateLimiter,
  IServerBatchVerifier,
  ITokenSigner,
} from '../domain/ports.ts';

export interface AppDependencies {
  allowedOrigins: string[];
  googleAuthConfigured: boolean;
  steamAuthConfigured: boolean;
  allowDevLogin: boolean;
  authUseCase: AuthenticatePlayerUseCase;
  checkUsernameUseCase: CheckUsernameUseCase;
  updateProfileUseCase: UpdatePlayerProfileUseCase;
  submitScoreUseCase: SubmitScoreUseCase;
  submitBatchScoresUseCase: SubmitBatchScoresUseCase;
  getLeaderboardUseCase: GetLeaderboardUseCase;
  playerRepo: IPlayerRepository;
  tokenSigner: ITokenSigner;
  batchVerifier: IServerBatchVerifier;
  rateLimiter: IRateLimiter;
}

const MAX_STANDARD_BODY_BYTES = 2048;
const MAX_BATCH_BODY_BYTES = 16384;

function clientIp(c: Context): string {
  return (
    c.req.header('cf-connecting-ip') ??
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ??
    'local'
  );
}

function extractBearer(c: Context): string | null {
  const header = c.req.header('authorization') ?? '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 && token.length <= 16384 ? token : null;
}

async function readBoundedText(c: Context, maxBytes: number): Promise<string> {
  const contentLength = c.req.header('content-length');
  if (contentLength) {
    const parsed = Number.parseInt(contentLength, 10);
    if (Number.isFinite(parsed) && parsed > maxBytes) {
      throw new DomainError('PAYLOAD_TOO_LARGE', 413, 'Request body exceeds limit.');
    }
  }
  const reader = c.req.raw.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new DomainError('PAYLOAD_TOO_LARGE', 413, 'Request body exceeds limit.');
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

async function readBoundedJson<T>(c: Context, maxBytes = MAX_STANDARD_BODY_BYTES): Promise<T> {
  const raw = await readBoundedText(c, maxBytes);
  if (!raw.trim()) {
    throw new DomainError('INVALID_JSON', 400, 'JSON request body is required.');
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new DomainError('INVALID_JSON', 400, 'Malformed JSON request body.');
  }
}

export function createApp(deps: AppDependencies): Hono {
  const app = new Hono();
  const originSet = new Set(deps.allowedOrigins.map((o) => o.trim()).filter(Boolean));

  app.use('*', async (c, next) => {
    const origin = c.req.header('origin');
    const allowed = origin && (originSet.has('*') || originSet.has(origin));
    if (allowed) {
      c.header('Access-Control-Allow-Origin', origin);
      c.header('Vary', 'Origin');
      c.header('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
      c.header(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Flux-Timestamp, X-Flux-Signature'
      );
      c.header('Access-Control-Max-Age', '86400');
    }
    if (c.req.method === 'OPTIONS') {
      return c.body(null, 204);
    }
    await next();
  });

  app.onError((err, c) => {
    if (err instanceof DomainError) {
      return c.json(
        { error: { code: err.code, message: err.message } },
        err.status as 400 | 401 | 403 | 404 | 409 | 413 | 422 | 429 | 500 | 503
      );
    }
    console.error(JSON.stringify({ level: 'error', msg: err.message }));
    return c.json(
      { error: { code: 'INTERNAL_ERROR', message: 'Unexpected server error.' } },
      500
    );
  });

  const requireSession = async (c: Context): Promise<string> => {
    const token = extractBearer(c);
    if (!token) {
      throw new DomainError('UNAUTHORIZED', 401, 'Missing Bearer session token.');
    }
    const verified = await deps.tokenSigner.verifySession(token);
    if (!verified) {
      throw new DomainError('UNAUTHORIZED', 401, 'Session expired or invalid.');
    }
    return verified.playerId;
  };

  const optionalSession = async (c: Context): Promise<string | null> => {
    const token = extractBearer(c);
    if (!token) return null;
    const verified = await deps.tokenSigner.verifySession(token);
    return verified?.playerId ?? null;
  };

  app.get('/api/v1/health', (c) => {
    return c.json({
      ok: true,
      service: 'flux-chase-api',
      providers: {
        google: deps.googleAuthConfigured,
        steam: deps.steamAuthConfigured,
        robloxBatch: true,
        devLogin: deps.allowDevLogin,
      },
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/v1/auth/google', async (c) => {
    c.header('Cache-Control', 'no-store');
    if (!deps.rateLimiter.allow(`auth:${clientIp(c)}`, 20, 60_000)) {
      throw new DomainError('RATE_LIMITED', 429, 'Too many sign-in attempts. Wait a minute.');
    }
    let idToken = extractBearer(c);
    if (!idToken) {
      const body = await readBoundedJson<{ idToken?: string }>(c, 16384);
      idToken = typeof body.idToken === 'string' ? body.idToken : null;
    }
    if (!idToken) {
      throw new DomainError('INVALID_GOOGLE_TOKEN', 401, 'Missing Google ID token.');
    }
    const session = await deps.authUseCase.execute('google', idToken);
    return c.json(session);
  });

  app.post('/api/v1/auth/steam', async (c) => {
    c.header('Cache-Control', 'no-store');
    if (!deps.rateLimiter.allow(`auth:${clientIp(c)}`, 20, 60_000)) {
      throw new DomainError('RATE_LIMITED', 429, 'Too many sign-in attempts. Wait a minute.');
    }
    const body = await readBoundedJson<{ ticket?: string }>(c, 8192);
    if (typeof body.ticket !== 'string' || !body.ticket.trim()) {
      throw new DomainError('INVALID_STEAM_TICKET', 401, 'Missing Steam auth ticket.');
    }
    const session = await deps.authUseCase.execute('steam', body.ticket);
    return c.json(session);
  });

  if (deps.allowDevLogin) {
    app.post('/api/v1/auth/dev', async (c) => {
      c.header('Cache-Control', 'no-store');
      const body = await readBoundedJson<{ displayName?: string; subject?: string }>(c);
      const displayName = sanitizeUsernameSeed(body.displayName ?? 'pilot_dev');
      const subject =
        typeof body.subject === 'string' && body.subject.trim()
          ? body.subject.trim().slice(0, 64)
          : `local_${displayName.toLowerCase()}`;
      const session = await deps.authUseCase.upsertAndSign({
        provider: 'google',
        providerSubject: subject,
        email: `${displayName.toLowerCase()}@local.dev`,
        displayName,
        avatarUrl: null,
      });
      return c.json(session);
    });
  }

  app.get('/api/v1/me', async (c) => {
    c.header('Cache-Control', 'no-store');
    const playerId = await requireSession(c);
    const profile = await deps.playerRepo.findById(playerId);
    if (!profile) {
      throw new DomainError('PLAYER_NOT_FOUND', 404, 'Player profile not found.');
    }
    return c.json({ profile });
  });

  app.patch('/api/v1/me', async (c) => {
    c.header('Cache-Control', 'no-store');
    const playerId = await requireSession(c);
    if (!deps.rateLimiter.allow(`profile:${playerId}`, 30, 60_000)) {
      throw new DomainError('RATE_LIMITED', 429, 'Too many profile updates.');
    }
    const body = await readBoundedJson<UpdateProfileRequestDto>(c);
    const profile = await deps.updateProfileUseCase.execute(playerId, body);
    return c.json({ profile });
  });

  app.get('/api/v1/profiles/check-username', async (c) => {
    const raw = c.req.query('u') ?? '';
    const viewerId = await optionalSession(c);
    const result = await deps.checkUsernameUseCase.execute(raw, viewerId ?? undefined);
    return c.json(result);
  });

  app.post('/api/v1/scores', async (c) => {
    const playerId = await requireSession(c);
    if (!deps.rateLimiter.allow(`score:${playerId}`, 30, 60_000)) {
      throw new DomainError('RATE_LIMITED', 429, 'Too many score submissions.');
    }
    const body = await readBoundedJson<ScoreSubmissionRequestDto>(c);
    const result = await deps.submitScoreUseCase.execute(playerId, body);
    return c.json(result);
  });

  app.post('/api/v1/scores/batch', async (c) => {
    const rawBody = await readBoundedText(c, MAX_BATCH_BODY_BYTES);
    const ok = await deps.batchVerifier.verifyBatchSignature(
      rawBody,
      c.req.header('x-flux-timestamp'),
      c.req.header('x-flux-signature')
    );
    if (!ok) {
      throw new DomainError('UNAUTHORIZED_BATCH', 401, 'Invalid server batch signature.');
    }
    let parsed: BatchScoreSubmissionRequestDto;
    try {
      parsed = JSON.parse(rawBody) as BatchScoreSubmissionRequestDto;
    } catch {
      throw new DomainError('INVALID_JSON', 400, 'Malformed JSON batch body.');
    }
    const result = await deps.submitBatchScoresUseCase.execute(parsed);
    return c.json(result);
  });

  app.get('/api/v1/leaderboards/:mode', async (c) => {
    const mode = c.req.param('mode');
    const limitParam = c.req.query('limit');
    const limit = limitParam ? Number.parseInt(limitParam, 10) : undefined;
    const viewerId = await optionalSession(c);
    const board = await deps.getLeaderboardUseCase.execute(mode, limit, viewerId);
    return c.json(board);
  });

  return app;
}
