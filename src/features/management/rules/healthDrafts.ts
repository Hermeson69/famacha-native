import type {
  AnimalMovementRecord,
  ClinicalOccurrenceRecord,
  MovementReason,
} from '../types';
import {
  decimalOf,
  descriptionError,
  eventDateError,
  weightError,
} from './eventForms';
import {
  baseFields,
  collapseSpaces,
  compactErrors,
  EVENT_NAME_MAX_LENGTH,
  type FormErrors,
  nullable,
  todayIso,
} from './forms';

/** Form state of a clinical occurrence. */
export interface ClinicalDraft {
  disease: string;
  eventDate: string;
  description: string;
}

/**
 * Form state of an animal movement exit; `updateStatus` controls whether
 * saving also updates the animal's status.
 */
export interface MovementDraft {
  eventDate: string;
  weight: string;
  reason: MovementReason | '';
  description: string;
  updateStatus: boolean;
}

/** Form draft for a new or existing clinical occurrence. */
export function clinicalDraftOf(
  record: ClinicalOccurrenceRecord | null,
  today: string = todayIso()
): ClinicalDraft {
  return {
    disease: record?.disease ?? '',
    eventDate: record?.eventDate ?? today,
    description: record?.description ?? '',
  };
}

/** Validates disease length, non-future event date, and notes length. */
export function validateClinical(
  draft: ClinicalDraft,
  today: string = todayIso()
): FormErrors<keyof ClinicalDraft> {
  const disease = collapseSpaces(draft.disease);
  return compactErrors({
    disease: !disease
      ? 'Informe a doença'
      : disease.length > EVENT_NAME_MAX_LENGTH
        ? `Máximo de ${EVENT_NAME_MAX_LENGTH} caracteres`
        : undefined,
    eventDate: eventDateError(draft.eventDate, today, 'Informe a data da ocorrência'),
    description: descriptionError(draft.description),
  });
}

/** Builds a {@link ClinicalOccurrenceRecord} from a validated draft. */
export function clinicalFromDraft(
  draft: ClinicalDraft,
  animalId: string,
  base: ClinicalOccurrenceRecord | null
): ClinicalOccurrenceRecord {
  return {
    ...baseFields(base),
    animalId,
    disease: collapseSpaces(draft.disease),
    eventDate: draft.eventDate,
    description: nullable(draft.description),
  };
}

/**
 * Form draft for a new or existing movement exit.
 * New exits default to the latest weighing and `updateStatus: true`; edits start
 * with `updateStatus: false` so reopening never silently alters the animal.
 */
export function movementDraftOf(
  record: AnimalMovementRecord | null,
  lastWeightKg: number | null = null,
  today: string = todayIso()
): MovementDraft {
  const weight = record?.weight ?? lastWeightKg;
  return {
    eventDate: record?.eventDate ?? today,
    weight: weight === null ? '' : String(weight).replace('.', ','),
    reason: record?.reason ?? '',
    description: record?.description ?? '',
    updateStatus: record === null,
  };
}

/** Validates movement date, positive weight, exit reason, and notes length. */
export function validateMovement(
  draft: MovementDraft,
  today: string = todayIso()
): FormErrors<keyof MovementDraft> {
  return compactErrors({
    eventDate: eventDateError(draft.eventDate, today, 'Informe a data da movimentação'),
    weight: weightError(draft.weight),
    reason: draft.reason ? undefined : 'Escolha o motivo da saída',
    description: descriptionError(draft.description),
  });
}

/** Builds an {@link AnimalMovementRecord} from a validated draft. */
export function movementFromDraft(
  draft: MovementDraft,
  animalId: string,
  base: AnimalMovementRecord | null
): AnimalMovementRecord {
  return {
    ...baseFields(base),
    animalId,
    eventDate: draft.eventDate,
    weight: decimalOf(draft.weight) ?? 0,
    reason: draft.reason || 'MORTE',
    description: nullable(draft.description),
  };
}
