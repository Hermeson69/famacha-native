import type {
  AnalysisPatch,
  AnalysisRecord,
  HistorySyncStatus,
  NewAnalysisRecord,
  VetScore,
} from '../types';
import type { RecordRepo } from '@/features/management/storage/recordRepo';
import { getDatabase } from '@/core/database';
import {
  deletePhoto,
  deletePhotosDirectory,
  existingPhotoUri,
  importPhoto,
} from './photos';

type AnalysisRow = {
  id: string;
  created_at: number;
  updated_at: number;
  payload: string;
};

type StoredPayload = Omit<
  AnalysisRecord,
  'imageOriginalUri' | 'imageCropUri' | 'syncStatus' | 'ownerId'
> & {
  imageOriginalFile: string | null;
  imageCropFile: string | null;
  syncStatus?: HistorySyncStatus;
  ownerId?: string | null;
};

let writeQueue: Promise<void> = Promise.resolve();

function runSerialized<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isValidVetScore(value: unknown): value is VetScore {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 5
  );
}

function isValidSyncStatus(value: unknown): value is HistorySyncStatus {
  return value === 'pending' || value === 'synced' || value === 'failed';
}

function isStoredPayload(value: unknown): value is StoredPayload {
  if (!isRecordObject(value)) return false;
  if (!isRecordObject(value.classification)) return false;

  const { recommendation, confidence, rawClass, famachaScore } =
    value.classification;
  const validClassification =
    (recommendation === 'vermifugar' || recommendation === 'nao_vermifugar') &&
    typeof confidence === 'number' &&
    Number.isFinite(confidence) &&
    typeof rawClass === 'string' &&
    (famachaScore === undefined || isValidVetScore(famachaScore));

  return (
    validClassification &&
    typeof value.id === 'string' &&
    typeof value.createdAt === 'number' &&
    typeof value.updatedAt === 'number' &&
    (typeof value.imageOriginalFile === 'string' ||
      value.imageOriginalFile === null) &&
    (typeof value.imageCropFile === 'string' || value.imageCropFile === null) &&
    (value.detection === null || isRecordObject(value.detection)) &&
    typeof value.animalId === 'string' &&
    (value.linkedAnimalId === undefined ||
      value.linkedAnimalId === null ||
      typeof value.linkedAnimalId === 'string') &&
    (value.species === 'ovino' || value.species === 'caprino') &&
    (value.vetScore === null || isValidVetScore(value.vetScore)) &&
    typeof value.notes === 'string' &&
    (value.syncStatus === undefined || isValidSyncStatus(value.syncStatus)) &&
    (value.syncedAt === undefined ||
      (typeof value.syncedAt === 'number' && Number.isFinite(value.syncedAt))) &&
    (value.syncError === undefined || typeof value.syncError === 'string') &&
    (value.ownerId === undefined ||
      value.ownerId === null ||
      typeof value.ownerId === 'string') &&
    (value.imageOriginalKey === undefined ||
      typeof value.imageOriginalKey === 'string') &&
    (value.imageCropKey === undefined || typeof value.imageCropKey === 'string')
  );
}

function parseStoredPayload(row: AnalysisRow): StoredPayload | null {
  try {
    const parsed: unknown = JSON.parse(row.payload);
    if (!isStoredPayload(parsed)) {
      if (__DEV__) {
        console.warn(`Invalid analysis payload for id "${row.id}"`);
      }
      return null;
    }
    return parsed;
  } catch (error) {
    if (__DEV__) {
      console.warn(`Failed to parse analysis payload for id "${row.id}":`, error);
    }
    return null;
  }
}

function toRecord(payload: StoredPayload): AnalysisRecord {
  const { imageOriginalFile, imageCropFile, syncStatus, ownerId, ...rest } = payload;
  return {
    ...rest,
    syncStatus: syncStatus ?? 'pending',
    ownerId: ownerId ?? null,
    imageOriginalUri: imageOriginalFile ? existingPhotoUri(imageOriginalFile) : null,
    imageCropUri: imageCropFile ? existingPhotoUri(imageCropFile) : null,
  };
}

function toPayload(
  record: NewAnalysisRecord | AnalysisRecord,
  updatedAt: number,
  imageOriginalFile: string | null,
  imageCropFile: string | null
): StoredPayload {
  const {
    imageOriginalUri: _orig,
    imageCropUri: _crop,
    syncStatus,
    ownerId,
    ...rest
  } = record;
  return {
    ...rest,
    updatedAt,
    syncStatus: syncStatus ?? 'pending',
    ownerId: ownerId ?? null,
    imageOriginalFile,
    imageCropFile,
  };
}

function safeDeletePhoto(fileName: string | null): void {
  if (!fileName) return;
  try {
    deletePhoto(fileName);
  } catch (error) {
    if (__DEV__) {
      console.warn(`Failed to delete photo "${fileName}":`, error);
    }
  }
}

