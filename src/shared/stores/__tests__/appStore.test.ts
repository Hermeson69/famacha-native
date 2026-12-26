import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockStorage = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockStorage.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      mockStorage.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      mockStorage.delete(key);
    }),
    clear: jest.fn(async () => {
      mockStorage.clear();
    }),
  },
}));

const STORAGE_KEY = 'famachapp.app';

async function loadAppStore() {
  const mod = jest.requireActual<typeof import('../appStore')>('../appStore');
  await mod.useAppStore.persist?.rehydrate();
  return mod;
}

describe('useAppStore', () => {
  beforeEach(() => {
    jest.resetModules();
    mockStorage.clear();
  });

  it('starts on comum by default', async () => {
    const { useAppStore } = await loadAppStore();

    expect(useAppStore.getState().userType).toBe('comum');
  });

  it('persists setUserType(analista) and reloads it in a fresh store', async () => {
    const { useAppStore } = await loadAppStore();

    useAppStore.getState().setUserType('analista');
    expect(useAppStore.getState().userType).toBe('analista');

    await Promise.resolve();
    const persistedRaw = mockStorage.get(STORAGE_KEY);
    expect(persistedRaw).toBeDefined();
    expect(JSON.parse(persistedRaw ?? '{}')).toEqual({
      state: { userType: 'analista' },
      version: 1,
    });

    jest.resetModules();
    const { useAppStore: reloadedStore } = await loadAppStore();
    expect(reloadedStore.getState().userType).toBe('analista');
  });

  it('falls back to comum when stored userType is unknown on current or older version', async () => {
    mockStorage.set(
      STORAGE_KEY,
      JSON.stringify({ state: { userType: 'veterinario' }, version: 1 })
    );

    const { useAppStore } = await loadAppStore();
    expect(useAppStore.getState().userType).toBe('comum');

    jest.resetModules();
    mockStorage.set(
      STORAGE_KEY,
      JSON.stringify({ state: { userType: 'desconhecido' }, version: 0 })
    );

    const { useAppStore: migratedStore } = await loadAppStore();
    expect(migratedStore.getState().userType).toBe('comum');
  });
});
