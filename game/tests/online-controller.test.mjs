// Runs the real onlineController (loaded through Vite) against a scripted fake API.
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const PREFIX = 'fluxchase.v3.';
const store = new Map();
let vite;
let api;
let accepted;
let meCalls;

globalThis.localStorage = {
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};
globalThis.window = Object.assign(globalThis, { innerWidth: 800, innerHeight: 600 });

const makeSession = (id) => ({
  accessToken: `jwt-${id}`,
  expiresAt: '2099-01-01T00:00:00Z',
  isNewPlayer: false,
  profile: {
    id,
    username: id,
    avatarKind: 'preset',
    avatarPresetId: 'interceptor_88',
    avatarUrl: null,
    needsProfileSetup: false,
    providers: ['google'],
    bestScores: {},
    createdAt: '',
    updatedAt: '',
  },
});

const makeRun = (score) => ({
  clientRunId: `11111111-1111-4111-8111-${String(score).padStart(12, '0')}`,
  gameMode: 'flux_chase',
  score,
  durationMs: 60_000,
  platform: 'web',
  meta: {},
});

function reply(status, body) {
  if (status === 'network') throw new TypeError('fetch failed');
  const payload = status === 200 ? body : { error: { code: `E${status}`, message: 'simulated' } };
  return new Response(JSON.stringify(payload), { status });
}

globalThis.fetch = async (url, init) => {
  const path = String(url).replace('/api/v1', '');
  const token = new Headers(init.headers).get('authorization')?.replace('Bearer ', '');
  if (path === '/health') return reply(api.health, { ok: true, providers: { google: true } });
  if (path === '/me') {
    meCalls++;
    return reply(api.me, { profile: makeSession(token.replace('jwt-', '')).profile });
  }
  if (path === '/auth/google') return reply(200, makeSession(JSON.parse(init.body).idToken));
  if (path === '/scores') {
    const run = JSON.parse(init.body);
    const status = api.scores;
    if (api.scoreDelay) await new Promise((resolve) => setTimeout(resolve, api.scoreDelay));
    if (status === 200) accepted.push({ token, ...run });
    return reply(status, {
      runId: 'r',
      gameMode: run.gameMode,
      score: run.score,
      bestScore: run.score,
      isNewBest: true,
      deduplicated: false,
      rank: 1,
    });
  }
  if (path.startsWith('/leaderboards')) {
    return reply(200, { gameMode: 'flux_chase', entries: [], viewerEntry: null });
  }
  throw new Error(`Unexpected request: ${path}`);
};

const read = (key) => JSON.parse(store.get(PREFIX + key) ?? 'null');
const write = (key, value) => store.set(PREFIX + key, JSON.stringify(value));
const pending = () => read('pendingScoreRuns') ?? [];
const settle = () => new Promise((resolve) => setTimeout(resolve, 40));

/** Simulates a page load: fresh modules, same localStorage. */
async function boot() {
  vite.moduleGraph.invalidateAll();
  const controller = await vite.ssrLoadModule('/src/online/onlineController.ts');
  const { eventBus } = await vite.ssrLoadModule('/src/core/eventBus.ts');
  await controller.initOnlineController();
  await settle();
  return {
    controller,
    async returnToTitle() {
      eventBus.emit('mode:changed', { prev: 'OVER', next: 'TITLE' });
      await settle();
    },
    async finishRun(score) {
      eventBus.emit('run:finished', {
        gameMode: 'flux_chase',
        score,
        durationMs: 60_000,
        meta: {},
      });
      await settle();
    },
  };
}

before(async () => {
  vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    // Keep a developer's .env.local from changing the API base URL under test.
    envDir: fileURLToPath(new URL('.', import.meta.url)),
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    appType: 'custom',
    logLevel: 'error',
  });
});

after(() => vite.close());

beforeEach(() => {
  store.clear();
  accepted = [];
  meCalls = 0;
  api = { health: 200, me: 200, scores: 200, scoreDelay: 0 };
  write('authSession', makeSession('alice'));
});

