import type {
  MeasurePeriod,
  WeightDevelopmentEventRecord,
  WeightEventType,
} from '../types';
import {
  decimalOf,
  eventDateError,
  gradeError,
  weightError,
} from './eventForms';
import { baseFields, compactErrors, type FormErrors, todayIso } from './forms';

/** Form state of a weighing; numbers as text, grades `""` until chosen. */
export interface WeightDraft {
  eventDate: string;
  measurePeriod: MeasurePeriod;
  weightKg: string;
  eventType: WeightEventType;
  ecc: string;
  conformation: string;
  precocity: string;
  musculature: string;
}

export type WeightField =
  | 'eventDate'
  | 'weightKg'
  | 'ecc'
  | 'conformation'
  | 'precocity'
  | 'musculature';

/** Form draft from an existing weighing record, or defaults for a new one. */
export function weightDraftOf(
  record: WeightDevelopmentEventRecord | null,
  today: string = todayIso()
): WeightDraft {
  return {
    eventDate: record?.eventDate ?? today,
    measurePeriod: record?.measurePeriod ?? 'OUTROS',
    weightKg: record ? String(record.weightKg).replace('.', ',') : '',
    eventType: record?.eventType ?? 'MANUAL',
    ecc: record ? String(record.ecc) : '',
    conformation: record ? String(record.conformation) : '',
    precocity: record ? String(record.precocity) : '',
    musculature: record ? String(record.musculature) : '',
  };
}

/** Validates date, positive weight, and 1-5 grades for ECC and CPM. */
export function validateWeight(
  draft: WeightDraft,
  today: string = todayIso()
): FormErrors<WeightField> {
  return compactErrors({
    eventDate: eventDateError(draft.eventDate, today, 'Informe a data da medição'),
    weightKg: weightError(draft.weightKg),
    ecc: gradeError(draft.ecc),
    conformation: gradeError(draft.conformation),
    precocity: gradeError(draft.precocity),
    musculature: gradeError(draft.musculature),
  });
}

/** Builds a {@link WeightDevelopmentEventRecord} from a validated draft. */
export function weightFromDraft(
  draft: WeightDraft,
  animalId: string,
  base: WeightDevelopmentEventRecord | null
): WeightDevelopmentEventRecord {
  return {
    ...baseFields(base),
    animalId,
    eventDate: draft.eventDate,
    measurePeriod: draft.measurePeriod,
    weightKg: decimalOf(draft.weightKg) ?? 0,
    eventType: draft.eventType,
    ecc: Number(draft.ecc),
    conformation: Number(draft.conformation),
    precocity: Number(draft.precocity),
    musculature: Number(draft.musculature),
  };
}
