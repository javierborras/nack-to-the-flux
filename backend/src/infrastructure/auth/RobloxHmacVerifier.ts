import type { IServerBatchVerifier } from '../../domain/ports.ts';
import { hexToBytes, utf8Encode } from './cryptoUtils.ts';

const MAX_SKEW_SECONDS = 300;

/**
 * Constant-time HMAC-SHA256 verifier for server-to-server batches
 * (e.g. Roblox ServerScriptService calling POST /api/v1/scores/batch).
 */
export class RobloxHmacVerifier implements IServerBatchVerifier {
  private readonly secret: string;
  private readonly nowSecFn: () => number;
  private keyPromise: Promise<CryptoKey> | null = null;

  constructor(secret: string, nowSecFn: () => number = () => Math.floor(Date.now() / 1000)) {
    this.secret = secret.trim();
    this.nowSecFn = nowSecFn;
  }

  private getKey(): Promise<CryptoKey> {
    if (!this.keyPromise) {
      this.keyPromise = crypto.subtle.importKey(
        'raw',
        utf8Encode(this.secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['verify']
      );
    }
    return this.keyPromise;
  }

  async verifyBatchSignature(
    rawBody: string,
    timestampHeader: string | undefined,
    signatureHeader: string | undefined
  ): Promise<boolean> {
    if (!this.secret || !timestampHeader || !signatureHeader) return false;
    const ts = Number.parseInt(timestampHeader, 10);
    if (!Number.isFinite(ts) || String(ts) !== timestampHeader.trim()) return false;
    const now = this.nowSecFn();
    if (Math.abs(now - ts) > MAX_SKEW_SECONDS) return false;

    const sigBytes = hexToBytes(signatureHeader);
    if (!sigBytes || sigBytes.byteLength !== 32) return false;

    const key = await this.getKey();
    return crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      utf8Encode(`${ts}.${rawBody}`)
    );
  }
}