for (const health of [503, 'network']) {
  test(`session survives a boot with /health=${health} and recovers in the same visit`, async () => {
    api.health = health;
    api.scores = health;
    const page = await boot();
    assert.equal(page.controller.getOnlineState().session?.profile.id, 'alice');
    assert.equal(read('authSession')?.accessToken, 'jwt-alice');

    await page.finishRun(100);
    assert.equal(page.controller.getOnlineState().runSync.state, 'queued');

    api.health = 200;
    api.scores = 200;
    await page.returnToTitle();
    assert.deepEqual(accepted.map((run) => run.score), [100]);
    assert.equal(page.controller.getOnlineState().health.google, true);
  });
}

test('an expired session is still cleared at boot', async () => {
  api.me = 401;
  await boot();
  assert.equal(meCalls, 1);
  assert.equal(read('authSession'), null);
});

test('signing out while the API is down falls back to local mode', async () => {
  api.health = 'network';
  const { controller } = await boot();
  controller.signOutPilot();
  await settle();
  assert.equal(controller.getOnlineState().backendMode, 'local_fallback');
  assert.equal(read('authSession'), null);
});

for (const status of ['network', 429, 500, 503]) {
  test(`queued run survives a flush answered with ${status}`, async () => {
    const page = await boot();
    write('pendingScoreRuns', [makeRun(100)]);
    api.scores = status;
    await page.returnToTitle();
    assert.equal(pending().length, 1);

    api.scores = 200;
    await page.returnToTitle();
    assert.deepEqual(accepted.map((run) => run.score), [100]);
    assert.equal(pending().length, 0);
  });

  test(`finished run answered with ${status} is queued and sent later`, async () => {
    const page = await boot();
    api.scores = status;
    await page.finishRun(100);
    assert.equal(page.controller.getOnlineState().runSync.state, 'queued');
    assert.equal(pending().length, 1);

    api.scores = 200;
    await page.returnToTitle();
    assert.deepEqual(accepted.map((run) => run.score), [100]);
  });
}

test('queued run survives a 401 and is sent after signing in again', async () => {
  const page = await boot();
  write('pendingScoreRuns', [makeRun(100)]);
  api.scores = 401;
  await page.returnToTitle();
  assert.equal(pending().length, 1);
  assert.equal(read('authSession'), null);

  api.scores = 200;
  await page.controller.signInWithGoogleToken('alice');
  assert.deepEqual(accepted.map((run) => run.score), [100]);
});

test('finished run answered with 401 survives a reload before signing in again', async () => {
  const page = await boot();
  api.scores = 401;
  await page.finishRun(100);
  assert.equal(page.controller.getOnlineState().runSync.state, 'guest_claim');

  api.scores = 200;
  const reloaded = await boot();
  await reloaded.controller.signInWithGoogleToken('alice');
  assert.deepEqual(accepted.map((run) => run.score), [100]);
});

test('runs rejected by the score policy are discarded', async () => {
  const page = await boot();
  write('pendingScoreRuns', [makeRun(100)]);
  api.scores = 422;
  await page.returnToTitle();
  await page.finishRun(200);
  assert.equal(pending().length, 0);
  assert.equal(page.controller.getOnlineState().runSync.state, 'error');
});

test('local sign-in does not consume runs waiting for the API', async () => {
  store.delete(`${PREFIX}authSession`);
  write('pendingScoreRuns', [makeRun(100)]);
  api.health = 'network';
  const { controller } = await boot();
  await controller.signInQuickPilot();
  assert.equal(pending().length, 1);
});

test('a queued run is never credited to a different player', async () => {
  const page = await boot();
  api.scores = 'network';
  await page.finishRun(100);
  page.controller.signOutPilot();

  api.scores = 200;
  await page.controller.signInWithGoogleToken('bob');
  assert.equal(accepted.length, 0);
  page.controller.signOutPilot();

  await page.controller.signInWithGoogleToken('alice');
  assert.deepEqual(accepted.map((run) => run.token), ['jwt-alice']);
  assert.equal('playerId' in accepted[0], false);
});

test('a run queued while a flush is in progress is not overwritten', async () => {
  const page = await boot();
  write('pendingScoreRuns', [makeRun(100)]);
  api.scoreDelay = 80;
  await page.returnToTitle();
  api.scores = 'network';
  api.scoreDelay = 0;
  await page.finishRun(200);
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.deepEqual(pending().map((run) => run.score), [200]);
});
