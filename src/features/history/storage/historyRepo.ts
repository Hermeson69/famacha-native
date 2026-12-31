import type {
  AnalysisPatch,
  AnalysisRecord,
  NewAnalysisRecord,
  VetScore,
} from '../types';
import { getDatabase } from '@/core/database';
import { deletePhoto, existingPhotoUri, importPhoto } from './photos';

type AnalysisRow = {
  id: string;
  created_at: number;
  updated_at: number;
  payload: string;
};

type StoredPayload = Omit<
  AnalysisRecord,
  'imageOriginalUri' | 'imageCropUri'
> & {
  imageOriginalFile: string | null;
  imageCropFile: string | null;
};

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
    typeof value.notes === 'string'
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
  const { imageOriginalFile, imageCropFile, ...rest } = payload;
  return {
    ...rest,
    imageOriginalUri: imageOriginalFile ? existingPhotoUri(imageOriginalFile) : null,
    imageCropUri: imageCropFile ? existingPhotoUri(imageCropFile) : null,
  };
}

function toPayload(
  record: NewAnalysisRecord,
  updatedAt: number,
  imageOriginalFile: string | null,
  imageCropFile: string | null
): StoredPayload {
  const { imageOriginalUri: _orig, imageCropUri: _crop, ...rest } = record;
  return {
    ...rest,
    updatedAt,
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
  },

  async update(id: string, patch: AnalysisPatch): Promise<AnalysisRecord | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<AnalysisRow>(
      'SELECT id, created_at, updated_at, payload FROM analyses WHERE id = ?',
      [id]
    );
    if (!row) return null;

    const existing = parseStoredPayload(row);
    if (!existing) return null;

    const updatedAt = Date.now();
    const nextPayload: StoredPayload = {
      ...existing,
      ...(patch.animalId !== undefined ? { animalId: patch.animalId } : {}),
      ...(patch.linkedAnimalId !== undefined
        ? { linkedAnimalId: patch.linkedAnimalId }
        : {}),
      ...(patch.species !== undefined ? { species: patch.species } : {}),
      ...(patch.vetScore !== undefined ? { vetScore: patch.vetScore } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
      updatedAt,
    };

    await db.runAsync(
      'UPDATE analyses SET updated_at = ?, payload = ? WHERE id = ?',
      [updatedAt, JSON.stringify(nextPayload), id]
    );

    return toRecord(nextPayload);
  },

  async remove(id: string): Promise<void> {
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
  },
};
