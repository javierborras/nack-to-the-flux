/**
 * Lazy loader for Google Identity Services (GIS) Web SDK.
 * Keeps initial game boot fast and avoids external script errors in offline mode.
 */

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdApi {
  initialize(config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }): void;
  renderButton(
    parent: HTMLElement,
    options: {
      type?: 'standard' | 'icon';
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      locale?: string;
      width?: number;
    }
  ): void;
  prompt(): void;
  disableAutoSelect(): void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleIdApi;
      };
    };
  }
}

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
let gisLoadPromise: Promise<boolean> | null = null;
let initializedClientId: string | null = null;
let credentialHandler: ((idToken: string) => void) | null = null;

export function getGoogleClientId(): string {
  const raw = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  return typeof raw === 'string' ? raw.trim() : '';
}

export function isGoogleGisConfigured(): boolean {
  return getGoogleClientId().length > 0;
}

export function loadGoogleGisScript(): Promise<boolean> {
  if (window.google?.accounts?.id) return Promise.resolve(true);
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SCRIPT_URL}"]`
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.google?.accounts?.id)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(Boolean(window.google?.accounts?.id));
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

export async function mountGoogleGisButton(
  container: HTMLElement,
  onCredential: (idToken: string) => void
): Promise<boolean> {
  const clientId = getGoogleClientId();
  if (!clientId) return false;
  credentialHandler = onCredential;

  const loaded = await loadGoogleGisScript();
  const idApi = window.google?.accounts?.id;
  if (!loaded || !idApi) return false;

  if (initializedClientId !== clientId) {
    initializedClientId = clientId;
    idApi.initialize({
      client_id: clientId,
      callback: (res) => {
        if (res.credential && credentialHandler) {
          credentialHandler(res.credential);
        }
      },
      auto_select: false,
      cancel_on_tap_outside: true,
    });
  }

  container.innerHTML = '';
  idApi.renderButton(container, {
    type: 'standard',
    theme: 'filled_black',
    size: 'medium',
    text: 'continue_with',
    shape: 'pill',
    locale: 'es',
    width: 210,
  });
  return true;
}

export function triggerGooglePrompt(): void {
  window.google?.accounts?.id?.prompt();
}

export function signOutGoogleGis(): void {
  try {
    window.google?.accounts?.id?.disableAutoSelect();
  } catch {
    /* GIS not loaded */
  }
}
