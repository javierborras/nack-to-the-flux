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
import { eventBus, type RunFinishedPayload } from '../core/eventBus';
import { G } from '../core/state';
import { Store } from '../core/store';
import { signOutGoogleGis } from './googleGis';
import { HttpGameBackendAdapter } from './httpBackendAdapter';
import { LocalFallbackBackendAdapter } from './localFallbackAdapter';
import { BackendApiError, type HealthInfo, type IGameBackendPort } from './ports';

const SESSION_KEY = 'authSession';
const PENDING_RUNS_KEY = 'pendingScoreRuns';
const MAX_PENDING_RUNS = 10;
const LOCAL_ACCESS_TOKEN = 'local-session';

/** Queued run tagged with the player who earned it; the tag never leaves the client. */
type PendingRun = ScoreSubmissionRequestDto & { playerId?: string };

export type RunSyncStatus =
  | { state: 'idle' }
  | { state: 'submitting'; gameMode: GameModeId }
  | { state: 'synced'; result: ScoreSubmissionResponseDto }
  | { state: 'queued'; gameMode: GameModeId; score: number }
  | { state: 'guest_claim'; run: ScoreSubmissionRequestDto }
  | { state: 'error'; message: string };

export interface OnlineStateSnapshot {
  initialized: boolean;
  backendMode: 'remote' | 'local_fallback';
  health: HealthInfo;
  session: AuthSessionDto | null;
  activeLeaderboardMode: GameModeId;
  leaderboards: Partial<Record<GameModeId, LeaderboardResponseDto>>;
  leaderboardLoading: boolean;
  leaderboardError: boolean;
  runSync: RunSyncStatus;
}

const apiBaseUrl =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '/api/v1';

const remoteAdapter = new HttpGameBackendAdapter(apiBaseUrl);
const localAdapter = new LocalFallbackBackendAdapter();

let activeAdapter: IGameBackendPort = remoteAdapter;
let initialized = false;
let health: HealthInfo = { ok: false, google: false, steam: false, devLogin: false };
let session: AuthSessionDto | null = null;
let activeLeaderboardMode: GameModeId = 'flux_chase';
const leaderboards: Partial<Record<GameModeId, LeaderboardResponseDto>> = {};
let leaderboardLoading = false;
let leaderboardError = false;
let runSync: RunSyncStatus = { state: 'idle' };

function emitUpdated(): void {
  eventBus.emit('online:updated', undefined);
}

function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function saveSession(next: AuthSessionDto | null): void {
  session = next;
  Store.set(SESSION_KEY, next);
  if (next?.profile.bestScores.flux_chase && next.profile.bestScores.flux_chase > G.best) {
    G.best = next.profile.bestScores.flux_chase;
    Store.set('best', G.best);
  }
}

function readPendingRuns(): PendingRun[] {
  return Store.get<PendingRun[]>(PENDING_RUNS_KEY, []);
}

function savePendingRuns(runs: PendingRun[]): void {
  Store.set(PENDING_RUNS_KEY, runs.slice(-MAX_PENDING_RUNS));
}

function queuePendingRun(run: ScoreSubmissionRequestDto, playerId: string): void {
  const runs = readPendingRuns();
  if (!runs.some((r) => r.clientRunId === run.clientRunId)) {
    runs.push({ ...run, playerId });
    savePendingRuns(runs);
  }
}

/** Re-reads the queue so runs added while a request was in flight are preserved. */
function removePendingRun(clientRunId: string): void {
  const runs = readPendingRuns();
  const remaining = runs.filter((r) => r.clientRunId !== clientRunId);
  if (remaining.length !== runs.length) savePendingRuns(remaining);
}

/** Whether the same run may still be accepted later; other 4xx are final rejections. */
function isRetryable(err: unknown): boolean {
  if (!(err instanceof BackendApiError)) return true;
  return err.status === 0 || err.status === 401 || err.status === 429 || err.status >= 500;
}

/** Drops the session only if it is still the one the server rejected. */
function expireSession(accessToken: string): void {
  if (session?.accessToken === accessToken) saveSession(null);
}

