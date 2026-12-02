import {
  Button,
  Content,
  Heading,
  InlineAlert,
  Page,
  Text,
  VStack,
} from '@effectiveailabs/design-system';
import { type ReactNode, useEffect, useState } from 'react';

interface AppAuthConfig {
  provider: 'descope';
  appId: string;
  authorizationUrl: string;
}

interface CachedAppBearer {
  token: string;
  expiresAt: number;
  /** The Mission Control the session runs in, as opened; null outside one. */
  missionControl?: string | null;
}

interface AppAuthorizationTransaction {
  state: string;
  codeVerifier: string;
  returnPath: string;
  missionControl?: string | null;
}

const APP_BEARER_STORAGE_KEY = '_effective_app_bearer';
const APP_MISSION_CONTROL_STORAGE_KEY = '_effective_app_mission_control';
const APP_AUTHORIZATION_TRANSACTION_KEY = '_effective_app_authorization';
const APP_BEARER_REFRESH_WINDOW_MS = 30_000;
const APP_BEARER_MAX_TTL_SECONDS = 12 * 60 * 60;
const APP_CALLBACK_PATH = '/_effective/auth/callback';
const PREVIEW_LOGIN_PATH = '/_effective/preview-login';
const PREVIEW_SESSION_MARKER_PATTERN = /^preview-session\.[A-Za-z0-9_-]{43}$/;
/** Set by Effective on every embed launch; empty means outside a Mission Control. */
const APP_MISSION_CONTROL_PARAM = 'effective_mission_control';
const MISSION_CONTROL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;

let memoryBearer: CachedAppBearer | null = null;
let hostedPreviewSession = false;

class AppAuthorizationError extends Error {
  constructor(
    message: string,
    readonly kind: 'access_denied' | 'invalid_callback' | 'unavailable',
  ) {
    super(message);
    this.name = 'AppAuthorizationError';
  }
}

/**
 * The host launch context: a named Mission Control or null outside one. A missing parameter
 * leaves the cached context intact during ordinary navigation inside the app.
 */
function launchMissionControl(): string | null | undefined {
  const value = new URLSearchParams(window.location.search).get(APP_MISSION_CONTROL_PARAM);
  if (value === null) return undefined;
  return MISSION_CONTROL_PATTERN.test(value) ? value : null;
}

/** Keep an explicit launch context across navigation and bearer expiry or revocation. */
function selectedMissionControl(): string | null | undefined {
  const opened = launchMissionControl();
  try {
    if (opened !== undefined) {
      window.sessionStorage.setItem(APP_MISSION_CONTROL_STORAGE_KEY, JSON.stringify(opened));
      return opened;
    }
    const stored = window.sessionStorage.getItem(APP_MISSION_CONTROL_STORAGE_KEY);
    if (stored === null) return undefined;
    const value: unknown = JSON.parse(stored);
    return value === null || (typeof value === 'string' && MISSION_CONTROL_PATTERN.test(value))
      ? value
      : null;
  } catch {
    return opened ?? null;
  }
}

function readCachedBearer(): CachedAppBearer | null {
  // Capture the host context even when the cached bearer is expired or absent.
  const opened = selectedMissionControl();
  let value = memoryBearer;
  try {
    const stored = window.sessionStorage.getItem(APP_BEARER_STORAGE_KEY);
    value = stored ? (JSON.parse(stored) as CachedAppBearer) : null;
  } catch {
    // The in-memory fallback is sufficient until the page is reloaded.
  }
  if (
    !value ||
    typeof value.token !== 'string' ||
    !value.token ||
    typeof value.expiresAt !== 'number' ||
    !Number.isFinite(value.expiresAt) ||
    value.expiresAt <= Date.now() + APP_BEARER_REFRESH_WINDOW_MS ||
    (value.missionControl !== undefined &&
      value.missionControl !== null &&
      (typeof value.missionControl !== 'string' ||
        !MISSION_CONTROL_PATTERN.test(value.missionControl)))
  ) {
    return null;
  }
  // Unknown legacy scope cannot satisfy an explicit launch, including outside (null).
  // Retain that cache only when neither a launch nor a persisted selection names context.
  if (opened !== undefined && value.missionControl !== opened) {
    return null;
  }
  return value;
}

function storeBearer(value: CachedAppBearer): void {
  memoryBearer = value;
  window.sessionStorage.setItem(APP_BEARER_STORAGE_KEY, JSON.stringify(value));
}

function clearBearer(): void {
  memoryBearer = null;
  try {
    window.sessionStorage.removeItem(APP_BEARER_STORAGE_KEY);
  } catch {
    // Nothing else to clear.
  }
}

