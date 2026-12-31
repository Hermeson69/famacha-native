export type Species = 'ovino' | 'caprino';

export type FamachaRecommendation = 'vermifugar' | 'nao_vermifugar';

export type VetScore = 1 | 2 | 3 | 4 | 5;

export type BoundingBox = { x: number; y: number; width: number; height: number };
export type Detection = { box: BoundingBox; confidence: number; label: string };

export type HistorySyncStatus = 'pending' | 'synced' | 'failed';

/** Stored analysis record displayed in the history list and detail view. */
export type AnalysisRecord = {
  id: string;
  createdAt: number;
  updatedAt: number;
  imageOriginalUri: string | null;
  imageCropUri: string | null;
  /** Null on records without a detection. */
  detection: Detection | null;
  classification: {
    recommendation: FamachaRecommendation;
    confidence: number;
    rawClass: string;
    famachaScore?: VetScore;
  };
  animalId: string;
  linkedAnimalId?: string | null;
  species: Species;
  vetScore: VetScore | null;
  notes: string;
  syncStatus: HistorySyncStatus;
  syncedAt?: number;
  syncError?: string;
  ownerId: string | null;
  imageOriginalKey?: string;
  imageCropKey?: string;
  serverMetrics?: unknown;
};

export type NewAnalysisRecord = Omit<
  AnalysisRecord,
  'updatedAt' | 'syncStatus' | 'ownerId'
> & {
  syncStatus?: HistorySyncStatus;
  ownerId?: string | null;
};
export type AnalysisPatch = Partial<
  Pick<AnalysisRecord, 'animalId' | 'linkedAnimalId' | 'species' | 'vetScore' | 'notes'>
>;
