export type Species = 'ovino' | 'caprino';

export type FamachaRecommendation = 'vermifugar' | 'nao_vermifugar';

export type VetScore = 1 | 2 | 3 | 4 | 5;

/** Stored analysis record displayed in the history list and detail view. */
export type AnalysisRecord = {
  id: string;
  createdAt: number;
  imageOriginalUri: string | null;
  imageCropUri: string | null;
  classification: {
    recommendation: FamachaRecommendation;
    confidence: number;
  };
  animalId: string;
  species: Species;
  vetScore: VetScore | null;
  notes: string;
};
