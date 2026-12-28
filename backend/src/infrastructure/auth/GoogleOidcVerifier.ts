import { DomainError } from '../../domain/errors.ts';
import type { IIdentityVerifier, VerifiedExternalIdentity } from '../../domain/ports.ts';
import { base64UrlDecode, utf8Encode } from './cryptoUtils.ts';

interface GoogleJwk extends JsonWebKey {
  kid?: string;
  alg?: string;
  use?: string;
}

interface GoogleJwksResponse {
  keys?: GoogleJwk[];
}

interface GoogleIdTokenPayload {
  iss?: string;
  aud?: string | string[];
  sub?: string;
  exp?: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const VALID_ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);
const CLOCK_SKEW_SECONDS = 30;
const JWKS_CACHE_TTL_MS = 60 * 60 * 1000;

export interface GoogleOidcVerifierOptions {
  allowedClientIds: string[];
  fetchFn?: typeof fetch;
  jwksUrl?: string;
  nowMsFn?: () => number;
}

/**
 * Stateless Google OIDC ID token verifier powered by WebCrypto RS256.
 * Works identically in Cloudflare Workers, Node 22+, and Deno with zero SDK bloat.
 */
export class GoogleOidcVerifier implements IIdentityVerifier {
  readonly provider = 'google' as const;
  private readonly allowedClientIds: Set<string>;
  private readonly fetchFn: typeof fetch;
  private readonly jwksUrl: string;
  private readonly nowMsFn: () => number;
  private cachedKeys = new Map<string, GoogleJwk>();
  private cacheExpiresAtMs = 0;

  constructor(options: GoogleOidcVerifierOptions) {
    this.allowedClientIds = new Set(
      options.allowedClientIds.map((id) => id.trim()).filter(Boolean)
    );
    this.fetchFn = options.fetchFn ?? ((input, init) => globalThis.fetch(input, init));
    this.jwksUrl = options.jwksUrl ?? GOOGLE_JWKS_URL;
    this.nowMsFn = options.nowMsFn ?? (() => Date.now());
  }

  private async getJwk(kid: string): Promise<GoogleJwk | null> {
    const now = this.nowMsFn();
    if (now < this.cacheExpiresAtMs) {
      const hit = this.cachedKeys.get(kid);
      if (hit) return hit;
    }

    let response: Response;
    try {
      const fetchFn = this.fetchFn;
      response = await fetchFn(this.jwksUrl, {
        headers: { Accept: 'application/json' },
      });
    } catch (err) {
      console.error(
        JSON.stringify({
          level: 'error',
          code: 'GOOGLE_JWKS_UNAVAILABLE',
          msg: err instanceof Error ? err.message : String(err),
        })
      );
      throw new DomainError(
        'GOOGLE_JWKS_UNAVAILABLE',
        503,
        'Could not reach Google identity certificates. Please retry.'
      );
    }

    if (!response.ok) {
      throw new DomainError(
        'GOOGLE_JWKS_UNAVAILABLE',
        503,
        'Google identity certificate endpoint returned an error.'
      );
    }

    const body = (await response.json()) as GoogleJwksResponse;
    const nextMap = new Map<string, GoogleJwk>();
    if (Array.isArray(body.keys)) {
      for (const key of body.keys) {
        if (key.kid && key.kty === 'RSA') {
          nextMap.set(key.kid, key);
        }
      }
    }
    this.cachedKeys = nextMap;
    this.cacheExpiresAtMs = now + JWKS_CACHE_TTL_MS;
    return this.cachedKeys.get(kid) ?? null;
  }

  async verify(idToken: string): Promise<VerifiedExternalIdentity> {
    if (this.allowedClientIds.size === 0) {
      throw new DomainError(
        'PROVIDER_NOT_CONFIGURED',
        503,
        'Google OAuth is not configured on this server yet.'
      );
    }
    if (!idToken || idToken.length > 16384) {
      throw new DomainError('INVALID_GOOGLE_TOKEN', 401, 'Invalid Google credential.');
    }

    const parts = idToken.split('.');
    if (parts.length !== 3) {
      throw new DomainError('INVALID_GOOGLE_TOKEN', 401, 'Malformed Google ID token.');
    }

    let header: { alg?: string; kid?: string };
    let payload: GoogleIdTokenPayload;
    try {
      header = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0]))) as {
        alg?: string;
        kid?: string;
      };
      payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1]))) as GoogleIdTokenPayload;
    } catch {
      throw new DomainError('INVALID_GOOGLE_TOKEN', 401, 'Malformed Google ID token encoding.');
    }

    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
      throw new DomainError('INVALID_GOOGLE_TOKEN', 401, 'Unsupported Google ID token algorithm.');
    }

    const jwk = await this.getJwk(header.kid);
    if (!jwk) {
      throw new DomainError('INVALID_GOOGLE_TOKEN', 401, 'Unknown Google signing key.');
    }

    let cryptoKey: CryptoKey;
    let validSignature = false;
    try {
      cryptoKey = await crypto.subtle.importKey(
        'jwk',
        jwk,
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify']
      );
      validSignature = await crypto.subtle.verify(
        'RSASSA-PKCS1-v1_5',
        cryptoKey,
        base64UrlDecode(parts[2]),
        utf8Encode(`${parts[0]}.${parts[1]}`)
      );
    } catch {
      throw new DomainError('INVALID_GOOGLE_TOKEN', 401, 'Invalid Google ID token signature.');
    }

    if (!validSignature) {
      throw new DomainError('INVALID_GOOGLE_TOKEN', 401, 'Invalid Google ID token signature.');
    }

    const nowSec = Math.floor(this.nowMsFn() / 1000);
    if (!payload.iss || !VALID_ISSUERS.has(payload.iss)) {
      throw new DomainError('INVALID_GOOGLE_TOKEN', 401, 'Invalid Google token issuer.');
    }
    if (typeof payload.exp !== 'number' || payload.exp < nowSec - CLOCK_SKEW_SECONDS) {
      throw new DomainError('INVALID_GOOGLE_TOKEN', 401, 'Google ID token expired.');
    }
    const audList = Array.isArray(payload.aud) ? payload.aud : payload.aud ? [payload.aud] : [];
    const audMatch = audList.some((aud) => this.allowedClientIds.has(aud));
    if (!audMatch) {
      throw new DomainError('INVALID_GOOGLE_TOKEN', 401, 'Google token audience mismatch.');
    }
    if (payload.email_verified !== true || !payload.sub || payload.sub.trim().length === 0) {
      throw new DomainError(
        'INVALID_GOOGLE_TOKEN',
        401,
        'Google account email must be verified.'
      );
    }

    return {
      provider: 'google',
      providerSubject: payload.sub.trim(),
      email: typeof payload.email === 'string' ? payload.email : null,
      displayName: typeof payload.name === 'string' ? payload.name : null,
      avatarUrl: typeof payload.picture === 'string' ? payload.picture : null,
    };
  }
}
