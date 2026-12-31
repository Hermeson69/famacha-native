import { getDatabase } from '@/core/database';

import type { ResourceName, SyncedRecord } from '../types';

export type RecordRepo<T extends SyncedRecord> = {
  list(): Promise<T[]>;
  getById(id: string): Promise<T | null>;
  save(record: T): Promise<void>;
  /** Writes only if the stored updatedAt is still `expected` (null: only if absent). */
  saveIf(record: T, expected: number | null): Promise<boolean>;
  remove(id: string): Promise<void>;
  removeIf(id: string, expected: number): Promise<boolean>;
  clear(): Promise<void>;
};

type RecordRow = {
  id: string;
  payload: string;
};

function isValidRecordShape(value: unknown): value is SyncedRecord {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.updatedAt === 'number' &&
    Number.isFinite(candidate.updatedAt)
  );
}

function parseRow<T extends SyncedRecord>(resource: ResourceName, row: RecordRow): T | null {
  try {
    const parsed: unknown = JSON.parse(row.payload);
    if (!isValidRecordShape(parsed)) {
      if (__DEV__) {
        console.warn(`Invalid ${resource} record payload for id "${row.id}"`);
      }
      return null;
    }
    return parsed as T;
  } catch (error) {
    if (__DEV__) {
      console.warn(`Failed to parse ${resource} record payload for id "${row.id}":`, error);
    }
    return null;
  }
}

/** Creates an SQLite-backed repository for a single management resource. */
export function createRecordRepo<T extends SyncedRecord>(
  resource: ResourceName
): RecordRepo<T> {
  return {
    async list(): Promise<T[]> {
      const db = await getDatabase();
      const rows = await db.getAllAsync<RecordRow>(
        'SELECT id, payload FROM management_records WHERE resource = ? ORDER BY updated_at DESC',
        [resource]
      );
      const records: T[] = [];
      for (const row of rows) {
        const parsed = parseRow<T>(resource, row);
        if (parsed) {
          records.push(parsed);
        }
      }
      return records;
    },

    async getById(id: string): Promise<T | null> {
      const db = await getDatabase();
      const row = await db.getFirstAsync<RecordRow>(
        'SELECT id, payload FROM management_records WHERE resource = ? AND id = ?',
        [resource, id]
      );
      if (!row) return null;
      return parseRow<T>(resource, row);
    },

    async save(record: T): Promise<void> {
      const db = await getDatabase();
      await db.runAsync(
        'INSERT OR REPLACE INTO management_records (resource, id, updated_at, payload) VALUES (?, ?, ?, ?)',
        [resource, record.id, record.updatedAt, JSON.stringify(record)]
      );
    },

    async saveIf(record: T, expected: number | null): Promise<boolean> {
      const db = await getDatabase();
      const serialized = JSON.stringify(record);
      if (expected === null) {
        const result = await db.runAsync(
          'INSERT OR IGNORE INTO management_records (resource, id, updated_at, payload) VALUES (?, ?, ?, ?)',
          [resource, record.id, record.updatedAt, serialized]
        );
        return result.changes > 0;
      }
      const result = await db.runAsync(
        'UPDATE management_records SET updated_at = ?, payload = ? WHERE resource = ? AND id = ? AND updated_at = ?',
        [record.updatedAt, serialized, resource, record.id, expected]
      );
      return result.changes > 0;
    },

    async remove(id: string): Promise<void> {
      const db = await getDatabase();
      await db.runAsync(
        'DELETE FROM management_records WHERE resource = ? AND id = ?',
        [resource, id]
      );
    },

    async removeIf(id: string, expected: number): Promise<boolean> {
      const db = await getDatabase();
      const result = await db.runAsync(
        'DELETE FROM management_records WHERE resource = ? AND id = ? AND updated_at = ?',
        [resource, id, expected]
      );
      return result.changes > 0;
    },

    async clear(): Promise<void> {
      const db = await getDatabase();
      await db.runAsync('DELETE FROM management_records WHERE resource = ?', [resource]);
    },
  };
}
