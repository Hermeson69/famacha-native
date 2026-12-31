import type { AnalysisPatch, AnalysisRecord, NewAnalysisRecord } from '../types';

const records = new Map<string, AnalysisRecord>();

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
    if (records.has(record.id)) {
      throw new Error(`Analysis record "${record.id}" already exists.`);
    }
    const saved: AnalysisRecord = {
      ...record,
      updatedAt: record.createdAt,
      detection: record.detection
        ? { ...record.detection, box: { ...record.detection.box } }
        : null,
      classification: { ...record.classification },
    };
    records.set(saved.id, saved);
    return cloneRecord(saved);
  },

  async update(id: string, patch: AnalysisPatch): Promise<AnalysisRecord | null> {
    const existing = records.get(id);
    if (!existing) return null;

    const updated: AnalysisRecord = {
      ...existing,
      ...(patch.animalId !== undefined ? { animalId: patch.animalId } : {}),
      ...(patch.linkedAnimalId !== undefined
        ? { linkedAnimalId: patch.linkedAnimalId }
        : {}),
      ...(patch.species !== undefined ? { species: patch.species } : {}),
      ...(patch.vetScore !== undefined ? { vetScore: patch.vetScore } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
      updatedAt: Date.now(),
    };
    records.set(id, updated);
    return cloneRecord(updated);
  },

  async remove(id: string): Promise<void> {
    records.delete(id);
  },
};