/** SQLite + FileSystem repository for persisted analysis records. */
export const HistoryRepo = {
  async list(): Promise<AnalysisRecord[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<AnalysisRow>(
      'SELECT id, created_at, updated_at, payload FROM analyses ORDER BY created_at DESC'
    );
    const records: AnalysisRecord[] = [];
    for (const row of rows) {
      const parsed = parseStoredPayload(row);
      if (parsed) {
        records.push(toRecord(parsed));
      }
    }
    return records;
  },

  async getById(id: string): Promise<AnalysisRecord | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<AnalysisRow>(
      'SELECT id, created_at, updated_at, payload FROM analyses WHERE id = ?',
      [id]
    );
    if (!row) return null;
    const parsed = parseStoredPayload(row);
    return parsed ? toRecord(parsed) : null;
  },

  async save(record: NewAnalysisRecord): Promise<AnalysisRecord> {
    return runSerialized(async () => {
      const db = await getDatabase();
      const existing = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM analyses WHERE id = ?',
        [record.id]
      );
      if (existing) {
        throw new Error(`Analysis record "${record.id}" already exists.`);
      }

      const encodedId = encodeURIComponent(record.id);
      const copiedFiles: string[] = [];
      let imageOriginalFile: string | null = null;
      let imageCropFile: string | null = null;

      try {
        if (record.imageOriginalUri) {
          imageOriginalFile = await importPhoto(
            record.imageOriginalUri,
            `${encodedId}-original`
          );
          copiedFiles.push(imageOriginalFile);
        }
        if (record.imageCropUri) {
          imageCropFile = await importPhoto(record.imageCropUri, `${encodedId}-crop`);
          copiedFiles.push(imageCropFile);
        }

        const updatedAt = record.createdAt;
        const payload = toPayload(record, updatedAt, imageOriginalFile, imageCropFile);

        await db.runAsync(
          'INSERT INTO analyses (id, created_at, updated_at, payload) VALUES (?, ?, ?, ?)',
          [record.id, record.createdAt, updatedAt, JSON.stringify(payload)]
        );

        return toRecord(payload);
      } catch (error) {
        for (const fileName of copiedFiles) {
          safeDeletePhoto(fileName);
        }
        throw error;
      }
    });
  },

  async saveIf(record: AnalysisRecord, expected: number | null): Promise<boolean> {
    return runSerialized(async () => {
      const db = await getDatabase();
      const row = await db.getFirstAsync<AnalysisRow>(
        'SELECT id, created_at, updated_at, payload FROM analyses WHERE id = ?',
        [record.id]
      );

      if (expected === null) {
        if (row) return false;
        const payload = toPayload(record, record.updatedAt, null, null);
        await db.runAsync(
          'INSERT INTO analyses (id, created_at, updated_at, payload) VALUES (?, ?, ?, ?)',
          [record.id, record.createdAt, record.updatedAt, JSON.stringify(payload)]
        );
        return true;
      }

      if (!row) return false;
      const existing = parseStoredPayload(row);
      if (!existing || existing.updatedAt !== expected) {
        return false;
      }

      const payload = toPayload(
        record,
        record.updatedAt,
        existing.imageOriginalFile,
        existing.imageCropFile
      );
      await db.runAsync(
        'UPDATE analyses SET created_at = ?, updated_at = ?, payload = ? WHERE id = ?',
        [record.createdAt, record.updatedAt, JSON.stringify(payload), record.id]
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
      const db = await getDatabase();
      const row = await db.getFirstAsync<AnalysisRow>(
        'SELECT id, created_at, updated_at, payload FROM analyses WHERE id = ?',
        [id]
      );
      if (!row) return false;

      const existing = parseStoredPayload(row);
      if (!existing) return false;

      const nextPayload: StoredPayload = {
        ...existing,
        ...(slot === 'original'
          ? { imageOriginalFile: fileName }
          : { imageCropFile: fileName }),
      };

      await db.runAsync('UPDATE analyses SET payload = ? WHERE id = ?', [
        JSON.stringify(nextPayload),
        id,
      ]);
      return true;
    });
  },

  async update(id: string, patch: AnalysisPatch): Promise<AnalysisRecord | null> {
    return runSerialized(async () => {
      const db = await getDatabase();
      const row = await db.getFirstAsync<AnalysisRow>(
        'SELECT id, created_at, updated_at, payload FROM analyses WHERE id = ?',
        [id]
      );
      if (!row) return null;

      const existing = parseStoredPayload(row);
      if (!existing) return null;

      const updatedAt = Math.max(Date.now(), existing.updatedAt + 1);
      const { syncError: _clearedError, ...base } = existing;
      const nextPayload: StoredPayload = {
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

      await db.runAsync(
        'UPDATE analyses SET updated_at = ?, payload = ? WHERE id = ?',
        [updatedAt, JSON.stringify(nextPayload), id]
      );

      return toRecord(nextPayload);
    });
  },

  async remove(id: string): Promise<void> {
    return runSerialized(async () => {
      const db = await getDatabase();
      const row = await db.getFirstAsync<AnalysisRow>(
        'SELECT id, created_at, updated_at, payload FROM analyses WHERE id = ?',
        [id]
      );
      await db.runAsync('DELETE FROM analyses WHERE id = ?', [id]);

      if (!row) return;
      const parsed = parseStoredPayload(row);
      if (!parsed) return;

      safeDeletePhoto(parsed.imageOriginalFile);
      safeDeletePhoto(parsed.imageCropFile);
    });
  },

  async removeIf(id: string, expected: number): Promise<boolean> {
    return runSerialized(async () => {
      const db = await getDatabase();
      const row = await db.getFirstAsync<AnalysisRow>(
        'SELECT id, created_at, updated_at, payload FROM analyses WHERE id = ?',
        [id]
      );
      if (!row) return false;

      const parsed = parseStoredPayload(row);
      if (!parsed || parsed.updatedAt !== expected) {
        return false;
      }

      await db.runAsync('DELETE FROM analyses WHERE id = ?', [id]);
      safeDeletePhoto(parsed.imageOriginalFile);
      safeDeletePhoto(parsed.imageCropFile);
      return true;
    });
  },

  async clear(): Promise<void> {
    return runSerialized(async () => {
      const db = await getDatabase();
      await db.runAsync('DELETE FROM analyses');
      try {
        deletePhotosDirectory();
      } catch (error) {
        if (__DEV__) {
          console.warn('Failed to delete analyses photos directory:', error);
        }
      }
    });
  },

  async adoptUnowned(accountId: string): Promise<void> {
    return runSerialized(async () => {
      const db = await getDatabase();
      const rows = await db.getAllAsync<AnalysisRow>(
        'SELECT id, created_at, updated_at, payload FROM analyses'
      );
      for (const row of rows) {
        const parsed = parseStoredPayload(row);
        if (parsed && (parsed.ownerId ?? null) === null) {
          const nextPayload: StoredPayload = { ...parsed, ownerId: accountId };
          await db.runAsync('UPDATE analyses SET payload = ? WHERE id = ?', [
            JSON.stringify(nextPayload),
            row.id,
          ]);
        }
      }
    });
  },

  async removeForeign(accountId: string): Promise<void> {
    return runSerialized(async () => {
      const db = await getDatabase();
      const rows = await db.getAllAsync<AnalysisRow>(
        'SELECT id, created_at, updated_at, payload FROM analyses'
      );
      for (const row of rows) {
        const parsed = parseStoredPayload(row);
        if (
          parsed &&
          parsed.ownerId !== undefined &&
          parsed.ownerId !== null &&
          parsed.ownerId !== accountId
        ) {
          await db.runAsync('DELETE FROM analyses WHERE id = ?', [row.id]);
          safeDeletePhoto(parsed.imageOriginalFile);
          safeDeletePhoto(parsed.imageCropFile);
        }
      }
    });
  },
};

/** RecordRepo adapter whose save writes directly without importing temporary photo files. */
export const analysisRecordRepo: RecordRepo<AnalysisRecord> = {
  list: () => HistoryRepo.list(),
  getById: (id) => HistoryRepo.getById(id),
  save: (record) =>
    runSerialized(async () => {
      const db = await getDatabase();
      const row = await db.getFirstAsync<AnalysisRow>(
        'SELECT id, created_at, updated_at, payload FROM analyses WHERE id = ?',
        [record.id]
      );
      const existing = row ? parseStoredPayload(row) : null;
      const payload = toPayload(
        record,
        record.updatedAt,
        existing ? existing.imageOriginalFile : null,
        existing ? existing.imageCropFile : null
      );

      if (row) {
        await db.runAsync(
          'UPDATE analyses SET created_at = ?, updated_at = ?, payload = ? WHERE id = ?',
          [record.createdAt, record.updatedAt, JSON.stringify(payload), record.id]
        );
      } else {
        await db.runAsync(
          'INSERT INTO analyses (id, created_at, updated_at, payload) VALUES (?, ?, ?, ?)',
          [record.id, record.createdAt, record.updatedAt, JSON.stringify(payload)]
        );
      }
    }),
  saveIf: (record, expected) => HistoryRepo.saveIf(record, expected),
  remove: (id) => HistoryRepo.remove(id),
  removeIf: (id, expected) => HistoryRepo.removeIf(id, expected),
  clear: () => HistoryRepo.clear(),
};
