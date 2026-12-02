import { render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import {
  AppAuthGate,
  authenticatedAppFetch,
  createAppAuthorizationRequest,
  exchangeAppAuthorizationCode,
} from '../lib/appAuth';

const fetchMock = vi.hoisted(() => vi.fn());
const AUTHORIZATION_TRANSACTION_KEY = '_effective_app_authorization';
const APP_BEARER_STORAGE_KEY = '_effective_app_bearer';
const APP_MISSION_CONTROL_STORAGE_KEY = '_effective_app_mission_control';

beforeEach(() => {
  vi.restoreAllMocks();
  vi.stubEnv('DEV', false);
  window.sessionStorage.clear();
  window.history.replaceState(null, '', '/');
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

test('creates a tenant authorization request without exposing the sign-in token', async () => {
  window.history.replaceState(null, '', '/weather?city=Seattle#forecast');

  const destination = new URL(
    await createAppAuthorizationRequest({
      provider: 'descope',
      appId: 'app-weather',
      authorizationUrl: 'https://tenant.example.com/app-authorize',
    }),
  );
  const transaction = JSON.parse(
    window.sessionStorage.getItem(AUTHORIZATION_TRANSACTION_KEY) ?? '{}',
  ) as { state?: string; codeVerifier?: string; returnPath?: string };

  expect(destination.origin).toBe('https://tenant.example.com');
  expect(destination.pathname).toBe('/app-authorize');
  expect(destination.searchParams.get('app_id')).toBe('app-weather');
  expect(destination.searchParams.get('state')).toBe(transaction.state);
  expect(destination.searchParams.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(transaction.codeVerifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(transaction.returnPath).toBe('/weather?city=Seattle#forecast');
  expect(destination.toString()).not.toContain('descope');
});

test('passes the Mission Control the app was opened from to sign-in', async () => {
  window.history.replaceState(null, '', '/?effective_mission_control=underwriting');

  const destination = new URL(
    await createAppAuthorizationRequest({
      provider: 'descope',
      appId: 'app-weather',
      authorizationUrl: 'https://tenant.example.com/app-authorize',
    }),
  );
  const transaction = JSON.parse(
    window.sessionStorage.getItem(AUTHORIZATION_TRANSACTION_KEY) ?? '{}',
  ) as { missionControl?: string | null };

  expect(destination.searchParams.get('mission_control')).toBe('underwriting');
  expect(transaction.missionControl).toBe('underwriting');
});

test('signs in again when opened from a different Mission Control', async () => {
  window.sessionStorage.setItem(
    APP_BEARER_STORAGE_KEY,
    JSON.stringify({
      token: 'bearer',
      expiresAt: Date.now() + 3_600_000,
      missionControl: 'claims',
    }),
  );
  window.history.replaceState(null, '', '/?effective_mission_control=underwriting');

  await expect(authenticatedAppFetch('/api/forecast')).rejects.toThrow(
    'App authorization is required.',
  );
  expect(fetchMock).not.toHaveBeenCalled();
});

test('signs in again when reopened outside a Mission Control', async () => {
  window.sessionStorage.setItem(APP_MISSION_CONTROL_STORAGE_KEY, JSON.stringify('claims'));
  window.sessionStorage.setItem(
    APP_BEARER_STORAGE_KEY,
    JSON.stringify({
      token: 'claims-bearer',
      expiresAt: Date.now() + 3_600_000,
      missionControl: 'claims',
    }),
  );
  window.history.replaceState(null, '', '/?effective_mission_control=');

  await expect(authenticatedAppFetch('/api/forecast')).rejects.toThrow(
    'App authorization is required.',
  );
  expect(fetchMock).not.toHaveBeenCalled();
  const destination = new URL(
    await createAppAuthorizationRequest({
      provider: 'descope',
      appId: 'app-weather',
      authorizationUrl: 'https://tenant.example.com/app-authorize',
    }),
  );
  expect(destination.searchParams.get('mission_control')).toBe('');
  const transaction = JSON.parse(
    window.sessionStorage.getItem(AUTHORIZATION_TRANSACTION_KEY) ?? '{}',
  ) as { missionControl?: string | null };
  expect(transaction.missionControl).toBeNull();
  window.history.replaceState(null, '', '/forecast');
  const renewal = new URL(
    await createAppAuthorizationRequest({
      provider: 'descope',
      appId: 'app-weather',
      authorizationUrl: 'https://tenant.example.com/app-authorize',
    }),
  );
  expect(renewal.searchParams.get('mission_control')).toBe('');
});

test('replaces an unknown-scope legacy bearer when explicitly opened outside', async () => {
  window.sessionStorage.setItem(
    APP_BEARER_STORAGE_KEY,
    JSON.stringify({ token: 'legacy-bound-bearer', expiresAt: Date.now() + 3_600_000 }),
  );
  window.history.replaceState(null, '', '/?effective_mission_control=');
  await expect(authenticatedAppFetch('/api/forecast')).rejects.toThrow(
    'App authorization is required.',
  );
  expect(fetchMock).not.toHaveBeenCalled();

  const destination = new URL(
    await createAppAuthorizationRequest({
      provider: 'descope',
      appId: 'app-weather',
      authorizationUrl: 'https://tenant.example.com/app-authorize',
    }),
  );
  expect(destination.searchParams.get('mission_control')).toBe('');
  window.history.replaceState(
    null,
    '',
    `/_effective/auth/callback#code=new-outside-code&state=${destination.searchParams.get('state')}`,
  );
  fetchMock.mockResolvedValueOnce(
    Response.json({
      token: 'new-outside-bearer',
      tokenType: 'Bearer',
      expiresIn: 3_600,
    }),
  );
  await exchangeAppAuthorizationCode();
  expect(JSON.parse(window.sessionStorage.getItem(APP_BEARER_STORAGE_KEY) ?? '{}')).toMatchObject({
    token: 'new-outside-bearer',
    missionControl: null,
  });

  window.history.replaceState(null, '', '/?effective_mission_control=');
  fetchMock.mockResolvedValueOnce(Response.json({ ok: true }));
  await expect(authenticatedAppFetch('/api/forecast')).resolves.toMatchObject({ ok: true });
  expect(new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get('authorization')).toBe(
    'Bearer new-outside-bearer',
  );
});

test('retains an unknown-scope legacy bearer for an unmarked legacy launch', async () => {
  window.sessionStorage.setItem(
    APP_BEARER_STORAGE_KEY,
    JSON.stringify({ token: 'legacy-bearer', expiresAt: Date.now() + 3_600_000 }),
  );
  fetchMock.mockResolvedValueOnce(Response.json({ ok: true }));
  await expect(authenticatedAppFetch('/api/forecast')).resolves.toMatchObject({ ok: true });
  expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('authorization')).toBe(
    'Bearer legacy-bearer',
  );
});

test('retains the bearer context during navigation without a launch parameter', async () => {
  window.sessionStorage.setItem(
    APP_BEARER_STORAGE_KEY,
    JSON.stringify({
      token: 'claims-bearer',
      expiresAt: Date.now() + 3_600_000,
      missionControl: 'claims',
    }),
  );
  window.sessionStorage.setItem(APP_MISSION_CONTROL_STORAGE_KEY, JSON.stringify('claims'));
  window.history.replaceState(null, '', '/forecast?city=Seattle');
  fetchMock.mockResolvedValueOnce(Response.json({ ok: true }));

  await expect(authenticatedAppFetch('/api/forecast')).resolves.toMatchObject({ ok: true });
  expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('authorization')).toBe(
    'Bearer claims-bearer',
  );
});

test('renews the selected Mission Control after navigation and bearer expiry', async () => {
  const bearer = {
    token: 'claims-bearer',
    expiresAt: Date.now() + 3_600_000,
    missionControl: 'claims',
  };
  window.sessionStorage.setItem(APP_BEARER_STORAGE_KEY, JSON.stringify(bearer));
  window.history.replaceState(null, '', '/?effective_mission_control=claims');
  fetchMock.mockResolvedValueOnce(Response.json({ ok: true }));
  await authenticatedAppFetch('/api/forecast');
  window.history.replaceState(null, '', '/forecast?city=Seattle');
  window.sessionStorage.setItem(
    APP_BEARER_STORAGE_KEY,
    JSON.stringify({ ...bearer, expiresAt: Date.now() - 1 }),
  );

  const destination = new URL(
    await createAppAuthorizationRequest({
      provider: 'descope',
      appId: 'app-weather',
      authorizationUrl: 'https://tenant.example.com/app-authorize',
    }),
  );
  expect(destination.searchParams.get('mission_control')).toBe('claims');
});

test.each(['"invalid:context"', '{', '42', '{"missionControl":"claims"}'])(
  'does not renew a corrupt persisted Mission Control context: %s',
  async (stored) => {
    window.sessionStorage.setItem(APP_MISSION_CONTROL_STORAGE_KEY, stored);
    window.sessionStorage.setItem(
      APP_BEARER_STORAGE_KEY,
      JSON.stringify({
        token: 'expired-bearer',
        expiresAt: Date.now() - 1,
        missionControl: 'claims',
      }),
    );
    const destination = new URL(
      await createAppAuthorizationRequest({
        provider: 'descope',
        appId: 'app-weather',
        authorizationUrl: 'https://tenant.example.com/app-authorize',
      }),
    );
    expect(destination.searchParams.get('mission_control')).toBe('');
  },
);

test.each([42, 'invalid:context'])(
  'rejects malformed bearer Mission Control metadata: %s',
  async (missionControl) => {
    window.sessionStorage.setItem(
      APP_BEARER_STORAGE_KEY,
      JSON.stringify({ token: 'bearer', expiresAt: Date.now() + 3_600_000, missionControl }),
    );
    await expect(authenticatedAppFetch('/api/forecast')).rejects.toThrow(
      'App authorization is required.',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  },
);

test('exchanges a verified callback for a 12-hour app bearer', async () => {
  window.sessionStorage.setItem(
    AUTHORIZATION_TRANSACTION_KEY,
    JSON.stringify({
      state: 'state-123',
      codeVerifier: 'v'.repeat(43),
      returnPath: '/weather?city=Seattle',
    }),
  );
  window.history.replaceState(
    null,
    '',
    '/_effective/auth/callback#code=single-use-code&state=state-123',
  );
  fetchMock.mockResolvedValueOnce(
    Response.json({ token: 'app-bearer', tokenType: 'Bearer', expiresIn: 12 * 60 * 60 }),
  );

  await expect(exchangeAppAuthorizationCode()).resolves.toBe('/weather?city=Seattle');

  expect(new URL(String(fetchMock.mock.calls[0]?.[0])).pathname).toBe('/_effective/bearer');
  expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
    method: 'POST',
    cache: 'no-store',
  });
  expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({
    code: 'single-use-code',
    codeVerifier: 'v'.repeat(43),
    redirectUri: `${window.location.origin}/_effective/auth/callback`,
  });
  expect(window.sessionStorage.getItem(AUTHORIZATION_TRANSACTION_KEY)).toBeNull();
  expect(JSON.parse(window.sessionStorage.getItem(APP_BEARER_STORAGE_KEY) ?? '{}')).toMatchObject({
    token: 'app-bearer',
  });
});

test('rejects a callback whose state does not match the initiating tab', async () => {
  window.sessionStorage.setItem(
    AUTHORIZATION_TRANSACTION_KEY,
    JSON.stringify({ state: 'expected-state', codeVerifier: 'v'.repeat(43), returnPath: '/' }),
  );
  window.history.replaceState(
    null,
    '',
    '/_effective/auth/callback#code=single-use-code&state=wrong-state',
  );

  await expect(exchangeAppAuthorizationCode()).rejects.toThrow('could not be verified');
  expect(fetchMock).not.toHaveBeenCalled();
  expect(window.sessionStorage.getItem(AUTHORIZATION_TRANSACTION_KEY)).toBeNull();
});

test('attaches only the cached app bearer to same-origin app APIs', async () => {
  window.sessionStorage.setItem(
    APP_BEARER_STORAGE_KEY,
    JSON.stringify({ token: 'app-bearer', expiresAt: Date.now() + 60_000 }),
  );
  fetchMock.mockResolvedValueOnce(Response.json({ ok: true }));

  const response = await authenticatedAppFetch('/api/weather');

  expect(response.ok).toBe(true);
  expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('authorization')).toBe(
    'Bearer app-bearer',
  );
});

test('rejects requests outside this app API surface', async () => {
  await expect(authenticatedAppFetch('https://example.com/api/data')).rejects.toThrow(
    "this app's own /api/* surface",
  );
  expect(fetchMock).not.toHaveBeenCalled();
});

test('renders immediately with a valid cached app bearer', async () => {
  window.sessionStorage.setItem(
    APP_BEARER_STORAGE_KEY,
    JSON.stringify({ token: 'app-bearer', expiresAt: Date.now() + 60_000 }),
  );
  fetchMock.mockResolvedValueOnce(
    Response.json({
      provider: 'descope',
      appId: 'app-weather',
      authorizationUrl: 'https://tenant.example.com/app-authorize',
    }),
  );

  render(<AppAuthGate>Weather ready</AppAuthGate>);

  expect(await screen.findByText('Weather ready')).toBeInTheDocument();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

test.each([
  { cachedToken: `preview-session.${'a'.repeat(43)}`, sendsMarker: true },
  { cachedToken: 'published-bearer', sendsMarker: false },
])('binds preview API calls to the platform session ($cachedToken)', async ({ cachedToken, sendsMarker }) => {
  window.history.replaceState(null, '', '/?effective_mission_control=underwriting');
  window.sessionStorage.setItem(
    APP_BEARER_STORAGE_KEY,
    JSON.stringify({ token: cachedToken, expiresAt: Date.now() + 3_600_000, missionControl: 'underwriting' }),
  );
  fetchMock
    .mockResolvedValueOnce(
      Response.json({
        provider: 'descope',
        appId: 'app-weather',
        authorizationUrl: new URL('/_effective/preview-login', window.location.origin).href,
      }),
    )
    .mockResolvedValueOnce(Response.json({ ok: true }));

  render(<AppAuthGate>Preview ready</AppAuthGate>);
  expect(await screen.findByText('Preview ready')).toBeInTheDocument();
  expect(window.sessionStorage.getItem(AUTHORIZATION_TRANSACTION_KEY)).toBeNull();

  await expect(
    authenticatedAppFetch('/api/weather', { headers: { Authorization: 'Bearer ignored' } }),
  ).resolves.toHaveProperty('ok', true);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
    credentials: 'same-origin',
    redirect: 'error',
  });
  expect(new Headers(fetchMock.mock.calls[1]?.[1]?.headers).get('authorization')).toBe(
    sendsMarker ? `Bearer ${cachedToken}` : null,
  );
});
