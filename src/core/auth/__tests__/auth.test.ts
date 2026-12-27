import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockSecureStoreData = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockSecureStoreData.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockSecureStoreData.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockSecureStoreData.delete(key);
  }),
}));

type MockFetchCall = {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: unknown;
};

type JsonReply = {
  status: number;
  body?: unknown;
};

function makeResponse({ status, body }: JsonReply): Response {
  const payload = body === undefined ? '' : JSON.stringify(body);
  const response = {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === 'content-type' && payload ? 'application/json' : null,
    },
    text: async () => payload,
    clone: () => makeResponse({ status, body }),
  };
  return response as unknown as Response;
}

describe('core/auth session lifecycle', () => {
  const originalApiUrl = process.env.EXPO_PUBLIC_FAMACHA_API_URL;
  const originalFetch = globalThis.fetch;
  let fetchHandler: (call: MockFetchCall) => Promise<Response>;
  let fetchMock: jest.Mock<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>;

  const fetchWrapper: typeof fetch = (input, init) => fetchMock(input, init);

  function loadAuthModule() {
    const mod = jest.requireActual<typeof import('../index')>('../index');
    globalThis.fetch = fetchWrapper;
    return mod;
  }

  beforeEach(() => {
    jest.resetModules();
    mockSecureStoreData.clear();
    process.env.EXPO_PUBLIC_FAMACHA_API_URL = 'https://api.famacha.test/';
    fetchHandler = async () => makeResponse({ status: 404, body: { detail: 'Unmocked' } });
    fetchMock = jest.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>(
      async (input, init) => {
        const url =
          typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        const method = (init?.method ?? 'GET').toUpperCase();
        const rawHeaders = init?.headers;
        const headers: Record<string, string> = {};
        if (rawHeaders && typeof rawHeaders === 'object' && !Array.isArray(rawHeaders)) {
          for (const [k, v] of Object.entries(rawHeaders as Record<string, string>)) {
            headers[k.toLowerCase()] = String(v);
          }
        }
        const rawBody = typeof init?.body === 'string' ? init.body : undefined;
        const body = rawBody ? (JSON.parse(rawBody) as unknown) : undefined;
        return fetchHandler({ url, method, headers, body });
      }
    );
    globalThis.fetch = fetchWrapper;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalApiUrl === undefined) {
      delete process.env.EXPO_PUBLIC_FAMACHA_API_URL;
    } else {
      process.env.EXPO_PUBLIC_FAMACHA_API_URL = originalApiUrl;
    }
  });

  it('normalizes trailing slash from EXPO_PUBLIC_FAMACHA_API_URL and flags missing config', () => {
    const configured = loadAuthModule();
    expect(configured.FAMACHA_API_URL).toBe('https://api.famacha.test');
    expect(configured.isApiConfigured).toBe(true);

    jest.resetModules();
    delete process.env.EXPO_PUBLIC_FAMACHA_API_URL;
    const unconfigured = loadAuthModule();
    expect(unconfigured.FAMACHA_API_URL).toBe('');
    expect(unconfigured.isApiConfigured).toBe(false);
  });

  it('persists session on login and restores it across module reloads', async () => {
    fetchHandler = async ({ url, method, headers, body }) => {
      if (url === 'https://api.famacha.test/api/auth/login' && method === 'POST') {
        expect(body).toEqual({ email: 'ana@fazenda.com', password: 'secret' });
        return makeResponse({
          status: 200,
          body: {
            user_id: 'u1',
            access_token: 'access-1',
            refresh_token: 'refresh-1',
          },
        });
      }
      if (url === 'https://api.famacha.test/api/auth/me' && method === 'GET') {
        const bearer = headers.authorization;
        expect(bearer === 'Bearer access-1' || bearer === 'Bearer access-2').toBe(true);
        return makeResponse({
          status: 200,
          body: {
            id: 'u1',
            email: 'ana@fazenda.com',
            name: 'Ana',
            is_admin: false,
          },
        });
      }
      if (url === 'https://api.famacha.test/api/auth/refresh' && method === 'POST') {
        expect(body).toEqual({ refresh_token: 'refresh-1' });
        return makeResponse({
          status: 200,
          body: {
            user_id: 'u1',
            access_token: 'access-2',
            refresh_token: 'refresh-2',
          },
        });
      }
      return makeResponse({ status: 404 });
    };

    const first = loadAuthModule();
    const account = await first.auth.login({ email: 'ana@fazenda.com', password: 'secret' });
    expect(account).toEqual({
      id: 'u1',
      email: 'ana@fazenda.com',
      name: 'Ana',
      isAdmin: false,
    });
    expect(first.useAuthStore.getState().isAuthenticated).toBe(true);
    expect(first.useAuthStore.getState().token).toBe('access-1');
    expect(mockSecureStoreData.size).toBeGreaterThanOrEqual(2);

    jest.resetModules();
    const reloaded = loadAuthModule();
    await reloaded.restoreSession();

    expect(reloaded.useAuthStore.persist.hasHydrated()).toBe(true);
    expect(reloaded.useAuthStore.getState().isAuthenticated).toBe(true);
    expect(reloaded.useAuthStore.getState().token).toBe('access-2');
    expect(reloaded.useAuthStore.getState().user).toEqual({
      id: 'u1',
      email: 'ana@fazenda.com',
      name: 'Ana',
      isAdmin: false,
    });
  });

  it('rejects login when response lacks tokens (e.g. MFA required)', async () => {
    fetchHandler = async () =>
      makeResponse({
        status: 200,
        body: {
          user_id: 'u1',
          access_token: null,
          refresh_token: null,
          mfa_required: true,
        },
      });

    const mod = loadAuthModule();
    const { InvalidAuthResponseError: SdkInvalidAuthResponseError } = jest.requireActual<
      typeof import('tempest-react-native-sdk/auth')
    >('tempest-react-native-sdk/auth');
    let caught: unknown;
    try {
      await mod.auth.login({ email: 'ana@fazenda.com', password: 'secret' });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(SdkInvalidAuthResponseError);
    expect(mod.describeLoginError(caught)).toBe(
      'Esta conta exige uma verificação que o app ainda não oferece. Fale com o administrador.'
    );
    expect(mod.useAuthStore.getState().isAuthenticated).toBe(false);
    expect(mod.useAuthStore.getState().user).toBeNull();
  });

  it('keeps the persisted account when restoreSession runs offline', async () => {
    fetchHandler = async ({ url }) => {
      if (url.endsWith('/api/auth/login')) {
        return makeResponse({
          status: 200,
          body: { user_id: 'u1', access_token: 'access-1', refresh_token: 'refresh-1' },
        });
      }
      return makeResponse({
        status: 200,
        body: { id: 'u1', email: 'ana@fazenda.com', name: 'Ana', is_admin: false },
      });
    };

    const first = loadAuthModule();
    await first.auth.login({ email: 'ana@fazenda.com', password: 'secret' });

    jest.resetModules();
    fetchHandler = async () => {
      throw new TypeError('Network request failed');
    };

    const reloaded = loadAuthModule();
    const expiredListener = jest.fn();
    reloaded.onSessionExpired(expiredListener);

    await expect(reloaded.restoreSession()).resolves.toBeUndefined();

    expect(reloaded.useAuthStore.getState().isAuthenticated).toBe(true);
    expect(reloaded.useAuthStore.getState().user).toEqual({
      id: 'u1',
      email: 'ana@fazenda.com',
      name: 'Ana',
      isAdmin: false,
    });
    expect(expiredListener).not.toHaveBeenCalled();
  });

  it('clears session and notifies onSessionExpired when refresh is refused with 401', async () => {
    fetchHandler = async ({ url }) => {
      if (url.endsWith('/api/auth/login')) {
        return makeResponse({
          status: 200,
          body: { user_id: 'u1', access_token: 'access-1', refresh_token: 'refresh-1' },
        });
      }
      return makeResponse({
        status: 200,
        body: { id: 'u1', email: 'ana@fazenda.com', name: 'Ana', is_admin: false },
      });
    };

    const first = loadAuthModule();
    await first.auth.login({ email: 'ana@fazenda.com', password: 'secret' });

    jest.resetModules();
    fetchHandler = async ({ url }) => {
      if (url.endsWith('/api/auth/refresh')) {
        return makeResponse({ status: 401, body: { detail: 'Invalid refresh token' } });
      }
      return makeResponse({ status: 404 });
    };

    const reloaded = loadAuthModule();
    const expiredListener = jest.fn();
    const unsubscribe = reloaded.onSessionExpired(expiredListener);

    await reloaded.restoreSession();

    expect(reloaded.useAuthStore.getState().isAuthenticated).toBe(false);
    expect(reloaded.useAuthStore.getState().user).toBeNull();
    expect(reloaded.useAuthStore.getState().token).toBeNull();
    expect(expiredListener).toHaveBeenCalledTimes(1);

    unsubscribe();
  });

  it('clears session and notifies onSessionExpired when an authenticated replay receives 401', async () => {
    fetchHandler = async ({ url }) => {
      if (url.endsWith('/api/auth/login')) {
        return makeResponse({
          status: 200,
          body: { user_id: 'u1', access_token: 'access-1', refresh_token: 'refresh-1' },
        });
      }
      if (url.endsWith('/api/auth/me')) {
        return makeResponse({
          status: 200,
          body: { id: 'u1', email: 'ana@fazenda.com', name: 'Ana', is_admin: false },
        });
      }
      if (url.endsWith('/api/auth/refresh')) {
        return makeResponse({
          status: 200,
          body: { user_id: 'u1', access_token: 'access-2', refresh_token: 'refresh-2' },
        });
      }
      if (url.endsWith('/api/protected')) {
        return makeResponse({ status: 401, body: { detail: 'Unauthorized' } });
      }
      return makeResponse({ status: 404 });
    };

    const mod = loadAuthModule();
    const expiredListener = jest.fn();
    mod.onSessionExpired(expiredListener);

    await mod.auth.login({ email: 'ana@fazenda.com', password: 'secret' });
    await expect(mod.auth.api.get('/api/protected')).rejects.toThrow();

    expect(mod.useAuthStore.getState().isAuthenticated).toBe(false);
    expect(mod.useAuthStore.getState().user).toBeNull();
    expect(expiredListener).toHaveBeenCalledTimes(1);
  });

  it('logout sends refresh_token, clears local state even if API fails, and never triggers onSessionExpired', async () => {
    let logoutBody: unknown = null;
    fetchHandler = async ({ url, body }) => {
      if (url.endsWith('/api/auth/login')) {
        return makeResponse({
          status: 200,
          body: { user_id: 'u1', access_token: 'access-1', refresh_token: 'refresh-1' },
        });
      }
      if (url.endsWith('/api/auth/me')) {
        return makeResponse({
          status: 200,
          body: { id: 'u1', email: 'ana@fazenda.com', name: 'Ana', is_admin: false },
        });
      }
      if (url.endsWith('/api/auth/logout')) {
        logoutBody = body;
        return makeResponse({ status: 204 });
      }
      return makeResponse({ status: 404 });
    };

    const mod = loadAuthModule();
    const expiredListener = jest.fn();
    mod.onSessionExpired(expiredListener);

    await mod.auth.login({ email: 'ana@fazenda.com', password: 'secret' });
    await mod.auth.logout();

    expect(logoutBody).toEqual({ refresh_token: 'refresh-1' });
    expect(mod.useAuthStore.getState().isAuthenticated).toBe(false);
    expect(mod.useAuthStore.getState().user).toBeNull();
    expect(mod.useAuthStore.getState().token).toBeNull();
    expect(expiredListener).not.toHaveBeenCalled();

    // Now test logout when API fails (500)
    await mod.auth.login({ email: 'ana@fazenda.com', password: 'secret' });
    fetchHandler = async ({ url }) => {
      if (url.endsWith('/api/auth/logout')) {
        return makeResponse({ status: 500, body: { detail: 'Server down' } });
      }
      return makeResponse({ status: 404 });
    };

    await expect(mod.auth.logout()).resolves.toBeUndefined();
    expect(mod.useAuthStore.getState().isAuthenticated).toBe(false);
    expect(mod.useAuthStore.getState().user).toBeNull();
    expect(mod.useAuthStore.getState().token).toBeNull();
    expect(expiredListener).not.toHaveBeenCalled();
  });
});
