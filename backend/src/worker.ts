import { AuthenticatePlayerUseCase } from './application/AuthenticatePlayerUseCase.ts';
import { CheckUsernameUseCase } from './application/CheckUsernameUseCase.ts';
import { GetLeaderboardUseCase } from './application/GetLeaderboardUseCase.ts';
import { SubmitBatchScoresUseCase } from './application/SubmitBatchScoresUseCase.ts';
import { SubmitScoreUseCase } from './application/SubmitScoreUseCase.ts';
import { UpdatePlayerProfileUseCase } from './application/UpdatePlayerProfileUseCase.ts';
import { createApp } from './http/app.ts';
import { GoogleOidcVerifier } from './infrastructure/auth/GoogleOidcVerifier.ts';
import { JwtTokenSigner } from './infrastructure/auth/JwtTokenSigner.ts';
import { RobloxHmacVerifier } from './infrastructure/auth/RobloxHmacVerifier.ts';
import { SteamTicketVerifier } from './infrastructure/auth/SteamTicketVerifier.ts';
import { D1PlayerRepository } from './infrastructure/d1/D1PlayerRepository.ts';
import { D1ScoreRepository } from './infrastructure/d1/D1ScoreRepository.ts';
import { MemoryRateLimiter } from './infrastructure/rateLimit/MemoryRateLimiter.ts';

export interface Env {
  DB: D1Database;
  JWT_SECRET: string;
  ALLOWED_ORIGINS?: string;
  GOOGLE_CLIENT_IDS?: string;
  ROBLOX_SERVER_HMAC_SECRET?: string;
  STEAM_WEB_API_KEY?: string;
  STEAM_APP_ID?: string;
}

const rateLimiter = new MemoryRateLimiter();

interface CachedAuthDeps {
  key: string;
  googleClientIds: string[];
  allowedOrigins: string[];
  steamAuthConfigured: boolean;
  googleVerifier: GoogleOidcVerifier;
  steamVerifier: SteamTicketVerifier;
  tokenSigner: JwtTokenSigner;
  batchVerifier: RobloxHmacVerifier;
}

let cachedAuthDeps: CachedAuthDeps | null = null;

function getAuthDeps(env: Env): CachedAuthDeps {
  const key = [
    env.JWT_SECRET,
    env.GOOGLE_CLIENT_IDS ?? '',
    env.STEAM_WEB_API_KEY ?? '',
    env.STEAM_APP_ID ?? '',
    env.ROBLOX_SERVER_HMAC_SECRET ?? '',
    env.ALLOWED_ORIGINS ?? '',
  ].join('\0');

  if (cachedAuthDeps && cachedAuthDeps.key === key) {
    return cachedAuthDeps;
  }

  const googleClientIds = (env.GOOGLE_CLIENT_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const allowedOrigins = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  cachedAuthDeps = {
    key,
    googleClientIds,
    allowedOrigins,
    steamAuthConfigured: Boolean(env.STEAM_WEB_API_KEY && env.STEAM_APP_ID),
    googleVerifier: new GoogleOidcVerifier({ allowedClientIds: googleClientIds }),
    steamVerifier: new SteamTicketVerifier({
      webApiKey: env.STEAM_WEB_API_KEY ?? '',
      appId: env.STEAM_APP_ID ?? '',
    }),
    tokenSigner: new JwtTokenSigner(env.JWT_SECRET),
    batchVerifier: new RobloxHmacVerifier(env.ROBLOX_SERVER_HMAC_SECRET ?? ''),
  };
  return cachedAuthDeps;
}

function buildWorkerApp(env: Env) {
  const authDeps = getAuthDeps(env);
  const playerRepo = new D1PlayerRepository(env.DB);
  const scoreRepo = new D1ScoreRepository(env.DB);

  const authUseCase = new AuthenticatePlayerUseCase(
    [authDeps.googleVerifier, authDeps.steamVerifier],
    playerRepo,
    authDeps.tokenSigner
  );
  const submitScoreUseCase = new SubmitScoreUseCase(scoreRepo);

  return createApp({
    allowedOrigins: authDeps.allowedOrigins,
    googleAuthConfigured: authDeps.googleClientIds.length > 0,
    steamAuthConfigured: authDeps.steamAuthConfigured,
    allowDevLogin: false,
    authUseCase,
    checkUsernameUseCase: new CheckUsernameUseCase(playerRepo),
    updateProfileUseCase: new UpdatePlayerProfileUseCase(playerRepo),
    submitScoreUseCase,
    submitBatchScoresUseCase: new SubmitBatchScoresUseCase(authUseCase, submitScoreUseCase),
    getLeaderboardUseCase: new GetLeaderboardUseCase(scoreRepo),
    playerRepo,
    tokenSigner: authDeps.tokenSigner,
    batchVerifier: authDeps.batchVerifier,
    rateLimiter,
  });
}

const worker: ExportedHandler<Env> = {
  fetch(request, env, ctx) {
    if (!env.JWT_SECRET || env.JWT_SECRET.length < 16) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'SERVER_MISCONFIGURED',
            message: 'JWT_SECRET secret is missing or too short.',
          },
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return buildWorkerApp(env).fetch(request, env, ctx);
  },
};

export default worker;
