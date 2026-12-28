import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import type {
  AuthSessionDto,
  BatchScoreSubmissionResponseDto,
  LeaderboardResponseDto,
  PlayerProfileDto,
  ScoreSubmissionResponseDto,
  UsernameCheckResponseDto,
} from '../../shared/src/index.ts';
import { AuthenticatePlayerUseCase } from '../src/application/AuthenticatePlayerUseCase.ts';
import { CheckUsernameUseCase } from '../src/application/CheckUsernameUseCase.ts';
import { GetLeaderboardUseCase } from '../src/application/GetLeaderboardUseCase.ts';
import { SubmitBatchScoresUseCase } from '../src/application/SubmitBatchScoresUseCase.ts';
import { SubmitScoreUseCase } from '../src/application/SubmitScoreUseCase.ts';
import { UpdatePlayerProfileUseCase } from '../src/application/UpdatePlayerProfileUseCase.ts';
import { createApp } from '../src/http/app.ts';
import { base64UrlEncode, utf8Encode } from '../src/infrastructure/auth/cryptoUtils.ts';
import { GoogleOidcVerifier } from '../src/infrastructure/auth/GoogleOidcVerifier.ts';
import { JwtTokenSigner } from '../src/infrastructure/auth/JwtTokenSigner.ts';
import { RobloxHmacVerifier } from '../src/infrastructure/auth/RobloxHmacVerifier.ts';
import { SteamTicketVerifier } from '../src/infrastructure/auth/SteamTicketVerifier.ts';
import { D1PlayerRepository } from '../src/infrastructure/d1/D1PlayerRepository.ts';
import { D1ScoreRepository } from '../src/infrastructure/d1/D1ScoreRepository.ts';
import { NodeSqliteD1Adapter } from '../src/infrastructure/d1/NodeSqliteD1Adapter.ts';
import { MemoryRateLimiter } from '../src/infrastructure/rateLimit/MemoryRateLimiter.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const MIGRATION_SQL = readFileSync(
  join(__dirname, '..', 'migrations', '0001_init.sql'),
  'utf8'
);

const GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
const ROBLOX_HMAC_SECRET = 'super-secret-roblox-hmac-key-88mph';
const JWT_SECRET = 'unit-test-jwt-secret-key-at-least-32-bytes';

async function createRsaTestIssuer() {
  const pair = (await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify']
  )) as CryptoKeyPair;

  const publicJwk = (await crypto.subtle.exportKey('jwk', pair.publicKey)) as JsonWebKey;
  const jwksPayload = {
    keys: [{ ...publicJwk, kid: 'test-kid-1', alg: 'RS256', use: 'sig' }],
  };

  async function signGoogleToken(overrides: Record<string, unknown> = {}): Promise<string> {
    const nowSec = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(
      utf8Encode(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: 'test-kid-1' }))
    );
    const payload = base64UrlEncode(
      utf8Encode(
        JSON.stringify({
          iss: 'https://accounts.google.com',
          aud: GOOGLE_CLIENT_ID,
          sub: 'google-sub-1001',
          email: 'marty@hillvalley.test',
          email_verified: true,
          name: 'Marty McFly',
          picture: 'https://lh3.googleusercontent.com/a/example-photo',
          exp: nowSec + 3600,
          ...overrides,
        })
      )
    );
    const sig = await crypto.subtle.sign(
      'RSASSA-PKCS1-v1_5',
      pair.privateKey,
      utf8Encode(`${header}.${payload}`)
    );
    return `${header}.${payload}.${base64UrlEncode(new Uint8Array(sig))}`;
  }

  return { jwksPayload, signGoogleToken };
}

