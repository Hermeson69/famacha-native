import type { MedicineRecord, MedicineType } from '../types';
import {
  baseFields,
  collapseSpaces,
  compactErrors,
  EVENT_NAME_MAX_LENGTH,
  type FormErrors,
  nullable,
} from './forms';

/** Form state of a medicine; withdrawal period is stored as text (`""` when unset). */
export interface MedicineDraft {
  commercialName: string;
  activePrinciple: string;
  medicineType: MedicineType | '';
  graceOfDaysPeriod: string;
}

/** Creates a form draft from an existing medicine, or defaults for a new one. */
export function medicineDraftOf(record: MedicineRecord | null): MedicineDraft {
  return {
    commercialName: record?.commercialName ?? '',
    activePrinciple: record?.activePrinciple ?? '',
    medicineType: record?.medicineType ?? '',
    graceOfDaysPeriod: record?.graceOfDaysPeriod?.toString() ?? '',
  };
}

/** Validates a medicine: commercial name 1..120, active principle <= 120, type, integer days >= 0. */
export function validateMedicine(draft: MedicineDraft): FormErrors<keyof MedicineDraft> {
  const name = collapseSpaces(draft.commercialName);
  const tooLong = `Máximo de ${EVENT_NAME_MAX_LENGTH} caracteres`;
  const grace = draft.graceOfDaysPeriod.trim();
  return compactErrors({
    commercialName: !name
      ? 'Informe o nome comercial'
      : name.length > EVENT_NAME_MAX_LENGTH
        ? tooLong
        : undefined,
    activePrinciple:
      collapseSpaces(draft.activePrinciple).length > EVENT_NAME_MAX_LENGTH ? tooLong : undefined,
    medicineType: draft.medicineType ? undefined : 'Escolha o tipo',
    graceOfDaysPeriod:
      grace && !/^\d+$/.test(grace)
        ? 'Carência é um número inteiro de dias, 0 ou mais'
        : undefined,
  });
}

/** Builds a {@link MedicineRecord} from a draft and optional base record. */
export function medicineFromDraft(
  draft: MedicineDraft,
  base: MedicineRecord | null
): MedicineRecord {
  const grace = draft.graceOfDaysPeriod.trim();
  return {
    ...baseFields(base),
    commercialName: collapseSpaces(draft.commercialName),
    activePrinciple: nullable(collapseSpaces(draft.activePrinciple)),
    medicineType: draft.medicineType || 'VACCINE',
    graceOfDaysPeriod: grace ? Number(grace) : null,
  };
}
