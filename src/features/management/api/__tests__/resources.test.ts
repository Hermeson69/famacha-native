import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<typeof import('@react-native-async-storage/async-storage')>(
    '@react-native-async-storage/async-storage/jest/async-storage-mock'
  )
);

const mockApi = {
  get: jest.fn<(path: string, options?: unknown) => Promise<unknown>>(),
  put: jest.fn<(path: string, options?: unknown) => Promise<unknown>>(),
  delete: jest.fn<(path: string, options?: unknown) => Promise<unknown>>(),
};

jest.mock('@/core/auth', () => ({
  auth: {
    api: mockApi,
  },
}));

function loadApi() {
  return jest.requireActual<typeof import('../index')>('../index');
}

describe('management API resources and catalogs', () => {
  beforeEach(async () => {
    jest.resetModules();
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('calls PUT, DELETE, and GET /changes with expected paths, encoded ids, and query params', async () => {
    const { managementApi } = loadApi();

    mockApi.put.mockResolvedValueOnce({ id: 'id/1' });
    await managementApi.properties.upsert('id/1', {
      name: 'Fazenda',
      state: 'MS',
      city: null,
      is_default: false,
    });
    expect(mockApi.put).toHaveBeenCalledWith('/api/properties/id%2F1', {
      body: { name: 'Fazenda', state: 'MS', city: null, is_default: false },
    });

    mockApi.delete.mockResolvedValueOnce(undefined);
    await managementApi.weightEvents.remove('w 1');
    expect(mockApi.delete).toHaveBeenCalledWith('/api/weight-events/w%201');

    mockApi.get.mockResolvedValueOnce({
      items: [],
      next_cursor: null,
      has_more: false,
      limit: 50,
      server_time: '2026-01-01T00:00:00Z',
    });
    await managementApi.clinicalOccurrences.changes(null, null);
    expect(mockApi.get).toHaveBeenCalledWith('/api/clinical-occurrences/changes', {
      params: { include_deleted: true },
    });

    mockApi.get.mockResolvedValueOnce({
      items: [],
      next_cursor: null,
      has_more: false,
      limit: 50,
      server_time: '2026-01-02T00:00:00Z',
    });
    await managementApi.animalMovements.changes('2026-01-01T00:00:00Z', 'cur-2');
    expect(mockApi.get).toHaveBeenCalledWith('/api/animal-movements/changes', {
      params: {
        include_deleted: true,
        since: '2026-01-01T00:00:00Z',
        cursor: 'cur-2',
      },
    });
  });

  it('exposes all ten resource paths correctly', async () => {
    const { managementApi } = loadApi();
    mockApi.get.mockResolvedValue({
      items: [],
      next_cursor: null,
      has_more: false,
      limit: 50,
      server_time: '2026-01-01T00:00:00Z',
    });

    await managementApi.properties.changes(null, null);
    await managementApi.herds.changes(null, null);
    await managementApi.batches.changes(null, null);
    await managementApi.medicines.changes(null, null);
    await managementApi.animals.changes(null, null);
    await managementApi.verminoses.changes(null, null);
    await managementApi.weightEvents.changes(null, null);
    await managementApi.clinicalOccurrences.changes(null, null);
    await managementApi.animalMovements.changes(null, null);
    await managementApi.vaccines.changes(null, null);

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
  });

  it('falls back to seed species and empty races when AsyncStorage is empty or corrupted', async () => {
    const { SEED_SPECIES, SPECIE_SEED_IDS, readCachedRaces, readCachedSpecies } = loadApi();

    expect(await readCachedSpecies()).toEqual([...SEED_SPECIES]);
    expect(SPECIE_SEED_IDS).toEqual({
      ovino: 'f8a3cb9d-9b58-4ad3-8d67-242bd659f02f',
      caprino: '32d08186-ac3b-4774-97ac-2fe9f93cdb5c',
    });
    expect(await readCachedRaces()).toEqual([]);

    await AsyncStorage.setItem('famachapp.management.species', '{broken-json');
    await AsyncStorage.setItem('famachapp.management.races', JSON.stringify([{ bad: true }]));

    expect(await readCachedSpecies()).toEqual([...SEED_SPECIES]);
    expect(await readCachedRaces()).toEqual([]);

    await AsyncStorage.setItem('famachapp.management.species', JSON.stringify([{ id: '', code: 'ovino', name: 'X' }]));
    expect(await readCachedSpecies()).toEqual([...SEED_SPECIES]);
  });

  it('caches fetched species and races, ignoring empty species responses', async () => {
    const {
      clearCatalogs,
      readCachedRaces,
      readCachedSpecies,
      refreshRacesCatalog,
      refreshSpeciesCatalog,
      SEED_SPECIES,
    } = loadApi();

    mockApi.get.mockResolvedValueOnce([
      { id: 'sp-1', code: 'ovino', name: 'Ovino Custom' },
      { id: 'sp-2', code: 'bovino', name: 'Bovino' },
    ]);
    const species = await refreshSpeciesCatalog();
    expect(mockApi.get).toHaveBeenCalledWith('/api/species');
    expect(species).toEqual([
      { id: 'sp-1', code: 'ovino', name: 'Ovino Custom' },
      { id: 'sp-2', code: null, name: 'Bovino' },
    ]);
    expect(await readCachedSpecies()).toEqual(species);

    // Empty species response must NOT replace the cached copy
    mockApi.get.mockResolvedValueOnce([]);
    const afterEmpty = await refreshSpeciesCatalog();
    expect(afterEmpty).toEqual(species);
    expect(await readCachedSpecies()).toEqual(species);

    mockApi.get.mockResolvedValueOnce([
      { id: 'r-1', specie_id: 'sp-1', name: 'Dorper' },
    ]);
    const races = await refreshRacesCatalog();
    expect(mockApi.get).toHaveBeenCalledWith('/api/races');
    expect(races).toEqual([{ id: 'r-1', specieId: 'sp-1', name: 'Dorper' }]);
    expect(await readCachedRaces()).toEqual(races);

    await clearCatalogs();
    expect(await readCachedSpecies()).toEqual([...SEED_SPECIES]);
    expect(await readCachedRaces()).toEqual([]);
  });
});
