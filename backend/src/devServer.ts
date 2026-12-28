import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import type { AvatarPresetId, PlatformId } from '../../shared/src/index.ts';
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
import { NodeSqliteD1Adapter } from './infrastructure/d1/NodeSqliteD1Adapter.ts';
import { MemoryRateLimiter } from './infrastructure/rateLimit/MemoryRateLimiter.ts';

const __dirname = dirname(fileURLToPath(import.meta.url));
const backendRoot = join(__dirname, '..');

// Load local gitignored .dev.vars if present without printing any values.
const devVarsPath = join(backendRoot, '.dev.vars');
if (existsSync(devVarsPath)) {
  const lines = readFileSync(devVarsPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

const dbPath = join(backendRoot, '.local', 'dev.sqlite');
mkdirSync(dirname(dbPath), { recursive: true });

const sqlite = new DatabaseSync(dbPath);
const migrationSql = readFileSync(join(backendRoot, 'migrations', '0001_init.sql'), 'utf8');
sqlite.exec(migrationSql);

const db = new NodeSqliteD1Adapter(sqlite);
const playerRepo = new D1PlayerRepository(db);
const scoreRepo = new D1ScoreRepository(db);
const jwtSecret = process.env.JWT_SECRET ?? 'local-dev-secret-change-in-prod-88mph';
const googleClientIds = (process.env.GOOGLE_CLIENT_IDS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const tokenSigner = new JwtTokenSigner(jwtSecret);
const googleVerifier = new GoogleOidcVerifier({ allowedClientIds: googleClientIds });
const steamVerifier = new SteamTicketVerifier({
  webApiKey: process.env.STEAM_WEB_API_KEY ?? '',
  appId: process.env.STEAM_APP_ID ?? '',
});
const batchVerifier = new RobloxHmacVerifier(
  process.env.ROBLOX_SERVER_HMAC_SECRET ?? 'local-dev-roblox-hmac'
);

const authUseCase = new AuthenticatePlayerUseCase(
  [googleVerifier, steamVerifier],
  playerRepo,
  tokenSigner
);
const submitScoreUseCase = new SubmitScoreUseCase(scoreRepo);

async function seedIfEmpty(): Promise<void> {
  const existing = await scoreRepo.getLeaderboard('flux_chase', 1, null);
  if (existing.entries.length > 0) return;

  const seeds: Array<{
    id: string;
    username: string;
    avatarPresetId: AvatarPresetId;
    flux: number;
    arcade: number;
    platform: PlatformId;
  }> = [
    { id: '00000000-0000-4000-8000-000000000001', username: 'doc_emmett', avatarPresetId: 'flux_capacitor', flux: 48200, arcade: 9800, platform: 'web' },
    { id: '00000000-0000-4000-8000-000000000002', username: 'goldie_hover', avatarPresetId: 'neon_hoverboard', flux: 36500, arcade: 7400, platform: 'web' },
    { id: '00000000-0000-4000-8000-000000000003', username: 'clint_1885', avatarPresetId: 'outlaw_1885', flux: 24900, arcade: 14200, platform: 'steam' },
    { id: '00000000-0000-4000-8000-000000000004', username: 'holomax_ace', avatarPresetId: 'holomax_shark', flux: 18400, arcade: 6150, platform: 'roblox' },
    { id: '00000000-0000-4000-8000-000000000005', username: 'v19_engineer', avatarPresetId: 'chrono_loco', flux: 12100, arcade: 4800, platform: 'web' },
  ];

  const nowIso = new Date().toISOString();
  for (const s of seeds) {
    await playerRepo.createWithIdentity({
      id: s.id,
      username: s.username,
      usernameNorm: s.username.toLowerCase(),
      avatarKind: 'preset',
      avatarPresetId: s.avatarPresetId,
      avatarUrl: null,
      needsProfileSetup: false,
      provider: s.platform === 'steam' ? 'steam' : s.platform === 'roblox' ? 'roblox' : 'google',
      providerSubject: `seed_${s.username}`,
      email: null,
      nowIso,
    });
    await scoreRepo.recordScoreRun({
      runId: crypto.randomUUID(),
      clientRunId: crypto.randomUUID(),
      playerId: s.id,
      gameMode: 'flux_chase',
      score: s.flux,
      durationMs: 120_000,
      platform: s.platform,
      metaJson: JSON.stringify({ eraId: '2026_horizon' }),
      nowIso,
    });
    await scoreRepo.recordScoreRun({
      runId: crypto.randomUUID(),
      clientRunId: crypto.randomUUID(),
      playerId: s.id,
      gameMode: 'wild_gunman',
      score: s.arcade,
      durationMs: 75_000,
      platform: s.platform,
      metaJson: JSON.stringify({ won: true }),
      nowIso,
    });
  }
}

await seedIfEmpty();

const app = createApp({
  allowedOrigins: ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173'],
  googleAuthConfigured: googleClientIds.length > 0,
  steamAuthConfigured: Boolean(process.env.STEAM_WEB_API_KEY && process.env.STEAM_APP_ID),
  allowDevLogin: true,
  authUseCase,
  checkUsernameUseCase: new CheckUsernameUseCase(playerRepo),
  updateProfileUseCase: new UpdatePlayerProfileUseCase(playerRepo),
  submitScoreUseCase,
  submitBatchScoresUseCase: new SubmitBatchScoresUseCase(authUseCase, submitScoreUseCase),
  getLeaderboardUseCase: new GetLeaderboardUseCase(scoreRepo),
  playerRepo,
  tokenSigner,
  batchVerifier,
  rateLimiter: new MemoryRateLimiter(),
});

const port = Number.parseInt(process.env.PORT ?? '8787', 10);
const server = createServer(async (req, res) => {
  const host = req.headers.host ?? `127.0.0.1:${port}`;
  const url = `http://${host}${req.url ?? '/'}`;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (Array.isArray(v)) {
      for (const item of v) headers.append(k, item);
    } else if (v !== undefined) {
      headers.set(k, v);
    }
  }
  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  let body: Uint8Array<ArrayBuffer> | undefined;
  if (hasBody) {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const merged = Buffer.concat(chunks);
    const buf = new ArrayBuffer(merged.byteLength);
    body = new Uint8Array(buf);
    body.set(merged);
  }
  const webReq = new Request(url, { method: req.method, headers, body });
  const webRes = await app.fetch(webReq);
  res.statusCode = webRes.status;
  webRes.headers.forEach((v, k) => res.setHeader(k, v));
  const outBuf = new Uint8Array(await webRes.arrayBuffer());
  res.end(outBuf);
});

server.listen(port, '127.0.0.1', () => {
  console.log(
    JSON.stringify({
      msg: 'flux-chase-api local dev server started',
      url: `http://127.0.0.1:${port}`,
      db: dbPath,
      googleAuthConfigured: googleClientIds.length > 0,
      devLoginEnabled: true,
    })
  );
});
