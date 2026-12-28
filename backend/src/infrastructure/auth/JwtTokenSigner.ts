import type { ITokenSigner } from '../../domain/ports.ts';
import { base64UrlDecode, base64UrlEncode, utf8Encode } from './cryptoUtils.ts';

interface SessionPayload {
  sub: string;
  iat: number;
  exp: number;
  typ: 'session';
}

const DEFAULT_TTL_SECONDS = 7 * 24 * 60 * 60;

export class JwtTokenSigner implements ITokenSigner {
  private readonly secret: string;
  private readonly ttlSeconds: number;
  private readonly nowSecFn: () => number;
  private keyPromise: Promise<CryptoKey> | null = null;

  constructor(
    secret: string,
    ttlSeconds = DEFAULT_TTL_SECONDS,
    nowSecFn: () => number = () => Math.floor(Date.now() / 1000)
  ) {
    this.secret = secret;
    this.ttlSeconds = ttlSeconds;
    this.nowSecFn = nowSecFn;
  }

  private getKey(): Promise<CryptoKey> {
    if (!this.keyPromise) {
      this.keyPromise = crypto.subtle.importKey(
        'raw',
        utf8Encode(this.secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign', 'verify']
      );
    }
    return this.keyPromise;
  }

  async signSession(playerId: string): Promise<{ token: string; expiresAt: string }> {
    const iat = this.nowSecFn();
    const exp = iat + this.ttlSeconds;
    const header = base64UrlEncode(utf8Encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
    const payloadObj: SessionPayload = { sub: playerId, iat, exp, typ: 'session' };
    const payload = base64UrlEncode(utf8Encode(JSON.stringify(payloadObj)));
    const signingInput = `${header}.${payload}`;
    const key = await this.getKey();
    const sigBuf = await crypto.subtle.sign('HMAC', key, utf8Encode(signingInput));
    const sig = base64UrlEncode(new Uint8Array(sigBuf));
    return {
      token: `${signingInput}.${sig}`,
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  }

  async verifySession(token: string): Promise<{ playerId: string } | null> {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    try {
      const key = await this.getKey();
      const valid = await crypto.subtle.verify(
        'HMAC',
        key,
        base64UrlDecode(parts[2]),
        utf8Encode(`${parts[0]}.${parts[1]}`)
      );
      if (!valid) return null;
      const payload = JSON.parse(
        new TextDecoder().decode(base64UrlDecode(parts[1]))
      ) as Partial<SessionPayload>;
      const now = this.nowSecFn();
      if (
        payload.typ !== 'session' ||
        typeof payload.sub !== 'string' ||
        !payload.sub ||
        typeof payload.exp !== 'number' ||
        payload.exp <= now
      ) {
        return null;
      }
      return { playerId: payload.sub };
    } catch {
      return null;
    }
  }
}
