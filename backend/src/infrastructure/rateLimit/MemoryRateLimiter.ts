import type { IRateLimiter } from '../../domain/ports.ts';

interface Bucket {
  count: number;
  resetAtMs: number;
}

/** Fixed-window in-memory rate limiter for per-isolate protection. */
export class MemoryRateLimiter implements IRateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly maxKeys = 4096;

  allow(key: string, maxRequests: number, windowMs: number): boolean {
    const now = Date.now();
    const existing = this.buckets.get(key);
    if (!existing || now >= existing.resetAtMs) {
      if (this.buckets.size >= this.maxKeys) {
        this.buckets.clear();
      }
      this.buckets.set(key, { count: 1, resetAtMs: now + windowMs });
      return true;
    }
    if (existing.count >= maxRequests) {
      return false;
    }
    existing.count++;
    return true;
  }
}