function randomBase64Url(byteLength: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  let binary = '';
  for (const byte of new Uint8Array(digest)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function currentReturnPath(): string {
  const value = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith(APP_CALLBACK_PATH)) {
    return '/';
  }
  return value;
}

function authorizationEndpoint(config: AppAuthConfig): URL {
  const url = new URL(config.authorizationUrl);
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (
    (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new AppAuthorizationError('Login configuration is invalid.', 'unavailable');
  }
  return url;
}

/** @internal Exported so the generated scaffold can verify its security boundary. */
export async function createAppAuthorizationRequest(config: AppAuthConfig): Promise<string> {
  const transaction: AppAuthorizationTransaction = {
    state: randomBase64Url(32),
    codeVerifier: randomBase64Url(32),
    returnPath: currentReturnPath(),
    missionControl: selectedMissionControl() ?? null,
  };
  try {
    window.sessionStorage.setItem(APP_AUTHORIZATION_TRANSACTION_KEY, JSON.stringify(transaction));
  } catch {
    throw new AppAuthorizationError(
      'This browser must allow tab storage to sign in securely.',
      'unavailable',
    );
  }

  const url = authorizationEndpoint(config);
  url.searchParams.set('app_id', config.appId);
  url.searchParams.set('code_challenge', await pkceChallenge(transaction.codeVerifier));
  url.searchParams.set('state', transaction.state);
  // New clients always send a selector: empty distinguishes outside from old-client absence.
  url.searchParams.set('mission_control', transaction.missionControl ?? '');
  return url.toString();
}

async function beginAuthorization(config: AppAuthConfig): Promise<never> {
  window.location.assign(await createAppAuthorizationRequest(config));
  return await new Promise<never>(() => undefined);
}

function readAuthorizationTransaction(): AppAuthorizationTransaction | null {
  try {
    const stored = window.sessionStorage.getItem(APP_AUTHORIZATION_TRANSACTION_KEY);
    if (!stored) return null;
    const value = JSON.parse(stored) as Partial<AppAuthorizationTransaction>;
    if (
      typeof value.state !== 'string' ||
      !value.state ||
      typeof value.codeVerifier !== 'string' ||
      !value.codeVerifier ||
      typeof value.returnPath !== 'string' ||
      !value.returnPath.startsWith('/') ||
      value.returnPath.startsWith('//')
    ) {
      return null;
    }
    return value as AppAuthorizationTransaction;
  } catch {
    return null;
  }
}

function clearAuthorizationTransaction(): void {
  try {
    window.sessionStorage.removeItem(APP_AUTHORIZATION_TRANSACTION_KEY);
  } catch {
    // Nothing else to clear.
  }
}

/** @internal Exported so the generated scaffold can verify its security boundary. */
export async function exchangeAppAuthorizationCode(): Promise<string> {
  const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const code = fragment.get('code');
  const state = fragment.get('state');
  const error = fragment.get('error');
  const transaction = readAuthorizationTransaction();

  window.history.replaceState(null, '', APP_CALLBACK_PATH);
  if (error === 'access_denied') {
    clearAuthorizationTransaction();
    throw new AppAuthorizationError("You don't have permission to run this app.", 'access_denied');
  }
  if (!code || !state || !transaction || state !== transaction.state) {
    clearAuthorizationTransaction();
    throw new AppAuthorizationError(
      'The login response could not be verified. Please try again.',
      'invalid_callback',
    );
  }

  const redirectUri = new URL(APP_CALLBACK_PATH, window.location.origin).toString();
  const response = await fetch(new URL('/_effective/bearer', window.location.origin), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, codeVerifier: transaction.codeVerifier, redirectUri }),
    cache: 'no-store',
  });
  if (response.status === 403) {
    clearAuthorizationTransaction();
    throw new AppAuthorizationError("You don't have permission to run this app.", 'access_denied');
  }
  if (!response.ok) {
    clearAuthorizationTransaction();
    throw new AppAuthorizationError(
      `App authorization is temporarily unavailable (${response.status}).`,
      'unavailable',
    );
  }
  const body = (await response.json()) as Partial<{
    token: string;
    tokenType: string;
    expiresIn: number;
  }>;
  if (
    typeof body.token !== 'string' ||
    !body.token ||
    body.tokenType !== 'Bearer' ||
    typeof body.expiresIn !== 'number' ||
    !Number.isFinite(body.expiresIn) ||
    body.expiresIn <= 0 ||
    body.expiresIn > APP_BEARER_MAX_TTL_SECONDS
  ) {
    clearAuthorizationTransaction();
    throw new AppAuthorizationError(
      'App authorization returned an invalid response.',
      'unavailable',
    );
  }

  storeBearer({
    token: body.token,
    expiresAt: Date.now() + body.expiresIn * 1_000,
    missionControl: transaction.missionControl ?? null,
  });
  clearAuthorizationTransaction();
  return transaction.returnPath;
}

function assertAppApiUrl(input: string | URL): URL {
  const url = new URL(input, document.baseURI);
  const apiRoot = new URL('api/', document.baseURI);
  if (url.origin !== window.location.origin || !url.pathname.startsWith(apiRoot.pathname)) {
    throw new Error("Apps v2 API requests must target this app's own /api/* surface.");
  }
  return url;
}