/**
 * Selects the active adapter. A player with a remote session stays on the remote adapter
 * during an outage, so runs are queued for the API instead of being saved locally.
 */
async function detectBackend(hasRemoteSession: boolean): Promise<void> {
  try {
    const info = await remoteAdapter.getHealth();
    if (info.ok) {
      activeAdapter = remoteAdapter;
      health = info;
      return;
    }
  } catch {
    /* Remote API unreachable; handled below */
  }
  if (hasRemoteSession) {
    activeAdapter = remoteAdapter;
    health = { ok: false, google: false, steam: false, devLogin: false };
    return;
  }
  activeAdapter = localAdapter;
  health = await localAdapter.getHealth();
}

/** Probes the API again after an outage. No-op while the active adapter is healthy. */
async function reconnectIfNeeded(): Promise<void> {
  if (health.ok) return;
  await detectBackend(session !== null);
  emitUpdated();
}

async function flushPendingRuns(): Promise<void> {
  if (!session || activeAdapter.mode !== 'remote') return;
  const { accessToken, profile } = session;
  for (const { playerId, ...run } of readPendingRuns()) {
    if (playerId !== undefined && playerId !== profile.id) continue;
    try {
      await activeAdapter.submitScore(accessToken, run);
      removePendingRun(run.clientRunId);
    } catch (err) {
      if (!isRetryable(err)) {
        removePendingRun(run.clientRunId);
        continue;
      }
      const status = err instanceof BackendApiError ? err.status : 0;
      if (status === 401) {
        expireSession(accessToken);
        emitUpdated();
      }
      // A server error may be specific to one run; the rest would fail for every run.
      if (status < 500) return;
    }
  }
}

async function submitRunInternal(run: ScoreSubmissionRequestDto): Promise<void> {
  if (!session) {
    runSync = { state: 'guest_claim', run };
    emitUpdated();
    return;
  }

  const { accessToken, profile } = session;
  runSync = { state: 'submitting', gameMode: run.gameMode };
  emitUpdated();
  try {
    const result = await activeAdapter.submitScore(accessToken, run);
    removePendingRun(run.clientRunId);
    runSync = { state: 'synced', result };
    if (
      session?.profile.id === profile.id &&
      result.bestScore > (session.profile.bestScores[run.gameMode] ?? 0)
    ) {
      saveSession({
        ...session,
        profile: {
          ...session.profile,
          bestScores: { ...session.profile.bestScores, [run.gameMode]: result.bestScore },
        },
      });
    }
    emitUpdated();
    void refreshLeaderboard(run.gameMode);
  } catch (err) {
    if (isRetryable(err)) {
      queuePendingRun(run, profile.id);
      if (err instanceof BackendApiError && err.status === 401) {
        expireSession(accessToken);
        runSync = { state: 'guest_claim', run };
      } else {
        runSync = { state: 'queued', gameMode: run.gameMode, score: run.score };
      }
    } else {
      removePendingRun(run.clientRunId);
      runSync = {
        state: 'error',
        message: err instanceof Error ? err.message : 'Score sync failed.',
      };
    }
    emitUpdated();
  }
}

function onRunFinished(payload: RunFinishedPayload): void {
  if (!Number.isInteger(payload.score) || payload.score <= 0) return;
  const req: ScoreSubmissionRequestDto = {
    clientRunId: createUuid(),
    gameMode: payload.gameMode,
    score: payload.score,
    durationMs: Math.max(2500, Math.round(payload.durationMs)),
    platform: 'web',
    meta: payload.meta,
  };
  void submitRunInternal(req);
}

export function getOnlineState(): OnlineStateSnapshot {
  return {
    initialized,
    backendMode: activeAdapter.mode,
    health,
    session,
    activeLeaderboardMode,
    leaderboards,
    leaderboardLoading,
    leaderboardError,
    runSync,
  };
}

export function getOnlineTelemetrySnapshot() {
  return {
    authenticated: Boolean(session),
    username: session?.profile.username ?? null,
    avatarPresetId: session?.profile.avatarPresetId ?? null,
    backendMode: activeAdapter.mode,
  };
}