async function signRobloxBatch(body: string, timestamp: number): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    utf8Encode(ROBLOX_HMAC_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, utf8Encode(`${timestamp}.${body}`));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function createTestHarness() {
  const issuer = await createRsaTestIssuer();
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(MIGRATION_SQL);
  const db = new NodeSqliteD1Adapter(sqlite);
  const playerRepo = new D1PlayerRepository(db);
  const scoreRepo = new D1ScoreRepository(db);
  const tokenSigner = new JwtTokenSigner(JWT_SECRET);

  const googleVerifier = new GoogleOidcVerifier({
    allowedClientIds: [GOOGLE_CLIENT_ID],
    fetchFn: async () =>
      new Response(JSON.stringify(issuer.jwksPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  });

  const steamVerifier = new SteamTicketVerifier({
    webApiKey: 'test-steam-key',
    appId: '123456',
    fetchFn: async (input) => {
      const url = new URL(String(input));
      const ticket = url.searchParams.get('ticket');
      if (ticket === 'abcdef0123456789') {
        return new Response(
          JSON.stringify({
            response: { params: { result: 'OK', steamid: '76561198000000088' } },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ response: { error: { errorcode: 102, errordesc: 'Invalid ticket' } } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    },
  });

  const authUseCase = new AuthenticatePlayerUseCase(
    [googleVerifier, steamVerifier],
    playerRepo,
    tokenSigner
  );
  const submitScoreUseCase = new SubmitScoreUseCase(scoreRepo);
  const app = createApp({
    allowedOrigins: ['http://localhost:5173'],
    googleAuthConfigured: true,
    steamAuthConfigured: true,
    allowDevLogin: false,
    authUseCase,
    checkUsernameUseCase: new CheckUsernameUseCase(playerRepo),
    updateProfileUseCase: new UpdatePlayerProfileUseCase(playerRepo),
    submitScoreUseCase,
    submitBatchScoresUseCase: new SubmitBatchScoresUseCase(authUseCase, submitScoreUseCase),
    getLeaderboardUseCase: new GetLeaderboardUseCase(scoreRepo),
    playerRepo,
    tokenSigner,
    batchVerifier: new RobloxHmacVerifier(ROBLOX_HMAC_SECRET),
    rateLimiter: new MemoryRateLimiter(),
  });

  return { app, issuer };
}

test('Google OIDC login creates canonical player, enforces unique usernames, and rejects bad tokens', async () => {
  const { app, issuer } = await createTestHarness();

  // Bad audience rejected with 401
  const badToken = await issuer.signGoogleToken({ aud: 'wrong-client-id' });
  const badRes = await app.request('/api/v1/auth/google', {
    method: 'POST',
    headers: { Authorization: `Bearer ${badToken}` },
  });
  assert.equal(badRes.status, 401);

  // Valid login for Marty
  const token1 = await issuer.signGoogleToken();
  const res1 = await app.request('/api/v1/auth/google', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert.equal(res1.status, 200);
  const session1 = (await res1.json()) as AuthSessionDto;
  assert.equal(session1.isNewPlayer, true);
  assert.equal(session1.profile.avatarKind, 'oauth');
  assert.equal(
    session1.profile.avatarUrl,
    'https://lh3.googleusercontent.com/a/example-photo'
  );

  // Update username + avatar preset
  const patchRes = await app.request('/api/v1/me', {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${session1.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      username: 'Marty_88',
      avatarKind: 'preset',
      avatarPresetId: 'flux_capacitor',
    }),
  });
  assert.equal(patchRes.status, 200);
  const updated1 = (await patchRes.json()) as { profile: PlayerProfileDto };
  assert.equal(updated1.profile.username, 'Marty_88');
  assert.equal(updated1.profile.avatarPresetId, 'flux_capacitor');
  assert.equal(updated1.profile.needsProfileSetup, false);

  // Reserved username rejected with 400
  const reservedRes = await app.request('/api/v1/me', {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${session1.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username: 'admin' }),
  });
  assert.equal(reservedRes.status, 400);

  // Second Google account cannot take "marty_88" (case-insensitive UNIQUE)
  const token2 = await issuer.signGoogleToken({
    sub: 'google-sub-2002',
    email: 'biff@hillvalley.test',
    name: 'Biff Tannen',
    picture: 'https://evil.example.com/tracker.png',
  });
  const res2 = await app.request('/api/v1/auth/google', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token2}` },
  });
  const session2 = (await res2.json()) as AuthSessionDto;
  assert.equal(session2.profile.avatarUrl, null);
  assert.equal(session2.profile.avatarKind, 'preset');

  const checkRes = await app.request('/api/v1/profiles/check-username?u=marty_88', {
    headers: { Authorization: `Bearer ${session2.accessToken}` },
  });
  const check = (await checkRes.json()) as UsernameCheckResponseDto;
  assert.equal(check.available, false);
  assert.equal(check.reason, 'TAKEN');

  const collideRes = await app.request('/api/v1/me', {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${session2.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ username: 'marty_88' }),
  });
  assert.equal(collideRes.status, 409);
});

test('Score submission enforces idempotency, personal best, plausibility caps, and leaderboard ranking', async () => {
  const { app, issuer } = await createTestHarness();
  const token = await issuer.signGoogleToken();
  const authRes = await app.request('/api/v1/auth/google', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const session = (await authRes.json()) as AuthSessionDto;

  const runId1 = crypto.randomUUID();
  const submit1 = await app.request('/api/v1/scores', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      clientRunId: runId1,
      gameMode: 'flux_chase',
      score: 12500,
      durationMs: 45000,
      platform: 'web',
      meta: { catches: 8, maxCombo: 4, eraId: '2015_neon' },
    }),
  });
  assert.equal(submit1.status, 200);
  const s1 = (await submit1.json()) as ScoreSubmissionResponseDto;
  assert.equal(s1.isNewBest, true);
  assert.equal(s1.deduplicated, false);
  assert.equal(s1.rank, 1);

  // Duplicate retry with same clientRunId is deduplicated
  const dupRes = await app.request('/api/v1/scores', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      clientRunId: runId1,
      gameMode: 'flux_chase',
      score: 12500,
      durationMs: 45000,
      platform: 'web',
    }),
  });
  const dup = (await dupRes.json()) as ScoreSubmissionResponseDto;
  assert.equal(dup.deduplicated, true);
  assert.equal(dup.runId, s1.runId);

  // Lower score does not overwrite personal best
  const lowerRes = await app.request('/api/v1/scores', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      clientRunId: crypto.randomUUID(),
      gameMode: 'flux_chase',
      score: 5000,
      durationMs: 30000,
      platform: 'web',
    }),
  });
  const lower = (await lowerRes.json()) as ScoreSubmissionResponseDto;
  assert.equal(lower.isNewBest, false);
  assert.equal(lower.bestScore, 12500);

  // Impossible tampered score rejected with 422
  const cheatRes = await app.request('/api/v1/scores', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      clientRunId: crypto.randomUUID(),
      gameMode: 'flux_chase',
      score: 999999,
      durationMs: 3000,
      platform: 'web',
    }),
  });
  assert.equal(cheatRes.status, 422);

  // Roblox HMAC-signed batch adds a higher player onto the same global leaderboard
  const batchBody = JSON.stringify({
    items: [
      {
        provider: 'roblox',
        providerSubject: '99887766',
        suggestedUsername: 'BloxRunner',
        clientRunId: crypto.randomUUID(),
        gameMode: 'flux_chase',
        score: 28000,
        durationMs: 60000,
        platform: 'roblox',
      },
    ],
  });
  const ts = Math.floor(Date.now() / 1000);
  const badSigRes = await app.request('/api/v1/scores/batch', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Flux-Timestamp': String(ts),
      'X-Flux-Signature': '00'.repeat(32),
    },
    body: batchBody,
  });
  assert.equal(badSigRes.status, 401);

  const goodSig = await signRobloxBatch(batchBody, ts);
  const batchRes = await app.request('/api/v1/scores/batch', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Flux-Timestamp': String(ts),
      'X-Flux-Signature': goodSig,
    },
    body: batchBody,
  });
  assert.equal(batchRes.status, 200);
  const batchData = (await batchRes.json()) as BatchScoreSubmissionResponseDto;
  assert.equal(batchData.accepted, 1);

  // Leaderboard reflects Roblox player at #1 and Google player at #2
  const lbRes = await app.request('/api/v1/leaderboards/flux_chase?limit=10', {
    headers: { Authorization: `Bearer ${session.accessToken}` },
  });
  const lb = (await lbRes.json()) as LeaderboardResponseDto;
  assert.equal(lb.entries.length, 2);
  assert.equal(lb.entries[0].platform, 'roblox');
  assert.equal(lb.entries[0].score, 28000);
  assert.equal(lb.viewerEntry?.rank, 2);
  assert.equal(lb.viewerEntry?.score, 12500);
});

test('Steam ticket verifier authenticates Steamworks players via same canonical session contract', async () => {
  const { app } = await createTestHarness();

  const badRes = await app.request('/api/v1/auth/steam', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticket: '1111222233334444' }),
  });
  assert.equal(badRes.status, 401);

  const okRes = await app.request('/api/v1/auth/steam', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ticket: 'abcdef0123456789' }),
  });
  assert.equal(okRes.status, 200);
  const session = (await okRes.json()) as AuthSessionDto;
  assert.deepEqual(session.profile.providers, ['steam']);
  assert.equal(session.profile.avatarKind, 'preset');
});

test('GoogleOidcVerifier and SteamTicketVerifier invoke fetch without binding class instance as this', async () => {
  const issuer = await createRsaTestIssuer();
  let jwksCalls = 0;

  function strictGlobalFetch(
    this: unknown,
    input: RequestInfo | URL,
    _init?: RequestInit
  ): Promise<Response> {
    if (this !== undefined && this !== globalThis) {
      throw new TypeError('Illegal invocation: function called with incorrect this reference');
    }
    const url = String(input);
    if (url.includes('oauth2/v3/certs')) {
      jwksCalls += 1;
      return Promise.resolve(
        new Response(JSON.stringify(issuer.jwksPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    }
    return Promise.resolve(
      new Response(
        JSON.stringify({
          response: { params: { result: 'OK', steamid: '76561198000000099' } },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
  }

  const googleVerifier = new GoogleOidcVerifier({
    allowedClientIds: [GOOGLE_CLIENT_ID],
    fetchFn: strictGlobalFetch,
  });
  const token = await issuer.signGoogleToken();
  const id1 = await googleVerifier.verify(token);
  const id2 = await googleVerifier.verify(token);
  assert.equal(id1.provider, 'google');
  assert.equal(id2.providerSubject, 'google-sub-1001');
  assert.equal(jwksCalls, 1);

  const steamVerifier = new SteamTicketVerifier({
    webApiKey: 'test-steam-key',
    appId: '123456',
    fetchFn: strictGlobalFetch,
  });
  const steamId = await steamVerifier.verify('abcdef0123456789');
  assert.equal(steamId.provider, 'steam');
  assert.equal(steamId.providerSubject, '76561198000000099');
});
