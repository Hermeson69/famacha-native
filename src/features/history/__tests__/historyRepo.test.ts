import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { NewAnalysisRecord } from '../types';

jest.mock('expo-sqlite', () => jest.requireActual('../../../../jest/fakeSqlite'));
jest.mock('expo-file-system', () => jest.requireActual('../../../../jest/fakeFileSystem'));

const fakeSqlite = jest.requireActual<{
  __resetSqlite: () => void;
  __cleanupSqlite: () => void;
}>('../../../../jest/fakeSqlite');

const fakeFs = jest.requireActual<{
  File: new (...uris: string[]) => {
    uri: string;
    name: string;
    exists: boolean;
    writeSync(content: string): void;
    text(): Promise<string>;
    bytes(): Promise<Uint8Array>;
    delete(): void;
  };
  __resetFileSystem: () => void;
  __setDocumentRoot: (nextRoot: string) => void;
  __setCopyFailure: (predicate: ((src: string, dst: string) => boolean) | null) => void;
  __listFiles: () => string[];
}>('../../../../jest/fakeFileSystem');

function makeNewRecord(overrides: Partial<NewAnalysisRecord> = {}): NewAnalysisRecord {
  return {
    id: 'rec-1',
    createdAt: 1735200000000,
    imageOriginalUri: null,
    imageCropUri: null,
    detection: {
      box: { x: 10, y: 20, width: 100, height: 80 },
      confidence: 0.91,
      label: 'ocular-mucosa',
    },
    classification: {
      recommendation: 'vermifugar',
      confidence: 0.94,
      rawClass: 'deworm',
      famachaScore: 4,
    },
    animalId: 'OV-104',
    species: 'ovino',
    vetScore: null,
    notes: 'Lote norte',
    ...overrides,
  };
}

function loadStorage() {
  return jest.requireActual<typeof import('../storage')>('../storage');
}

function loadPhotos() {
  return jest.requireActual<typeof import('../storage/photos')>('../storage/photos');
}

function loadDatabase() {
  return jest.requireActual<typeof import('@/core/database')>('@/core/database');
}

