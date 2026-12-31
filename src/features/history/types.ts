export type Species = 'ovino' | 'caprino';

export type FamachaRecommendation = 'vermifugar' | 'nao_vermifugar';

export type VetScore = 1 | 2 | 3 | 4 | 5;

export type BoundingBox = { x: number; y: number; width: number; height: number };
export type Detection = { box: BoundingBox; confidence: number; label: string };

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
};

export type NewAnalysisRecord = Omit<AnalysisRecord, 'updatedAt'>;
export type AnalysisPatch = Partial<
  Pick<AnalysisRecord, 'animalId' | 'linkedAnimalId' | 'species' | 'vetScore' | 'notes'>
>;