/** Fetch an app API route with the current user's app-scoped bearer. */
export async function authenticatedAppFetch(
  input: string | URL,
  init: RequestInit = {},
): Promise<Response> {
  const url = assertAppApiUrl(input);
  if (import.meta.env.DEV) return fetch(url, init);
  if (hostedPreviewSession) {
    const headers = new Headers(init.headers);
    headers.delete('Authorization');
    const previewSession = readCachedBearer();
    if (previewSession && PREVIEW_SESSION_MARKER_PATTERN.test(previewSession.token)) {
      headers.set('Authorization', `Bearer ${previewSession.token}`);
    }
    const response = await fetch(url, {
      ...init,
      headers,
      credentials: 'same-origin',
      redirect: 'error',
    });
    if (response.status === 401) {
      const missionControl = selectedMissionControl() ?? previewSession?.missionControl;
      const signIn = new URL(PREVIEW_LOGIN_PATH, window.location.origin);
      if (missionControl) signIn.searchParams.set('mission_control', missionControl);
      clearBearer();
      window.location.replace(signIn);
    }
    return response;
  }

  const bearer = readCachedBearer();
  if (!bearer) {
    window.location.reload();
    throw new AppAuthorizationError('App authorization is required.', 'unavailable');
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${bearer.token}`);
  const response = await fetch(url, { ...init, headers, redirect: 'error' });
  if (response.status === 401) {
    clearBearer();
    window.location.reload();
  }
  return response;
}

function LoadingState({ message }: { message: string }) {
  return (
    <Page label="Signing in" scroll="region">
      <Content>
        <VStack fill align="center" justify="center" padding="xLarge">
          <Text tone="secondary" isPending>
            {message}
          </Text>
        </VStack>
      </Content>
    </Page>
  );
}

function ErrorState({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <Page label="Unable to open this app" scroll="region">
      <Content>
        <VStack fill align="center" justify="center" padding="xLarge">
          <VStack width={448} gap="medium" align="center">
            <div role="alert">
              <InlineAlert tone="danger">
                <Heading>Unable to open this app</Heading>
                <Content>{error.message}</Content>
              </InlineAlert>
            </div>
            <Button variant="filled" onPress={retry}>
              Try again
            </Button>
          </VStack>
        </VStack>
      </Content>
    </Page>
  );
}

function PublishedAppAuthGate({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<AppAuthConfig | null>(null);
  const [state, setState] = useState<
    { status: 'loading' | 'redirecting' } | { status: 'ready' } | { status: 'error'; error: Error }
  >({ status: 'loading' });

  useEffect(() => {
    let active = true;
    fetch(new URL('/_effective/auth/config', window.location.origin), { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Login configuration failed (${response.status}).`);
        const value = (await response.json()) as Partial<AppAuthConfig>;
        if (
          value.provider !== 'descope' ||
          typeof value.appId !== 'string' ||
          !value.appId ||
          typeof value.authorizationUrl !== 'string' ||
          !value.authorizationUrl
        ) {
          throw new Error('Login configuration is incomplete.');
        }
        if (active) setConfig(value as AppAuthConfig);
      })
      .catch(() => {
        if (active)
          setState({ status: 'error', error: new Error('Login is temporarily unavailable.') });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!config) return;
    // Hosted previews admit the browser at the edge before serving this UI.
    if (config.authorizationUrl === new URL(PREVIEW_LOGIN_PATH, window.location.origin).href) {
      hostedPreviewSession = true;
      setState({ status: 'ready' });
      return () => {
        hostedPreviewSession = false;
      };
    }
    if (window.location.pathname === APP_CALLBACK_PATH) {
      void exchangeAppAuthorizationCode()
        .then((returnPath) => window.location.replace(returnPath))
        .catch((error) =>
          setState({
            status: 'error',
            error: error instanceof Error ? error : new Error('Login did not complete.'),
          }),
        );
      return;
    }
    if (readCachedBearer()) {
      setState({ status: 'ready' });
      return;
    }
    setState({ status: 'redirecting' });
    void beginAuthorization(config).catch((error) =>
      setState({
        status: 'error',
        error: error instanceof Error ? error : new Error('Login did not start.'),
      }),
    );
  }, [config]);

  if (state.status === 'error') {
    return (
      <ErrorState
        error={state.error}
        retry={() => {
          clearAuthorizationTransaction();
          clearBearer();
          window.location.replace('/');
        }}
      />
    );
  }
  if (state.status === 'ready') return <>{children}</>;
  return (
    <LoadingState
      message={
        state.status === 'redirecting' ? 'Opening secure sign-in…' : 'Checking your session…'
      }
    />
  );
}

/** Require tenant login and `apps:run` before rendering a published Apps v2 UI. */
export function AppAuthGate({ children }: { children: ReactNode }) {
  if (import.meta.env.DEV) return <>{children}</>;
  return <PublishedAppAuthGate>{children}</PublishedAppAuthGate>;
}