describe('HistoryRepo', () => {
  beforeEach(() => {
    jest.resetModules();
    fakeSqlite.__resetSqlite();
    fakeFs.__resetFileSystem();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    fakeSqlite.__cleanupSqlite();
  });

  it('saves and reads back a record, including after reopening the database', async () => {
    const orig = new fakeFs.File('file:///cache/cam-orig.jpg');
    const crop = new fakeFs.File('file:///cache/cam-crop.png');
    orig.writeSync('original-bytes');
    crop.writeSync('crop-bytes');

    const { HistoryRepo } = loadStorage();
    const { getDatabase } = loadDatabase();
    const saved = await HistoryRepo.save(
      makeNewRecord({
        imageOriginalUri: orig.uri,
        imageCropUri: crop.uri,
      })
    );

    expect(saved.updatedAt).toBe(saved.createdAt);
    expect(saved.imageOriginalUri).toBe('file:///documents/analyses/rec-1-original.jpg');
    expect(saved.imageCropUri).toBe('file:///documents/analyses/rec-1-crop.png');
    expect(await new fakeFs.File(saved.imageOriginalUri!).text()).toBe('original-bytes');
    expect(await new fakeFs.File(saved.imageCropUri!).text()).toBe('crop-bytes');

    const db = await getDatabase();
    await db.closeAsync();
    jest.resetModules();

    const { HistoryRepo: ReopenedRepo } = loadStorage();
    const found = await ReopenedRepo.getById('rec-1');
    expect(found).toEqual(saved);
  });

  it('keeps the record image intact when the cache source file is deleted', async () => {
    const orig = new fakeFs.File('file:///cache/temp-orig.jpg');
    const crop = new fakeFs.File('file:///cache/temp-crop.jpg');
    orig.writeSync('orig-data');
    crop.writeSync('crop-data');

    const { HistoryRepo } = loadStorage();
    const saved = await HistoryRepo.save(
      makeNewRecord({ imageOriginalUri: orig.uri, imageCropUri: crop.uri })
    );

    orig.delete();
    crop.delete();

    const found = await HistoryRepo.getById('rec-1');
    expect(found?.imageOriginalUri).toBe(saved.imageOriginalUri);
    expect(found?.imageCropUri).toBe(saved.imageCropUri);
    expect(new fakeFs.File(found!.imageOriginalUri!).exists).toBe(true);
    expect(await new fakeFs.File(found!.imageCropUri!).text()).toBe('crop-data');
  });

  it('updates photo URI prefix when document root changes while keeping the same file', async () => {
    const orig = new fakeFs.File('file:///cache/orig.jpg');
    orig.writeSync('persistent-photo');

    const { HistoryRepo } = loadStorage();
    await HistoryRepo.save(makeNewRecord({ imageOriginalUri: orig.uri }));

    fakeFs.__setDocumentRoot('file:///var/mobile/Containers/Data/Application/NEW-UUID/Documents');

    const found = await HistoryRepo.getById('rec-1');
    expect(found?.imageOriginalUri).toBe(
      'file:///var/mobile/Containers/Data/Application/NEW-UUID/Documents/analyses/rec-1-original.jpg'
    );
    expect(await new fakeFs.File(found!.imageOriginalUri!).text()).toBe('persistent-photo');
  });

  it('leaves no record and no copied file when copying the crop fails', async () => {
    const orig = new fakeFs.File('file:///cache/orig.jpg');
    const crop = new fakeFs.File('file:///cache/crop.jpg');
    orig.writeSync('orig-data');
    crop.writeSync('crop-data');

    fakeFs.__setCopyFailure((src) => src === crop.uri);

    const { HistoryRepo } = loadStorage();
    await expect(
      HistoryRepo.save(makeNewRecord({ imageOriginalUri: orig.uri, imageCropUri: crop.uri }))
    ).rejects.toThrow();

    expect(await HistoryRepo.list()).toEqual([]);
    expect(
      fakeFs.__listFiles().filter((uri) => uri.startsWith('file:///documents/'))
    ).toEqual([]);
  });

  it('rejects duplicate id and keeps the existing record photos intact', async () => {
    const orig1 = new fakeFs.File('file:///cache/orig1.jpg');
    const crop1 = new fakeFs.File('file:///cache/crop1.jpg');
    orig1.writeSync('first-orig');
    crop1.writeSync('first-crop');

    const orig2 = new fakeFs.File('file:///cache/orig2.jpg');
    const crop2 = new fakeFs.File('file:///cache/crop2.jpg');
    orig2.writeSync('second-orig');
    crop2.writeSync('second-crop');

    const { HistoryRepo } = loadStorage();
    const first = await HistoryRepo.save(
      makeNewRecord({ id: 'dup-id', imageOriginalUri: orig1.uri, imageCropUri: crop1.uri })
    );

    await expect(
      HistoryRepo.save(
        makeNewRecord({ id: 'dup-id', imageOriginalUri: orig2.uri, imageCropUri: crop2.uri })
      )
    ).rejects.toThrow();

    expect(await new fakeFs.File(first.imageOriginalUri!).text()).toBe('first-orig');
    expect(await new fakeFs.File(first.imageCropUri!).text()).toBe('first-crop');
  });

  it('removes only the old development samples when upgrading the database', async () => {
    const { HistoryRepo } = loadStorage();
    await HistoryRepo.save(makeNewRecord({ id: 'sample-1' }));
    await HistoryRepo.save(makeNewRecord({ id: 'sample-8' }));
    await HistoryRepo.save(makeNewRecord({ id: 'real' }));
    const db = await loadDatabase().getDatabase();
    await db.execAsync('PRAGMA user_version = 1;');

    jest.resetModules();

    const records = await loadStorage().HistoryRepo.list();
    expect(records.map((record) => record.id)).toEqual(['real']);
  });

  it('lists records newest first and skips rows with invalid JSON payload', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { HistoryRepo } = loadStorage();
    const { getDatabase } = loadDatabase();

    await HistoryRepo.save(makeNewRecord({ id: 'older', createdAt: 1000 }));
    await HistoryRepo.save(makeNewRecord({ id: 'newer', createdAt: 3000 }));
    await HistoryRepo.save(makeNewRecord({ id: 'middle', createdAt: 2000 }));

    const db = await getDatabase();
    await db.runAsync(
      'INSERT INTO analyses (id, created_at, updated_at, payload) VALUES (?, ?, ?, ?)',
      ['corrupted', 5000, 5000, '{invalid-json']
    );

    const listed = await HistoryRepo.list();
    expect(listed.map((r) => r.id)).toEqual(['newer', 'middle', 'older']);
    expect(warnSpy).toHaveBeenCalled();
  });

  it('skips rows with valid JSON but invalid schema fields without dropping valid rows', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { HistoryRepo } = loadStorage();
    const { getDatabase } = loadDatabase();

    await HistoryRepo.save(makeNewRecord({ id: 'valid-rec', createdAt: 1000 }));

    const db = await getDatabase();
    const basePayload = {
      id: 'bad',
      createdAt: 2000,
      updatedAt: 2000,
      imageOriginalFile: null,
      imageCropFile: null,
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
    };

    const invalidPayloads = [
      {
        ...basePayload,
        id: 'bad-rec',
        classification: { ...basePayload.classification, recommendation: 'talvez' },
      },
      {
        ...basePayload,
        id: 'bad-conf',
        classification: { ...basePayload.classification, confidence: null },
      },
      {
        ...basePayload,
        id: 'bad-raw',
        classification: { recommendation: 'vermifugar', confidence: 0.9 },
      },
      {
        ...basePayload,
        id: 'bad-det',
        detection: 'invalid-string',
      },
      {
        ...basePayload,
        id: 'bad-vet-high',
        vetScore: 6,
      },
      {
        ...basePayload,
        id: 'bad-vet-float',
        vetScore: 2.5,
      },
    ];

    for (const payload of invalidPayloads) {
      await db.runAsync(
        'INSERT INTO analyses (id, created_at, updated_at, payload) VALUES (?, ?, ?, ?)',
        [payload.id, payload.createdAt, payload.updatedAt, JSON.stringify(payload)]
      );
    }

    const listed = await HistoryRepo.list();
    expect(listed.map((r) => r.id)).toEqual(['valid-rec']);
    expect(warnSpy).toHaveBeenCalledTimes(invalidPayloads.length);
  });

  it('updates only patched fields and updatedAt, returning null for missing id', async () => {
    const { HistoryRepo } = loadStorage();
    const saved = await HistoryRepo.save(
      makeNewRecord({
        id: 'rec-edit',
        createdAt: 1000,
        animalId: 'OV-001',
        species: 'ovino',
        vetScore: null,
        notes: 'inicial',
      })
    );

    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(9000);
    const updated = await HistoryRepo.update('rec-edit', {
      animalId: 'CP-999',
      species: 'caprino',
    });
    nowSpy.mockRestore();

    expect(updated).toEqual({
      ...saved,
      animalId: 'CP-999',
      species: 'caprino',
      updatedAt: 9000,
    });
    expect(await HistoryRepo.getById('rec-edit')).toEqual(updated);
    expect(await HistoryRepo.update('missing-id', { animalId: 'X' })).toBeNull();
  });

  it('removes row and photos, ignoring missing files', async () => {
    const orig = new fakeFs.File('file:///cache/orig.jpg');
    const crop = new fakeFs.File('file:///cache/crop.jpg');
    orig.writeSync('orig');
    crop.writeSync('crop');

    const { HistoryRepo } = loadStorage();
    const saved = await HistoryRepo.save(
      makeNewRecord({ imageOriginalUri: orig.uri, imageCropUri: crop.uri })
    );

    // Delete crop beforehand to ensure missing file is not an error
    new fakeFs.File(saved.imageCropUri!).delete();

    await HistoryRepo.remove('rec-1');

    expect(await HistoryRepo.getById('rec-1')).toBeNull();
    expect(new fakeFs.File(saved.imageOriginalUri!).exists).toBe(false);
    expect(new fakeFs.File(saved.imageCropUri!).exists).toBe(false);
  });

  it('supports ids containing %, / and single quote', async () => {
    const orig = new fakeFs.File('file:///cache/photo');
    orig.writeSync('no-ext-photo');

    const { HistoryRepo } = loadStorage();
    const specialId = "rec%100/a'b";
    const saved = await HistoryRepo.save(
      makeNewRecord({ id: specialId, imageOriginalUri: orig.uri })
    );

    expect(saved.imageOriginalUri).toBeTruthy();
    expect(new fakeFs.File(saved.imageOriginalUri!).name).toBe(
      `${encodeURIComponent(specialId)}-original.jpg`
    );
    expect(await HistoryRepo.getById(specialId)).toEqual(saved);
    expect(await new fakeFs.File(saved.imageOriginalUri!).text()).toBe('no-ext-photo');

    await HistoryRepo.remove(specialId);
    expect(await HistoryRepo.getById(specialId)).toBeNull();
    expect(new fakeFs.File(saved.imageOriginalUri!).exists).toBe(false);
  });

  it('handles records with null photos', async () => {
    const { HistoryRepo } = loadStorage();
    const saved = await HistoryRepo.save(
      makeNewRecord({ id: 'no-photos', imageOriginalUri: null, imageCropUri: null })
    );

    expect(saved.imageOriginalUri).toBeNull();
    expect(saved.imageCropUri).toBeNull();
    expect(await HistoryRepo.getById('no-photos')).toEqual(saved);

    await HistoryRepo.remove('no-photos');
    expect(await HistoryRepo.getById('no-photos')).toBeNull();
  });

  it('returns null for missing photos in list, getById, and update without altering stored filenames, and warns once per file', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const orig = new fakeFs.File('file:///cache/orig.jpg');
    const crop = new fakeFs.File('file:///cache/crop.jpg');
    orig.writeSync('orig-bytes');
    crop.writeSync('crop-bytes');

    const { HistoryRepo } = loadStorage();
    const { getDatabase } = loadDatabase();
    const saved = await HistoryRepo.save(
      makeNewRecord({ id: 'missing-photo-rec', imageOriginalUri: orig.uri, imageCropUri: crop.uri })
    );

    expect(saved.imageOriginalUri).toBe('file:///documents/analyses/missing-photo-rec-original.jpg');
    expect(saved.imageCropUri).toBe('file:///documents/analyses/missing-photo-rec-crop.jpg');
    expect(warnSpy).not.toHaveBeenCalled();

    // Delete only the crop file first
    new fakeFs.File(saved.imageCropUri!).delete();

    const listed = await HistoryRepo.list();
    expect(listed).toHaveLength(1);
    expect(listed[0].imageOriginalUri).toBe(saved.imageOriginalUri);
    expect(listed[0].imageCropUri).toBeNull();

    const found = await HistoryRepo.getById('missing-photo-rec');
    expect(found?.imageOriginalUri).toBe(saved.imageOriginalUri);
    expect(found?.imageCropUri).toBeNull();

    const updated = await HistoryRepo.update('missing-photo-rec', { notes: 'atualizada' });
    expect(updated?.imageOriginalUri).toBe(saved.imageOriginalUri);
    expect(updated?.imageCropUri).toBeNull();

    // Warning emitted once for the missing crop file, containing its searched path
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(String(warnSpy.mock.calls[0]?.[0])).toContain(saved.imageCropUri!);

    // Delete original as well and read again
    new fakeFs.File(saved.imageOriginalUri!).delete();
    const foundBothMissing = await HistoryRepo.getById('missing-photo-rec');
    expect(foundBothMissing?.imageOriginalUri).toBeNull();
    expect(foundBothMissing?.imageCropUri).toBeNull();

    expect(warnSpy).toHaveBeenCalledTimes(2);
    expect(String(warnSpy.mock.calls[1]?.[0])).toContain(saved.imageOriginalUri!);

    // Stored filenames in SQLite remain unchanged
    const db = await getDatabase();
    const row = await db.getFirstAsync<{ payload: string }>(
      'SELECT payload FROM analyses WHERE id = ?',
      ['missing-photo-rec']
    );
    const stored = JSON.parse(row!.payload) as {
      imageOriginalFile: string | null;
      imageCropFile: string | null;
    };
    expect(stored.imageOriginalFile).toBe('missing-photo-rec-original.jpg');
    expect(stored.imageCropFile).toBe('missing-photo-rec-crop.jpg');

    // Recreating the file makes the URI appear again
    new fakeFs.File(saved.imageCropUri!).writeSync('restored-crop');
    const restored = await HistoryRepo.getById('missing-photo-rec');
    expect(restored?.imageOriginalUri).toBeNull();
    expect(restored?.imageCropUri).toBe(saved.imageCropUri);
  });

  it('opens legacy payloads stored without linkedAnimalId and preserves/updates linkedAnimalId via patch', async () => {
    const { HistoryRepo } = loadStorage();
    const { getDatabase } = loadDatabase();
    const db = await getDatabase();

    const legacyPayload = {
      id: 'legacy-1',
      createdAt: 1000,
      updatedAt: 1000,
      imageOriginalFile: null,
      imageCropFile: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.9,
        rawClass: 'deworm',
      },
      animalId: 'OV-1',
      species: 'ovino',
      vetScore: null,
      notes: 'antiga',
    };
    await db.runAsync(
      'INSERT INTO analyses (id, created_at, updated_at, payload) VALUES (?, ?, ?, ?)',
      ['legacy-1', 1000, 1000, JSON.stringify(legacyPayload)]
    );

    const opened = await HistoryRepo.getById('legacy-1');
    expect(opened).not.toBeNull();
    expect(opened?.linkedAnimalId).toBeUndefined();

    await HistoryRepo.save(
      makeNewRecord({ id: 'linked-1', linkedAnimalId: 'animal-1', notes: 'inicial' })
    );
    const afterNoteEdit = await HistoryRepo.update('linked-1', { notes: 'editada' });
    expect(afterNoteEdit?.linkedAnimalId).toBe('animal-1');
    expect((await HistoryRepo.getById('linked-1'))?.linkedAnimalId).toBe('animal-1');

    const unlinked = await HistoryRepo.update('linked-1', { linkedAnimalId: null });
    expect(unlinked?.linkedAnimalId).toBeNull();
    expect((await HistoryRepo.getById('linked-1'))?.linkedAnimalId).toBeNull();
  });

  it('defaults legacy payloads to syncStatus pending and ownerId null, and rejects invalid sync field types', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { HistoryRepo } = loadStorage();
    const { getDatabase } = loadDatabase();
    const db = await getDatabase();

    const baseLegacy = {
      id: 'legacy-sync',
      createdAt: 1000,
      updatedAt: 1000,
      imageOriginalFile: null,
      imageCropFile: null,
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
    };

    await db.runAsync(
      'INSERT INTO analyses (id, created_at, updated_at, payload) VALUES (?, ?, ?, ?)',
      ['legacy-sync', 1000, 1000, JSON.stringify(baseLegacy)]
    );

    const invalidSyncPayloads = [
      { ...baseLegacy, id: 'bad-sync-status', syncStatus: 'broken' },
      { ...baseLegacy, id: 'bad-synced-at', syncedAt: 'nope' },
      { ...baseLegacy, id: 'bad-sync-error', syncError: 123 },
      { ...baseLegacy, id: 'bad-owner-id', ownerId: 42 },
      { ...baseLegacy, id: 'bad-orig-key', imageOriginalKey: 99 },
      { ...baseLegacy, id: 'bad-crop-key', imageCropKey: null },
    ];

    for (const payload of invalidSyncPayloads) {
      await db.runAsync(
        'INSERT INTO analyses (id, created_at, updated_at, payload) VALUES (?, ?, ?, ?)',
        [payload.id, payload.createdAt, payload.updatedAt, JSON.stringify(payload)]
      );
    }

    const listed = await HistoryRepo.list();
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({
      id: 'legacy-sync',
      syncStatus: 'pending',
      ownerId: null,
    });
    expect(warnSpy).toHaveBeenCalledTimes(invalidSyncPayloads.length);
  });

  it('update marks pending, clears syncError, always increases updatedAt, and preserves server/sync fields', async () => {
    const { HistoryRepo, analysisRecordRepo } = loadStorage();
    await analysisRecordRepo.save({
      id: 'rec-synced',
      createdAt: 1000,
      updatedAt: 5000,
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
      notes: 'original',
      syncStatus: 'failed',
      syncedAt: 4000,
      syncError: 'Erro anterior',
      ownerId: 'u1',
      imageOriginalKey: 'k-orig',
      imageCropKey: 'k-crop',
      serverMetrics: { model: 'v2' },
    });

    const nowSpy = jest.spyOn(Date, 'now').mockReturnValue(2000);
    const updated = await HistoryRepo.update('rec-synced', { notes: 'editado' });
    nowSpy.mockRestore();

    expect(updated).toMatchObject({
      id: 'rec-synced',
      updatedAt: 5001,
      notes: 'editado',
      syncStatus: 'pending',
      syncedAt: 4000,
      ownerId: 'u1',
      imageOriginalKey: 'k-orig',
      imageCropKey: 'k-crop',
      serverMetrics: { model: 'v2' },
    });
    expect(updated?.syncError).toBeUndefined();
  });

  it('saveIf rejects stale updatedAt, preserves photo filenames after attachPhoto, and keeps queued writes consistent', async () => {
    const { HistoryRepo } = loadStorage();
    const saved = await HistoryRepo.save(
      makeNewRecord({
        id: 'rec-if',
        createdAt: 1000,
        ownerId: 'u1',
        syncStatus: 'synced',
        syncedAt: 1000,
      })
    );

    const stale = await HistoryRepo.saveIf({ ...saved, notes: 'velha', updatedAt: 2000 }, 999);
    expect(stale).toBe(false);

    // Attach photo without changing updatedAt
    const photoFile = new fakeFs.File('file:///documents/analyses/rec-if-crop.jpg');
    photoFile.writeSync('crop-bytes');
    expect(await HistoryRepo.attachPhoto('missing', 'crop', 'x.jpg')).toBe(false);
    expect(await HistoryRepo.attachPhoto('rec-if', 'crop', 'rec-if-crop.jpg')).toBe(true);
    expect((await HistoryRepo.getById('rec-if'))?.updatedAt).toBe(1000);

    // Concurrent attachPhoto + saveIf + update serialize cleanly and keep the photo filename
    const [saveIfOk, updated] = await Promise.all([
      HistoryRepo.saveIf(
        {
          ...saved,
          imageOriginalUri: 'file:///cache/should-ignore.jpg',
          imageCropUri: null,
          imageCropKey: 'key-crop-1',
          updatedAt: 2000,
        },
        1000
      ),
      HistoryRepo.update('rec-if', { notes: 'concorrente' }),
    ]);

    expect(saveIfOk).toBe(true);
    expect(updated).toMatchObject({
      id: 'rec-if',
      imageCropKey: 'key-crop-1',
      imageCropUri: 'file:///documents/analyses/rec-if-crop.jpg',
      notes: 'concorrente',
      syncStatus: 'pending',
    });
    expect(updated!.updatedAt).toBeGreaterThan(2000);
  });

  it('removeForeign keeps unowned records, adoptUnowned claims them, and removeIf/clear delete rows and photos', async () => {
    const { HistoryRepo } = loadStorage();

    const makeTempPhoto = (name: string) => {
      const f = new fakeFs.File(`file:///cache/${name}.jpg`);
      f.writeSync(`bytes-${name}`);
      return f.uri;
    };

    const mine = await HistoryRepo.save(
      makeNewRecord({
        id: 'mine',
        ownerId: 'u1',
        imageOriginalUri: makeTempPhoto('mine'),
      })
    );
    const unowned = await HistoryRepo.save(
      makeNewRecord({
        id: 'unowned',
        ownerId: null,
        imageOriginalUri: makeTempPhoto('unowned'),
      })
    );
    const foreign = await HistoryRepo.save(
      makeNewRecord({
        id: 'foreign',
        ownerId: 'u2',
        imageOriginalUri: makeTempPhoto('foreign'),
      })
    );

    await HistoryRepo.removeForeign('u1');
    expect((await HistoryRepo.list()).map((r) => r.id).sort()).toEqual(['mine', 'unowned']);
    expect(new fakeFs.File(foreign.imageOriginalUri!).exists).toBe(false);
    expect(new fakeFs.File(mine.imageOriginalUri!).exists).toBe(true);
    expect(new fakeFs.File(unowned.imageOriginalUri!).exists).toBe(true);

    await HistoryRepo.adoptUnowned('u1');
    expect((await HistoryRepo.getById('unowned'))?.ownerId).toBe('u1');

    expect(await HistoryRepo.removeIf('mine', 999999)).toBe(false);
    expect(new fakeFs.File(mine.imageOriginalUri!).exists).toBe(true);
    expect(await HistoryRepo.removeIf('mine', mine.updatedAt)).toBe(true);
    expect(new fakeFs.File(mine.imageOriginalUri!).exists).toBe(false);

    await HistoryRepo.clear();
    expect(await HistoryRepo.list()).toEqual([]);
    expect(new fakeFs.File(unowned.imageOriginalUri!).exists).toBe(false);
  });

  it('savePhotoBytes detects PNG and JPEG bytes and writes atomically via temp file', async () => {
    const { savePhotoBytes } = loadPhotos();

    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
    const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);

    const pngName = await savePhotoBytes(pngBytes, 'ana-1-original');
    const jpgName = await savePhotoBytes(jpgBytes, 'ana-1-crop');

    expect(pngName).toBe('ana-1-original.png');
    expect(jpgName).toBe('ana-1-crop.jpg');
    expect(
      await new fakeFs.File('file:///documents/analyses/ana-1-original.png').bytes()
    ).toEqual(pngBytes);
    expect(
      await new fakeFs.File('file:///documents/analyses/ana-1-crop.jpg').bytes()
    ).toEqual(jpgBytes);
  });
});
