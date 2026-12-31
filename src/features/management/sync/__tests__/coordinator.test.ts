import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TempestApiError } from 'tempest-react-native-sdk/http';

process.env.EXPO_PUBLIC_FAMACHA_API_URL = 'https://api.famacha.test';

jest.mock('expo-sqlite', () => jest.requireActual('../../../../../jest/fakeSqlite'));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<typeof import('@react-native-async-storage/async-storage')>(
    '@react-native-async-storage/async-storage/jest/async-storage-mock'
  )
);
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-network', () => ({
  getNetworkStateAsync: jest.fn(async () => ({
    isConnected: true,
    isInternetReachable: true,
  })),
  addNetworkStateListener: jest.fn(() => ({ remove: () => undefined })),
}));

const mockApi = {
  get: jest.fn<(path: string, options?: unknown) => Promise<unknown>>(),
  put: jest.fn<(path: string, options?: unknown) => Promise<unknown>>(),
  delete: jest.fn<(path: string, options?: unknown) => Promise<unknown>>(),
};

const fakeSqlite = jest.requireActual<{
  __resetSqlite: () => void;
  __cleanupSqlite: () => void;
}>('../../../../../jest/fakeSqlite');

function emptyPage(serverTime = '2026-01-01T00:00:00Z') {
  return {
    items: [],
    next_cursor: null,
    has_more: false,
    limit: 50,
    server_time: serverTime,
  };
}

function loadAuth() {
  const mod = jest.requireActual<typeof import('@/core/auth')>('@/core/auth');
  Object.assign(mod.auth, { api: mockApi });
  return mod;
}

function loadSync() {
  return jest.requireActual<typeof import('../index')>('../index');
}

function loadStorage() {
  return jest.requireActual<typeof import('../../storage')>('../../storage');
}

function loadAsyncStorage() {
  return jest.requireMock<typeof AsyncStorage>('@react-native-async-storage/async-storage');
}

