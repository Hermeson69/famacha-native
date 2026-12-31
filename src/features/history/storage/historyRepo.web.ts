import type { AnalysisPatch, AnalysisRecord, NewAnalysisRecord } from '../types';
import type { RecordRepo } from '@/features/management/storage/recordRepo';

const records = new Map<string, AnalysisRecord>();
let writeQueue: Promise<void> = Promise.resolve();

function runSerialized<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function cloneRecord(record: AnalysisRecord): AnalysisRecord {
  return {
    ...record,
    detection: record.detection
      ? { ...record.detection, box: { ...record.detection.box } }
      : null,
    classification: { ...record.classification },
  };
}

/** In-memory repository fallback for web (expo-sqlite on web requires custom Metro setup). */
export const HistoryRepo = {
  async list(): Promise<AnalysisRecord[]> {
    return Array.from(records.values())
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(cloneRecord);
  },

  async getById(id: string): Promise<AnalysisRecord | null> {
    const existing = records.get(id);
    return existing ? cloneRecord(existing) : null;
  },

  async save(record: NewAnalysisRecord): Promise<AnalysisRecord> {
    return runSerialized(async () => {
      if (records.has(record.id)) {
        throw new Error(`Analysis record "${record.id}" already exists.`);
      }
      const saved: AnalysisRecord = {
        ...record,
        syncStatus: record.syncStatus ?? 'pending',
        ownerId: record.ownerId ?? null,
        updatedAt: record.createdAt,
        detection: record.detection
          ? { ...record.detection, box: { ...record.detection.box } }
          : null,
        classification: { ...record.classification },
      };
      records.set(saved.id, saved);
      return cloneRecord(saved);
    });
  },

  async saveIf(record: AnalysisRecord, expected: number | null): Promise<boolean> {
    return runSerialized(async () => {
      const existing = records.get(record.id);
      if (expected === null) {
        if (existing) return false;
        records.set(
          record.id,
          cloneRecord({
            ...record,
            imageOriginalUri: null,
            imageCropUri: null,
          })
        );
        return true;
      }

      if (!existing || existing.updatedAt !== expected) {
        return false;
      }

      records.set(
        record.id,
        cloneRecord({
          ...record,
          imageOriginalUri: existing.imageOriginalUri,
          imageCropUri: existing.imageCropUri,
        })
      );
      return true;
    });
  },

  async attachPhoto(
    id: string,
    slot: 'original' | 'crop',
    fileName: string
  ): Promise<boolean> {
    return runSerialized(async () => {
      const existing = records.get(id);
      if (!existing) return false;

      records.set(id, {
        ...existing,
        ...(slot === 'original'
          ? { imageOriginalUri: fileName }
          : { imageCropUri: fileName }),
      });
      return true;
    });
  },

  async update(id: string, patch: AnalysisPatch): Promise<AnalysisRecord | null> {
    return runSerialized(async () => {
      const existing = records.get(id);
      if (!existing) return null;

      const updatedAt = Math.max(Date.now(), existing.updatedAt + 1);
      const { syncError: _clearedError, ...base } = existing;
      const updated: AnalysisRecord = {
        ...base,
        ...(patch.animalId !== undefined ? { animalId: patch.animalId } : {}),
        ...(patch.linkedAnimalId !== undefined
          ? { linkedAnimalId: patch.linkedAnimalId }
          : {}),
        ...(patch.species !== undefined ? { species: patch.species } : {}),
        ...(patch.vetScore !== undefined ? { vetScore: patch.vetScore } : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
        syncStatus: 'pending',
        ownerId: base.ownerId ?? null,
        updatedAt,
      };
      records.set(id, updated);
      return cloneRecord(updated);
    });
  },

  async remove(id: string): Promise<void> {
    return runSerialized(async () => {
      records.delete(id);
    });
  },

  async removeIf(id: string, expected: number): Promise<boolean> {
    return runSerialized(async () => {
      const existing = records.get(id);
      if (!existing || existing.updatedAt !== expected) return false;
      records.delete(id);
      return true;
    });
  },

  async clear(): Promise<void> {
    return runSerialized(async () => {
      records.clear();
    });
  },

  async adoptUnowned(accountId: string): Promise<void> {
    return runSerialized(async () => {
      for (const [id, record] of records.entries()) {
        if ((record.ownerId ?? null) === null) {
          records.set(id, { ...record, ownerId: accountId });
        }
      }
    });
  },

  async removeForeign(accountId: string): Promise<void> {
    return runSerialized(async () => {
      for (const [id, record] of records.entries()) {
        if (record.ownerId !== null && record.ownerId !== accountId) {
          records.delete(id);
        }
      }
    });
  },
};

/** RecordRepo adapter mirroring the native SQLite history repository. */
export const analysisRecordRepo: RecordRepo<AnalysisRecord> = {
  list: () => HistoryRepo.list(),
  getById: (id) => HistoryRepo.getById(id),
  save: (record) =>
    runSerialized(async () => {
      const existing = records.get(record.id);
      records.set(
        record.id,
        cloneRecord({
          ...record,
          imageOriginalUri: existing ? existing.imageOriginalUri : null,
          imageCropUri: existing ? existing.imageCropUri : null,
        })
      );
    }),
  saveIf: (record, expected) => HistoryRepo.saveIf(record, expected),
  remove: (id) => HistoryRepo.remove(id),
  removeIf: (id, expected) => HistoryRepo.removeIf(id, expected),
  clear: () => HistoryRepo.clear(),
};
