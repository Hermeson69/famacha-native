import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('expo-sqlite', () => jest.requireActual('../../../../../jest/fakeSqlite'));
jest.mock('expo-file-system', () => jest.requireActual('../../../../../jest/fakeFileSystem'));

const mockApi = {
  get: jest.fn<(path: string, options?: unknown) => Promise<unknown>>(),
  put: jest.fn<(path: string, options?: unknown) => Promise<unknown>>(),
  delete: jest.fn<(path: string, options?: unknown) => Promise<unknown>>(),
  upload: jest.fn<
    (path: string, body: FormData, method?: string, options?: unknown) => Promise<unknown>
  >(),
  arrayBuffer: jest.fn<(path: string, options?: unknown) => Promise<ArrayBuffer>>(),
};

jest.mock('@/core/auth', () => ({
  auth: {
    api: mockApi,
  },
}));

const fakeSqlite = jest.requireActual<{
  __resetSqlite: () => void;
  __cleanupSqlite: () => void;
}>('../../../../../jest/fakeSqlite');

const fakeFs = jest.requireActual<{
  File: new (...uris: string[]) => {
    uri: string;
    exists: boolean;
    bytes(): Promise<Uint8Array>;
  };
  __resetFileSystem: () => void;
}>('../../../../../jest/fakeFileSystem');

function loadDeps() {
  return {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    storage: require('../../storage/historyRepo') as typeof import('../../storage/historyRepo'),
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    photoDownload: require('../photoDownload') as typeof import('../photoDownload'),
  };
}

describe('downloadMissingPhotos', () => {
  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    fakeSqlite.__resetSqlite();
    fakeFs.__resetFileSystem();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    fakeSqlite.__cleanupSqlite();
  });

  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
  const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);

  async function seedSynced(
    storage: typeof import('../../storage/historyRepo'),
    id: string,
    keys: { original?: string; crop?: string }
  ) {
    await storage.analysisRecordRepo.save({
      id,
      createdAt: 1000,
      updatedAt: 1000,
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.9,
        rawClass: 'deworm',
      },
      animalId: 'OV-1',
      species: 'ovino',
      vetScore: null,
      notes: '',
      syncStatus: 'synced',
      syncedAt: 1000,
      ownerId: 'u1',
      ...(keys.original ? { imageOriginalKey: keys.original } : {}),
      ...(keys.crop ? { imageCropKey: keys.crop } : {}),
    });
  }

  it('downloads missing photos sequentially, continues past failures, and skips already downloaded files', async () => {
    const { storage, photoDownload } = loadDeps();
    await seedSynced(storage, 'a1', { original: 'k-o1', crop: 'k-c1' });
    await seedSynced(storage, 'a2', { original: 'k-o2' });

    mockApi.arrayBuffer.mockImplementation(async (path: string) => {
      if (path === '/api/analyses/a1/images/original') {
        throw new Error('temporary network error');
      }
      if (path === '/api/analyses/a1/images/crop') {
        return jpgBytes.buffer.slice(0);
      }
      return pngBytes.buffer.slice(0);
    });

    const changed = await photoDownload.downloadMissingPhotos(() => true);
    expect(changed).toBe(true);

    const a1 = await storage.HistoryRepo.getById('a1');
    const a2 = await storage.HistoryRepo.getById('a2');
    expect(a1?.imageOriginalUri).toBeNull();
    expect(a1?.imageCropUri).toBe('file:///documents/analyses/a1-crop.jpg');
    expect(a2?.imageOriginalUri).toBe('file:///documents/analyses/a2-original.png');

    // Second pass retries only a1 original
    mockApi.arrayBuffer.mockClear();
    mockApi.arrayBuffer.mockResolvedValueOnce(pngBytes.buffer.slice(0));
    expect(await photoDownload.downloadMissingPhotos(() => true)).toBe(true);
    expect(mockApi.arrayBuffer).toHaveBeenCalledTimes(1);
    expect(mockApi.arrayBuffer).toHaveBeenCalledWith('/api/analyses/a1/images/original');
  });

  it('stops when session stops being current and deletes downloaded file if attachPhoto returns false', async () => {
    const { storage, photoDownload } = loadDeps();
    await seedSynced(storage, 'a1', { original: 'k-o1', crop: 'k-c1' });
    await seedSynced(storage, 'a2', { original: 'k-o2' });

    let current = true;
    mockApi.arrayBuffer.mockImplementation(async (path: string) => {
      if (path === '/api/analyses/a1/images/original') {
        // Delete record while download is in progress -> attachPhoto returns false
        await storage.HistoryRepo.remove('a1');
        return pngBytes.buffer.slice(0);
      }
      if (path === '/api/analyses/a2/images/original') {
        current = false;
        return jpgBytes.buffer.slice(0);
      }
      return jpgBytes.buffer.slice(0);
    });

    const changed = await photoDownload.downloadMissingPhotos(() => current);
    expect(changed).toBe(false);
    expect(new fakeFs.File('file:///documents/analyses/a1-original.png').exists).toBe(false);
    expect(new fakeFs.File('file:///documents/analyses/a2-original.jpg').exists).toBe(false);
    expect(mockApi.arrayBuffer).not.toHaveBeenCalledWith('/api/analyses/a1/images/crop');
  });

  it('runs only one download pass at a time for concurrent callers', async () => {
    const { storage, photoDownload } = loadDeps();
    await seedSynced(storage, 'a1', { crop: 'k-c1' });

    let resolveBuf!: (buf: ArrayBuffer) => void;
    mockApi.arrayBuffer.mockImplementationOnce(
      () =>
        new Promise<ArrayBuffer>((resolve) => {
          resolveBuf = resolve;
        })
    );

    const p1 = photoDownload.downloadMissingPhotos(() => true);
    const p2 = photoDownload.downloadMissingPhotos(() => true);
    await new Promise((r) => setTimeout(r, 10));
    expect(mockApi.arrayBuffer).toHaveBeenCalledTimes(1);

    resolveBuf(jpgBytes.buffer.slice(0));
    await expect(Promise.all([p1, p2])).resolves.toEqual([true, true]);
  });
});