describe('management sync coordinator', () => {
  beforeEach(async () => {
    jest.resetModules();
    jest.clearAllMocks();
    fakeSqlite.__resetSqlite();
    await loadAsyncStorage().clear();
    const { useAuthStore } = loadAuth();
    useAuthStore.setState({ user: null, token: null });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    fakeSqlite.__cleanupSqlite();
  });

  it('returns interrupted without calling API when activeOwner is missing or mismatches auth user', async () => {
    const { ensureOwner, flushAll } = loadSync();
    const { useAuthStore } = loadAuth();

    useAuthStore.setState({
      user: { id: 'u1', email: 'u1@test.com', name: 'U1', isAdmin: false },
      token: 'tok',
    });

    // No ensureOwner yet -> activeOwner is null
    const withoutOwner = await flushAll('manual');
    expect(withoutOwner.interrupted).toBe(true);
    expect(mockApi.get).not.toHaveBeenCalled();

    // ensureOwner for u2 while auth user is u1 -> mismatches
    await ensureOwner('u2');
    const mismatched = await flushAll('manual');
    expect(mismatched.interrupted).toBe(true);
    expect(mockApi.get).not.toHaveBeenCalled();
  });

  it('flushes all 10 resources in FK order and continues past a failing resource', async () => {
    const { useAuthStore } = loadAuth();
    const { ensureOwner, flushAll } = loadSync();

    useAuthStore.setState({
      user: { id: 'u1', email: 'u1@test.com', name: 'U1', isAdmin: false },
      token: 'tok',
    });
    await ensureOwner('u1');

    mockApi.get.mockImplementation(async (path: string) => {
      if (path === '/api/herds/changes') {
        throw new TempestApiError({ status: 500, detail: 'Herds down' });
      }
      return emptyPage();
    });

    const summary = await flushAll('manual');

    expect(mockApi.get.mock.calls.map((c) => c[0])).toEqual([
      '/api/properties/changes',
      '/api/herds/changes',
      '/api/batches/changes',
      '/api/medicines/changes',
      '/api/animals/changes',
      '/api/verminoses/changes',
      '/api/weight-events/changes',
      '/api/clinical-occurrences/changes',
      '/api/animal-movements/changes',
      '/api/vaccines/changes',
    ]);
    expect(summary.failed).toBe(1);
    expect(summary.lastError).toBe('Herds down');
    expect(summary.skipped).toBe(false);
    expect(summary.interrupted).toBeUndefined();
  });

  it('returns interrupted when session expires during the last resource (vaccines)', async () => {
    const { useAuthStore } = loadAuth();
    const { ensureOwner, flushAll } = loadSync();

    useAuthStore.setState({
      user: { id: 'u1', email: 'u1@test.com', name: 'U1', isAdmin: false },
      token: 'tok',
    });
    await ensureOwner('u1');

    mockApi.get.mockImplementation(async (path: string) => {
      if (path === '/api/vaccines/changes') {
        useAuthStore.setState({ user: null, token: null });
      }
      return emptyPage();
    });

    const summary = await flushAll('manual');
    expect(summary.interrupted).toBe(true);
  });

  it('preserves queued delete and pages when session expires mid-round and the same account returns', async () => {
    const { useAuthStore } = loadAuth();
    const { ensureOwner, flushAll, propertySync } = loadSync();

    useAuthStore.setState({
      user: { id: 'u1', email: 'u1@test.com', name: 'U1', isAdmin: false },
      token: 'tok',
    });
    await ensureOwner('u1');
    await propertySync.enqueueDelete('p-del');

    // Session expires during properties DELETE before it completes
    mockApi.delete.mockImplementationOnce(async () => {
      useAuthStore.setState({ user: null, token: null });
      throw new TempestApiError({ status: 401, detail: 'Unauthorized' });
    });
    mockApi.get.mockResolvedValue(emptyPage('2026-01-02T00:00:00Z'));

    const first = await flushAll('boot');
    expect(first.interrupted).toBe(true);
    expect(await propertySync.pendingCount()).toBe(1);
    expect(mockApi.get).not.toHaveBeenCalled();

    // Same account signs back in
    useAuthStore.setState({
      user: { id: 'u1', email: 'u1@test.com', name: 'U1', isAdmin: false },
      token: 'tok-2',
    });
    await ensureOwner('u1');
    mockApi.delete.mockResolvedValueOnce(undefined);

    const second = await flushAll('boot');
    expect(second.interrupted).toBeUndefined();
    expect(mockApi.delete).toHaveBeenCalledTimes(2);
    expect(mockApi.get).toHaveBeenCalledWith('/api/properties/changes', {
      params: { include_deleted: true },
    });
    expect(await propertySync.pendingCount()).toBe(0);
  });

  it('aborts an in-flight pull on clearManagementData without writing or calling later resources', async () => {
    const { useAuthStore } = loadAuth();
    const { clearManagementData, ensureOwner, flushAll } = loadSync();
    const { propertyRepo, herdRepo } = loadStorage();

    useAuthStore.setState({
      user: { id: 'u1', email: 'u1@test.com', name: 'U1', isAdmin: false },
      token: 'tok',
    });
    await ensureOwner('u1');

    let resolvePropertiesPull!: (value: unknown) => void;
    mockApi.get.mockImplementation((path: string) => {
      if (path === '/api/properties/changes') {
        return new Promise((resolve) => {
          resolvePropertiesPull = resolve;
        });
      }
      return Promise.resolve(emptyPage());
    });

    const flushPromise = flushAll('boot');
    await new Promise((r) => setTimeout(r, 10));

    await clearManagementData();

    resolvePropertiesPull({
      items: [
        {
          id: 'stale-prop',
          owner_id: 'u1',
          iagro_id: null,
          iagro_producer_id: null,
          is_active: true,
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-02T00:00:00Z',
          deleted_at: null,
          is_deleted: false,
          name: 'Stale Property',
          state: 'MS',
          city: null,
          is_default: false,
        },
      ],
      next_cursor: null,
      has_more: false,
      limit: 50,
      server_time: '2026-01-02T00:00:00Z',
    });

    const summary = await flushPromise;
    expect(summary.interrupted).toBe(true);
    expect(await propertyRepo.list()).toEqual([]);
    expect(await herdRepo.list()).toEqual([]);
    expect(mockApi.get.mock.calls.map((c) => c[0])).toEqual(['/api/properties/changes']);
  });

  it('aborts mid-page writes if clearManagementData runs during item processing', async () => {
    const { useAuthStore } = loadAuth();
    const { clearManagementData, ensureOwner, flushAll } = loadSync();
    const { propertyRepo } = loadStorage();

    useAuthStore.setState({
      user: { id: 'u1', email: 'u1@test.com', name: 'U1', isAdmin: false },
      token: 'tok',
    });
    await ensureOwner('u1');

    mockApi.get.mockImplementationOnce(async () => ({
      items: [
        {
          id: 'p1',
          owner_id: 'u1',
          iagro_id: null,
          iagro_producer_id: null,
          is_active: true,
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-02T00:00:00Z',
          deleted_at: null,
          is_deleted: false,
          name: 'P1',
          state: 'MS',
          city: null,
          is_default: false,
        },
        {
          id: 'p2',
          owner_id: 'u1',
          iagro_id: null,
          iagro_producer_id: null,
          is_active: true,
          created_at: '2026-01-01T00:00:00Z',
          updated_at: '2026-01-02T00:00:00Z',
          deleted_at: null,
          is_deleted: false,
          name: 'P2',
          state: 'MS',
          city: null,
          is_default: false,
        },
      ],
      next_cursor: null,
      has_more: false,
      limit: 50,
      server_time: '2026-01-02T00:00:00Z',
    }));

    const originalGetById = propertyRepo.getById.bind(propertyRepo);
    jest.spyOn(propertyRepo, 'getById').mockImplementationOnce(async (id) => {
      const result = await originalGetById(id);
      await clearManagementData();
      return result;
    });

    const summary = await flushAll('boot');

    expect(summary.interrupted).toBe(true);
    expect(await propertyRepo.list()).toEqual([]);
    expect(mockApi.get).toHaveBeenCalledTimes(1);
  });

  it('ensureOwner keeps data for same owner and clears for missing or different owner', async () => {
    const { ensureOwner } = loadSync();
    const { propertyRepo } = loadStorage();
    const storage = loadAsyncStorage();

    await propertyRepo.save({
      id: 'p-old',
      name: 'Old',
      state: null,
      city: null,
      isDefault: false,
      createdAt: 1000,
      updatedAt: 1000,
    });

    await ensureOwner('user-1');
    expect(await propertyRepo.list()).toEqual([]);
    expect(await storage.getItem('famachapp.management.owner')).toBe('user-1');

    await propertyRepo.save({
      id: 'p-u1',
      name: 'User 1 Farm',
      state: null,
      city: null,
      isDefault: false,
      createdAt: 1000,
      updatedAt: 1000,
    });

    await ensureOwner('user-1');
    expect((await propertyRepo.list()).map((p) => p.id)).toEqual(['p-u1']);

    await ensureOwner('user-2');
    expect(await propertyRepo.list()).toEqual([]);
    expect(await storage.getItem('famachapp.management.owner')).toBe('user-2');
  });
});
