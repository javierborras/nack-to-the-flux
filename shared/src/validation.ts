export const USERNAME_REGEX = /^[A-Za-z0-9][A-Za-z0-9_]{2,19}$/;

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  'admin',
  'administrator',
  'system',
  'root',
  'support',
  'moderator',
  'null',
  'undefined',
  'guest',
  'invitado',
  'api',
  'auth',
  'me',
  'leaderboard',
  'roblox',
  'steam',
  'google',
]);

export type UsernameValidationResult =
  | { valid: true; trimmed: string; normalized: string }
  | { valid: false; reason: 'INVALID_FORMAT' | 'RESERVED' };

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsernameFormat(raw: string): UsernameValidationResult {
  const trimmed = raw.trim();
  if (!USERNAME_REGEX.test(trimmed)) {
    return { valid: false, reason: 'INVALID_FORMAT' };
  }
  const normalized = trimmed.toLowerCase();
  if (RESERVED_USERNAMES.has(normalized)) {
    return { valid: false, reason: 'RESERVED' };
  }
  return { valid: true, trimmed, normalized };
}

/**
 * Extracts a safe ASCII [A-Za-z0-9_] username prefix (3..14 chars)
 * from an OAuth display name, email local-part, or platform nickname.
 */
export function sanitizeUsernameSeed(seed: string | null | undefined): string {
  if (!seed) return 'pilot';
  const base = seed.includes('@') ? seed.split('@')[0] : seed;
  const cleaned = base
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_')
    .slice(0, 14);

  if (cleaned.length < 3 || !/^[A-Za-z0-9]/.test(cleaned)) {
    return 'pilot';
  }
  if (RESERVED_USERNAMES.has(cleaned.toLowerCase())) {
    return 'pilot';
  }
  return cleaned;
}

/**
 * Strictly permits Google-hosted HTTPS profile photo URLs to prevent SSRF/tracking/XSS.
 */
export function sanitizeGoogleAvatarUrl(url: string | null | undefined): string | null {
  if (!url || typeof url !== 'string' || url.length > 512) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (host === 'lh3.googleusercontent.com' || host.endsWith('.googleusercontent.com')) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function isValidUuid(value: string): boolean {
  return typeof value === 'string' && UUID_REGEX.test(value);
}
