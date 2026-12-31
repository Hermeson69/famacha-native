import type { ResourceName, SyncedRecord } from '../types';
import type { RecordRepo } from './recordRepo';

const storeByResource = new Map<ResourceName, Map<string, SyncedRecord>>();

function getResourceMap(resource: ResourceName): Map<string, SyncedRecord> {
  let map = storeByResource.get(resource);
  if (!map) {
    map = new Map<string, SyncedRecord>();
    storeByResource.set(resource, map);
  }
  return map;
}

function cloneRecord<T extends SyncedRecord>(record: T): T {
  return { ...record };
}

/** In-memory repository fallback for web (expo-sqlite on web requires custom Metro setup). */
export function createRecordRepo<T extends SyncedRecord>(
  resource: ResourceName
): RecordRepo<T> {
  return {
    async list(): Promise<T[]> {
      const map = getResourceMap(resource);
      return Array.from(map.values())
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((record) => cloneRecord(record as T));
    },

    async getById(id: string): Promise<T | null> {
      const existing = getResourceMap(resource).get(id);
      return existing ? cloneRecord(existing as T) : null;
    },

    async save(record: T): Promise<void> {
      getResourceMap(resource).set(record.id, cloneRecord(record));
    },

    async saveIf(record: T, expected: number | null): Promise<boolean> {
      const map = getResourceMap(resource);
      const existing = map.get(record.id);
      if (expected === null) {
        if (existing) return false;
        map.set(record.id, cloneRecord(record));
        return true;
      }
      if (!existing || existing.updatedAt !== expected) {
        return false;
      }
      map.set(record.id, cloneRecord(record));
      return true;
    },

    async remove(id: string): Promise<void> {
      getResourceMap(resource).delete(id);
    },

    async removeIf(id: string, expected: number): Promise<boolean> {
      const map = getResourceMap(resource);
      const existing = map.get(id);
      if (!existing || existing.updatedAt !== expected) {
        return false;
      }
      map.delete(id);
      return true;
    },

    async clear(): Promise<void> {
      getResourceMap(resource).clear();
    },
  };
}
