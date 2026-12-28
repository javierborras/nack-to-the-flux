import {
  DEFAULT_AVATAR_PRESET_ID,
  sanitizeGoogleAvatarUrl,
  sanitizeUsernameSeed,
  type AuthSessionDto,
  type IdentityProviderId,
} from '../../../shared/src/index.ts';
import { DomainError, isUniqueConstraintError } from '../domain/errors.ts';
import type {
  IIdentityVerifier,
  IPlayerRepository,
  ITokenSigner,
  VerifiedExternalIdentity,
} from '../domain/ports.ts';

function randomSuffix(digits = 4): string {
  const bytes = new Uint8Array(digits);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < digits; i++) {
    out += String(bytes[i] % 10);
  }
  return out;
}

function buildCandidateUsername(seed: string, attempt: number): string {
  if (attempt === 0) return seed;
  const suffix = randomSuffix(attempt < 4 ? 4 : 5);
  return `${seed.slice(0, 20 - suffix.length - 1)}_${suffix}`;
}

export class AuthenticatePlayerUseCase {
  private readonly verifiers: Map<IdentityProviderId, IIdentityVerifier>;
  private readonly players: IPlayerRepository;
  private readonly tokens: ITokenSigner;

  constructor(
    verifiers: IIdentityVerifier[],
    players: IPlayerRepository,
    tokens: ITokenSigner
  ) {
    this.verifiers = new Map(verifiers.map((v) => [v.provider, v]));
    this.players = players;
    this.tokens = tokens;
  }

  async execute(provider: IdentityProviderId, credential: string): Promise<AuthSessionDto> {
    const verifier = this.verifiers.get(provider);
    if (!verifier) {
      throw new DomainError(
        'PROVIDER_NOT_CONFIGURED',
        503,
        `Identity provider "${provider}" is not configured on this server.`
      );
    }

    const identity = await verifier.verify(credential);
    return this.upsertAndSign(identity);
  }

  async upsertAndSign(identity: VerifiedExternalIdentity): Promise<AuthSessionDto> {
    const nowIso = new Date().toISOString();
    const safeAvatarUrl =
      identity.provider === 'google' ? sanitizeGoogleAvatarUrl(identity.avatarUrl) : null;

    const existing = await this.players.findByIdentity(
      identity.provider,
      identity.providerSubject
    );

    if (existing) {
      if (safeAvatarUrl && safeAvatarUrl !== existing.avatarUrl) {
        await this.players.updateAvatarUrl(existing.id, safeAvatarUrl, nowIso);
        existing.avatarUrl = safeAvatarUrl;
        existing.updatedAt = nowIso;
      }
      const signed = await this.tokens.signSession(existing.id);
      return {
        accessToken: signed.token,
        expiresAt: signed.expiresAt,
        isNewPlayer: false,
        profile: existing,
      };
    }

    const seed = sanitizeUsernameSeed(identity.displayName ?? identity.email);
    let created = null;
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = buildCandidateUsername(seed, attempt);
      const norm = candidate.toLowerCase();
      if (await this.players.isUsernameTaken(norm)) continue;
      try {
        created = await this.players.createWithIdentity({
          id: crypto.randomUUID(),
          username: candidate,
          usernameNorm: norm,
          avatarKind: safeAvatarUrl ? 'oauth' : 'preset',
          avatarPresetId: DEFAULT_AVATAR_PRESET_ID,
          avatarUrl: safeAvatarUrl,
          needsProfileSetup: true,
          provider: identity.provider,
          providerSubject: identity.providerSubject,
          email: identity.email,
          nowIso,
        });
        break;
      } catch (err) {
        if (!isUniqueConstraintError(err)) throw err;
        // Handle concurrent sign-in for the same external identity
        const raceWinner = await this.players.findByIdentity(
          identity.provider,
          identity.providerSubject
        );
        if (raceWinner) {
          const signed = await this.tokens.signSession(raceWinner.id);
          return {
            accessToken: signed.token,
            expiresAt: signed.expiresAt,
            isNewPlayer: false,
            profile: raceWinner,
          };
        }
      }
    }

    if (!created) {
      throw new DomainError(
        'USERNAME_GENERATION_FAILED',
        503,
        'Could not allocate a unique username. Please retry.'
      );
    }

    const signed = await this.tokens.signSession(created.id);
    return {
      accessToken: signed.token,
      expiresAt: signed.expiresAt,
      isNewPlayer: true,
      profile: created,
    };
  }
}
