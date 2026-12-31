import type { FamachaRecommendation, Species, VetScore } from '../types';

/** Wire representation of a bounding box detection returned by famacha-api. */
export interface AnalysisDetectionSchema {
  box: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  label: string;
  confidence: number;
}

/** Wire representation of a classification payload sent/received on `/api/analyses`. */
export interface AnalysisClassificationSchema {
  recommendation: string;
  raw_class: string;
  confidence: number;
  famacha_score: number | null;
}

/** Full replacement payload expected by `PUT /api/analyses/{id}`. */
export interface AnalysisUpsert {
  animal_id: string;
  linked_animal_id: string | null;
  species: Species;
  vet_score: VetScore | null;
  notes: string;
  recommendation: FamachaRecommendation;
  confidence: number;
  detection: AnalysisDetectionSchema | null;
  classification: AnalysisClassificationSchema;
  image_original_key: string | null;
  image_crop_key: string | null;
  metrics: unknown;
}

/** Server row returned by `PUT /api/analyses/{id}` and `GET /api/analyses/changes`. */
export interface AnalysisResponse {
  id: string;
  user_id: string;
  animal_id: string | null;
  linked_animal_id: string | null;
  species: string | null;
  vet_score: number | null;
  notes: string | null;
  recommendation: string | null;
  confidence: number | null;
  detection: AnalysisDetectionSchema | null;
  classification: Partial<AnalysisClassificationSchema> | null;
  image_original_key: string | null;
  image_crop_key: string | null;
  metrics: unknown;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
}

/** Response returned by `POST /api/analyses/{id}/images`. */
export interface AnalysisImagesResponse {
  image_original_key: string | null;
  image_crop_key: string | null;
}
