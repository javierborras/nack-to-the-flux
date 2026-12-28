import { DomainError } from '../../domain/errors.ts';
import type { IIdentityVerifier, VerifiedExternalIdentity } from '../../domain/ports.ts';

interface SteamAuthResponse {
  response?: {
    params?: {
      result?: string;
      steamid?: string;
    };
    error?: {
      errorcode?: number;
      errordesc?: string;
    };
  };
}

export interface SteamTicketVerifierOptions {
  webApiKey: string;
  appId: string;
  fetchFn?: typeof fetch;
  endpointBase?: string;
}

const DEFAULT_STEAM_AUTH_URL =
  'https://api.steampowered.com/ISteamUserAuth/AuthenticateUserTicket/v1/';

/**
 * Steamworks session ticket verifier for future desktop/Steam ports.
 * Calls ISteamUserAuth/AuthenticateUserTicket/v1/ without pulling native SDK deps.
 */
export class SteamTicketVerifier implements IIdentityVerifier {
  readonly provider = 'steam' as const;
  private readonly webApiKey: string;
  private readonly appId: string;
  private readonly fetchFn: typeof fetch;
  private readonly endpointBase: string;

  constructor(options: SteamTicketVerifierOptions) {
    this.webApiKey = options.webApiKey.trim();
    this.appId = options.appId.trim();
    this.fetchFn = options.fetchFn ?? ((input, init) => globalThis.fetch(input, init));
    this.endpointBase = options.endpointBase ?? DEFAULT_STEAM_AUTH_URL;
  }

  async verify(ticketHex: string): Promise<VerifiedExternalIdentity> {
    if (!this.webApiKey || !this.appId) {
      throw new DomainError(
        'PROVIDER_NOT_CONFIGURED',
        503,
        'Steam authentication is not configured on this server.'
      );
    }
    const cleanTicket = ticketHex.trim();
    if (!/^[0-9a-fA-F]{16,4096}$/.test(cleanTicket)) {
      throw new DomainError('INVALID_STEAM_TICKET', 401, 'Malformed Steam auth ticket.');
    }

    const url = new URL(this.endpointBase);
    url.searchParams.set('key', this.webApiKey);
    url.searchParams.set('appid', this.appId);
    url.searchParams.set('ticket', cleanTicket);

    let response: Response;
    try {
      const fetchFn = this.fetchFn;
      response = await fetchFn(url.toString(), {
        headers: { Accept: 'application/json' },
      });
    } catch {
      throw new DomainError(
        'STEAM_API_UNAVAILABLE',
        503,
        'Could not reach Steam authentication service.'
      );
    }

    if (!response.ok) {
      throw new DomainError('STEAM_API_UNAVAILABLE', 503, 'Steam authentication API failed.');
    }

    const data = (await response.json()) as SteamAuthResponse;
    const params = data.response?.params;
    if (!params || params.result !== 'OK' || !params.steamid) {
      throw new DomainError('INVALID_STEAM_TICKET', 401, 'Steam ticket rejected.');
    }

    return {
      provider: 'steam',
      providerSubject: params.steamid,
      email: null,
      displayName: `steam_${params.steamid.slice(-6)}`,
      avatarUrl: null,
    };
  }
}
