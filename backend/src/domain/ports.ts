import type {
  AvatarKind,
  AvatarPresetId,
  GameModeId,
  IdentityProviderId,
  LeaderboardEntryDto,
  PlatformId,
  PlayerProfileDto,
  ScoreSubmissionResponseDto,
} from '../../../shared/src/index.ts';

export interface VerifiedExternalIdentity {
  provider: IdentityProviderId;
  providerSubject: string;
  email: string | null;
  displayName: string | null;
  avatarUrl: string | null;
}

/**
 * Strategy port for platform identity providers (OCP).
 * Add Steam, Roblox, or Epic verifiers without modifying use cases.
 */
export interface IIdentityVerifier {
  readonly provider: IdentityProviderId;
  verify(credential: string): Promise<VerifiedExternalIdentity>;
}

/** Server-to-server request signature verifier (e.g. Roblox ServerScriptService HMAC). */
export interface IServerBatchVerifier {
  verifyBatchSignature(
    rawBody: string,
    timestampHeader: string | undefined,
    signatureHeader: string | undefined
  ): Promise<boolean>;
}

/** Provider-agnostic session token issuer and verifier (DIP). */
export interface ITokenSigner {
  signSession(playerId: string): Promise<{ token: string; expiresAt: string }>;
  verifySession(token: string): Promise<{ playerId: string } | null>;
}

export interface CreatePlayerInput {
  id: string;
  username: string;
  usernameNorm: string;
  avatarKind: AvatarKind;
  avatarPresetId: AvatarPresetId;
  avatarUrl: string | null;
  needsProfileSetup: boolean;
  provider: IdentityProviderId;
  providerSubject: string;
  email: string | null;
  nowIso: string;
}

export interface UpdatePlayerInput {
  playerId: string;
  username?: string;
  usernameNorm?: string;
  avatarKind?: AvatarKind;
  avatarPresetId?: AvatarPresetId;
  needsProfileSetup?: boolean;
  nowIso: string;
}

export interface IPlayerRepository {
  findByIdentity(
    provider: IdentityProviderId,
    providerSubject: string
  ): Promise<PlayerProfileDto | null>;
  findById(playerId: string): Promise<PlayerProfileDto | null>;
  isUsernameTaken(usernameNorm: string, excludePlayerId?: string): Promise<boolean>;
  createWithIdentity(input: CreatePlayerInput): Promise<PlayerProfileDto>;
  updateAvatarUrl(playerId: string, avatarUrl: string, nowIso: string): Promise<void>;
  updateProfile(input: UpdatePlayerInput): Promise<PlayerProfileDto>;
}

export interface RecordScoreInput {
  runId: string;
  clientRunId: string;
  playerId: string;
  gameMode: GameModeId;
  score: number;
  durationMs: number;
  platform: PlatformId;
  metaJson: string;
  nowIso: string;
}

export interface IScoreRepository {
  recordScoreRun(input: RecordScoreInput): Promise<ScoreSubmissionResponseDto>;
  getLeaderboard(
    gameMode: GameModeId,
    limit: number,
    viewerPlayerId: string | null
  ): Promise<{ entries: LeaderboardEntryDto[]; viewerEntry: LeaderboardEntryDto | null }>;
}

export interface IRateLimiter {
  allow(key: string, maxRequests: number, windowMs: number): boolean;
}