export function clearRunSync(): void {
  if (runSync.state !== 'idle') {
    runSync = { state: 'idle' };
    emitUpdated();
  }
}

export function setLeaderboardMode(mode: GameModeId): void {
  activeLeaderboardMode = mode;
  emitUpdated();
  void refreshLeaderboard(mode);
}

export async function refreshLeaderboard(
  mode: GameModeId = activeLeaderboardMode
): Promise<void> {
  leaderboardLoading = true;
  leaderboardError = false;
  emitUpdated();
  try {
    const board = await activeAdapter.getLeaderboard(mode, 15, session?.accessToken ?? null);
    leaderboards[mode] = board;
  } catch {
    leaderboardError = true;
  } finally {
    leaderboardLoading = false;
    emitUpdated();
  }
}

async function finalizeSignIn(nextSession: AuthSessionDto): Promise<AuthSessionDto> {
  const pendingGuest = runSync.state === 'guest_claim' ? runSync.run : null;
  saveSession(nextSession);
  emitUpdated();
  if (pendingGuest) {
    const owner = readPendingRuns().find(
      (r) => r.clientRunId === pendingGuest.clientRunId
    )?.playerId;
    if (owner === undefined || owner === nextSession.profile.id) {
      await submitRunInternal(pendingGuest);
    } else {
      // Earned by another player whose session expired; it stays queued for them.
      clearRunSync();
    }
  }
  await flushPendingRuns();
  await refreshLeaderboard(activeLeaderboardMode);
  return nextSession;
}

export async function signInWithGoogleToken(idToken: string): Promise<AuthSessionDto> {
  const next = await activeAdapter.signInWithGoogle(idToken);
  return finalizeSignIn(next);
}

export async function signInQuickPilot(): Promise<AuthSessionDto> {
  const next = await activeAdapter.signInDev('pilot_88');
  return finalizeSignIn(next);
}

export function signOutPilot(): void {
  saveSession(null);
  signOutGoogleGis();
  runSync = { state: 'idle' };
  emitUpdated();
  void reconnectIfNeeded().then(() => refreshLeaderboard(activeLeaderboardMode));
}

export async function checkUsernameAvailability(
  rawUsername: string
): Promise<UsernameCheckResponseDto> {
  return activeAdapter.checkUsername(rawUsername, session?.accessToken ?? null);
}

export async function updatePilotProfile(
  input: UpdateProfileRequestDto
): Promise<PlayerProfileDto> {
  if (!session) {
    throw new BackendApiError('UNAUTHORIZED', 401, 'Not signed in.');
  }
  const updated = await activeAdapter.updateMe(session.accessToken, input);
  saveSession({ ...session, profile: updated });
  emitUpdated();
  void refreshLeaderboard(activeLeaderboardMode);
  return updated;
}

export async function initOnlineController(): Promise<void> {
  if (initialized) return;
  initialized = true;

  eventBus.on('run:finished', onRunFinished);
  eventBus.on('mode:changed', ({ next }) => {
    if (next === 'TITLE') {
      void reconnectIfNeeded().then(() => {
        void flushPendingRuns();
        void refreshLeaderboard(activeLeaderboardMode);
      });
    }
  });

  const saved = Store.get<AuthSessionDto | null>(SESSION_KEY, null);
  await detectBackend(saved !== null && saved.accessToken !== LOCAL_ACCESS_TOKEN);

  if (saved) {
    if (activeAdapter.mode === 'remote' && saved.accessToken === LOCAL_ACCESS_TOKEN) {
      saveSession(null);
    } else if (!health.ok) {
      // API outage: keep the session unverified; the next authenticated call validates it.
      session = saved;
    } else {
      try {
        const fresh = await activeAdapter.getMe(saved.accessToken);
        saveSession({ ...saved, profile: fresh });
      } catch (err) {
        if (err instanceof BackendApiError && err.status === 401) {
          saveSession(null);
        } else {
          session = saved;
        }
      }
    }
  }

  emitUpdated();
  await flushPendingRuns();
  await refreshLeaderboard(activeLeaderboardMode);
}
