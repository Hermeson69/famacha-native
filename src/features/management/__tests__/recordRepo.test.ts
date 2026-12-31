import { afterAll, afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { PropertyRecord } from '../types';

jest.mock('expo-sqlite', () => jest.requireActual('../../../../jest/fakeSqlite'));

const fakeSqlite = jest.requireActual<{
  openDatabaseAsync: (name: string) => Promise<{
    execAsync: (sql: string) => Promise<void>;
    runAsync: (sql: string, ...args: unknown[]) => Promise<{ changes: number }>;
    getAllAsync: <T>(sql: string, ...args: unknown[]) => Promise<T[]>;
    getFirstAsync: <T>(sql: string, ...args: unknown[]) => Promise<T | null>;
    closeAsync: () => Promise<void>;
  }>;
  __resetSqlite: () => void;
  __cleanupSqlite: () => void;
}>('../../../../jest/fakeSqlite');

function makeProperty(overrides: Partial<PropertyRecord> = {}): PropertyRecord {
  return {
    id: 'prop-1',
    name: 'Fazenda Boa Vista',
    state: 'MS',
    city: 'Campo Grande',
    isDefault: false,
    createdAt: 1000,
    updatedAt: 1000,
    syncStatus: 'pending',
    ...overrides,
  };
}

function loadDatabase() {
  return jest.requireActual<typeof import('@/core/database')>('@/core/database');
}

function loadStorage() {
  return jest.requireActual<typeof import('../storage')>('../storage');
}

describe('createRecordRepo', () => {
  beforeEach(() => {
    jest.resetModules();
    fakeSqlite.__resetSqlite();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    fakeSqlite.__cleanupSqlite();
  });

  it('creates both analyses and management_records tables on a new database at version 3', async () => {
    const { getDatabase } = loadDatabase();
    const db = await getDatabase();

    const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    expect(versionRow?.user_version).toBe(3);

    const tables = await db.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('analyses', 'management_records') ORDER BY name"
    );
    expect(tables.map((t) => t.name)).toEqual(['analyses', 'management_records']);
  });

  it('upgrades a version 2 database to version 3 without losing any analyses', async () => {
    const rawDb = await fakeSqlite.openDatabaseAsync('famachapp.db');
    await rawDb.execAsync(`
      CREATE TABLE analyses (
        id TEXT PRIMARY KEY NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        payload TEXT NOT NULL
      );
      INSERT INTO analyses (id, created_at, updated_at, payload)
      VALUES ('sample-1', 100, 100, '{"id":"sample-1"}'), ('real-1', 200, 200, '{"id":"real-1"}');
      PRAGMA user_version = 2;
    `);
    await rawDb.closeAsync();

    const { getDatabase } = loadDatabase();
    const db = await getDatabase();

    const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    expect(versionRow?.user_version).toBe(3);

    const analyses = await db.getAllAsync<{ id: string }>(
      'SELECT id FROM analyses ORDER BY created_at ASC'
    );
    expect(analyses.map((a) => a.id)).toEqual(['sample-1', 'real-1']);
  });

  it('isolates resources that share the same record id', async () => {
    const { createRecordRepo } = loadStorage();
    const properties = createRecordRepo<PropertyRecord>('properties');
    const herds = createRecordRepo<{ id: string; updatedAt: number; name: string }>('herds');

    await properties.save(makeProperty({ id: 'shared-id', name: 'Fazenda A' }));
    await herds.save({ id: 'shared-id', updatedAt: 2000, name: 'Rebanho B' });

    expect((await properties.getById('shared-id'))?.name).toBe('Fazenda A');
    expect((await herds.getById('shared-id'))?.name).toBe('Rebanho B');

    await properties.remove('shared-id');
    expect(await properties.getById('shared-id')).toBeNull();
    expect((await herds.getById('shared-id'))?.name).toBe('Rebanho B');
  });

  it('lists records ordered by updatedAt descending', async () => {
    const { createRecordRepo } = loadStorage();
    const repo = createRecordRepo<PropertyRecord>('properties');

    await repo.save(makeProperty({ id: 'old', updatedAt: 1000 }));
    await repo.save(makeProperty({ id: 'newest', updatedAt: 3000 }));
    await repo.save(makeProperty({ id: 'middle', updatedAt: 2000 }));

    const listed = await repo.list();
    expect(listed.map((r) => r.id)).toEqual(['newest', 'middle', 'old']);
  });

  it('handles saveIf and removeIf with null, matching, stale, and missing timestamps', async () => {
    const { createRecordRepo } = loadStorage();
    const repo = createRecordRepo<PropertyRecord>('properties');

    // expected = null succeeds only when absent
    expect(await repo.saveIf(makeProperty({ id: 'p1', updatedAt: 1000, name: 'V1' }), null)).toBe(
      true
    );
    expect(await repo.saveIf(makeProperty({ id: 'p1', updatedAt: 2000, name: 'V2' }), null)).toBe(
      false
    );
    expect((await repo.getById('p1'))?.name).toBe('V1');

    // expected = matching succeeds; stale fails
    expect(await repo.saveIf(makeProperty({ id: 'p1', updatedAt: 2000, name: 'V2' }), 1000)).toBe(
      true
    );
    expect((await repo.getById('p1'))?.name).toBe('V2');

    expect(await repo.saveIf(makeProperty({ id: 'p1', updatedAt: 3000, name: 'V3' }), 1000)).toBe(
      false
    );
    expect((await repo.getById('p1'))?.name).toBe('V2');

    // expected = number on missing record fails
    expect(
      await repo.saveIf(makeProperty({ id: 'missing', updatedAt: 1000 }), 1000)
    ).toBe(false);

    // removeIf with stale or missing fails; matching succeeds
    expect(await repo.removeIf('p1', 1000)).toBe(false);
    expect(await repo.removeIf('missing', 2000)).toBe(false);
    expect(await repo.getById('p1')).not.toBeNull();

    expect(await repo.removeIf('p1', 2000)).toBe(true);
    expect(await repo.getById('p1')).toBeNull();
  });

  it('clears only its own resource rows', async () => {
    const { createRecordRepo } = loadStorage();
    const properties = createRecordRepo<PropertyRecord>('properties');
    const batches = createRecordRepo<{ id: string; updatedAt: number; name: string }>('batches');

    await properties.save(makeProperty({ id: 'p1' }));
    await batches.save({ id: 'b1', updatedAt: 1000, name: 'Lote 1' });

    await properties.clear();

    expect(await properties.list()).toEqual([]);
    expect((await batches.list()).map((b) => b.id)).toEqual(['b1']);
  });

  it('ignores corrupted rows (invalid JSON, missing id, non-numeric updatedAt) with dev warning', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { getDatabase } = loadDatabase();
    const { createRecordRepo } = loadStorage();
    const repo = createRecordRepo<PropertyRecord>('properties');

    await repo.save(makeProperty({ id: 'valid', updatedAt: 5000 }));

    const db = await getDatabase();
    await db.runAsync(
      'INSERT INTO management_records (resource, id, updated_at, payload) VALUES (?, ?, ?, ?)',
      ['properties', 'bad-json', 6000, '{not-json']
    );
    await db.runAsync(
      'INSERT INTO management_records (resource, id, updated_at, payload) VALUES (?, ?, ?, ?)',
      ['properties', 'no-id', 7000, JSON.stringify({ updatedAt: 7000 })]
    );
    await db.runAsync(
      'INSERT INTO management_records (resource, id, updated_at, payload) VALUES (?, ?, ?, ?)',
      ['properties', 'bad-updated', 8000, JSON.stringify({ id: 'bad-updated', updatedAt: 'nope' })]
    );

    const listed = await repo.list();
    expect(listed.map((r) => r.id)).toEqual(['valid']);
    expect(await repo.getById('bad-json')).toBeNull();
    expect(await repo.getById('no-id')).toBeNull();
    expect(await repo.getById('bad-updated')).toBeNull();
    expect(warnSpy).toHaveBeenCalled();
  });
});
