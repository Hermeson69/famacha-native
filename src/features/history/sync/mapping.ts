import { textOrNull } from '@/features/management/api/entityMapping';

import type {
  AnalysisRecord,
  Detection,
  FamachaRecommendation,
  Species,
  VetScore,
} from '../types';
import type { AnalysisDetectionSchema, AnalysisResponse, AnalysisUpsert } from './wire';

const MIN_MEASURED_AT_MS = 1_577_836_800_000;
const MAX_MEASURED_DRIFT_MS = 24 * 60 * 60 * 1000;

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Extracts a valid `metrics.report.measured_at` timestamp (ms since 2020-01-01). */
export function measuredAtOf(metrics: unknown): number | null {
  if (!isRecordObject(metrics)) return null;
  if (!isRecordObject(metrics.report)) return null;
  const raw = metrics.report.measured_at;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw <= MIN_MEASURED_AT_MS) {
    return null;
  }
  return raw;
}

/** Returns `measured_at` when valid and within 24h ahead of `ceilingMs`, otherwise `null`. */
export function resolveMeasuredCreatedAt(
  metrics: unknown,
  ceilingMs: number
): number | null {
  const measured = measuredAtOf(metrics);
  if (measured === null) return null;
  return measured <= ceilingMs + MAX_MEASURED_DRIFT_MS ? measured : null;
}

function parseServerTimestamp(value: string, field: string): number {
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid server timestamp for "${field}": ${String(value)}`);
  }
  return parsed;
}

function isSpecies(value: unknown): value is Species {
  return value === 'ovino' || value === 'caprino';
}

function isRecommendation(value: unknown): value is FamachaRecommendation {
  return value === 'vermifugar' || value === 'nao_vermifugar';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function scoreOrNull(value: unknown): VetScore | null {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5
    ? value
    : null;
}

function detectionToSchema(detection: Detection | null): AnalysisDetectionSchema | null {
  if (!detection) return null;
  return {
    box: {
      x: detection.box.x,
      y: detection.box.y,
      width: detection.box.width,
      height: detection.box.height,
    },
    label: detection.label,
    confidence: detection.confidence,
  };
}

function detectionFromSchema(raw: unknown): Detection | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const candidate = raw as Record<string, unknown>;
  if (typeof candidate.box !== 'object' || candidate.box === null) return null;
  const box = candidate.box as Record<string, unknown>;

  if (
    typeof candidate.label !== 'string' ||
    !isFiniteNumber(candidate.confidence) ||
    !isFiniteNumber(box.x) ||
    !isFiniteNumber(box.y) ||
    !isFiniteNumber(box.width) ||
    !isFiniteNumber(box.height)
  ) {
    return null;
  }

  return {
    box: {
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
    },
    label: candidate.label,
    confidence: candidate.confidence,
  };
}

/** Maps a local analysis record to the full `PUT /api/analyses/{id}` payload. */
export function analysisToSchema(record: AnalysisRecord): AnalysisUpsert {
  return {
    animal_id: record.animalId,
    linked_animal_id: textOrNull(record.linkedAnimalId),
    species: record.species,
    vet_score: record.vetScore ?? null,
    notes: record.notes,
    recommendation: record.classification.recommendation,
    confidence: record.classification.confidence,
    detection: detectionToSchema(record.detection),
    classification: {
      recommendation: record.classification.recommendation,
      raw_class: record.classification.rawClass,
      confidence: record.classification.confidence,
      famacha_score: record.classification.famachaScore ?? null,
    },
    image_original_key: record.imageOriginalKey ?? null,
    image_crop_key: record.imageCropKey ?? null,
    metrics: record.serverMetrics ?? null,
  };
}

/**
 * Maps a server analysis row to a local record, or returns `null` when required
 * classification/species fields are missing or unrecognized.
 */
export function analysisFromSchema(schema: AnalysisResponse): AnalysisRecord | null {
  if (!isSpecies(schema.species)) {
    return null;
  }

  const rawClassification = schema.classification;
  const recommendation = rawClassification?.recommendation ?? schema.recommendation;
  if (!isRecommendation(recommendation)) {
    return null;
  }

  const confidence = rawClassification?.confidence ?? schema.confidence;
  if (!isFiniteNumber(confidence)) {
    return null;
  }

  const rawClass =
    typeof rawClassification?.raw_class === 'string' ? rawClassification.raw_class : '';
  const famachaScore = scoreOrNull(rawClassification?.famacha_score);

  const serverCreatedAt = parseServerTimestamp(schema.created_at, 'created_at');
  const createdAt =
    resolveMeasuredCreatedAt(schema.metrics, serverCreatedAt) ?? serverCreatedAt;

  return {
    id: schema.id,
    createdAt,
    updatedAt: parseServerTimestamp(schema.updated_at, 'updated_at'),
    imageOriginalUri: null,
    imageCropUri: null,
    detection: detectionFromSchema(schema.detection),
    classification: {
      recommendation,
      confidence,
      rawClass,
      ...(famachaScore !== null ? { famachaScore } : {}),
    },
    animalId: schema.animal_id ?? '',
    linkedAnimalId: schema.linked_animal_id ?? null,
    species: schema.species,
    vetScore: scoreOrNull(schema.vet_score),
    notes: schema.notes ?? '',
    syncStatus: 'synced',
    syncedAt: Date.now(),
    ownerId: schema.user_id,
    ...(typeof schema.image_original_key === 'string'
      ? { imageOriginalKey: schema.image_original_key }
      : {}),
    ...(typeof schema.image_crop_key === 'string'
      ? { imageCropKey: schema.image_crop_key }
      : {}),
    ...(schema.metrics !== null && schema.metrics !== undefined
      ? { serverMetrics: schema.metrics }
      : {}),
  };
}
