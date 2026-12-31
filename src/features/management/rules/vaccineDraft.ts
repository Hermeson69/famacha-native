import type { OptionEntry } from 'tempest-react-native-sdk/ui';

import type {
  AnimalRecord,
  MedicineRecord,
  VaccineEventType,
  VaccineRecord,
} from '../types';
import { descriptionError, eventDateError } from './eventForms';
import { baseFields, compactErrors, type FormErrors, nullable, todayIso } from './forms';
import { labelOf, MEDICINE_TYPE_LABELS } from './labels';
import { byDateDesc } from './weighing';

/** Form state of a vaccination; selects hold `""` for "none". */
export interface VaccineDraft {
  eventType: VaccineEventType;
  eventDate: string;
  medicineId: string;
  herdId: string;
  propertyId: string;
  description: string;
}

/**
 * Form draft of a vaccination opened from an animal: a new one starts
 * individual with the animal's herd and property ready for the other targets.
 */
export function vaccineDraftOf(
  record: VaccineRecord | null,
  animal: Pick<AnimalRecord, 'herdId' | 'propertyId'>,
  today: string = todayIso()
): VaccineDraft {
  return {
    eventType: record?.eventType ?? 'INDIVIDUAL',
    eventDate: record?.eventDate ?? today,
    medicineId: record?.medicineId ?? '',
    herdId: record?.herdId ?? animal.herdId ?? '',
    propertyId: record?.propertyId ?? animal.propertyId ?? '',
    description: record?.description ?? '',
  };
}

/** Validates date, medicine, target matching `eventType`, and notes length. */
export function validateVaccine(
  draft: VaccineDraft,
  today: string = todayIso()
): FormErrors<'eventDate' | 'medicineId' | 'herdId' | 'propertyId' | 'description'> {
  return compactErrors({
    eventDate: eventDateError(draft.eventDate, today, 'Informe a data da vacinação'),
    medicineId: draft.medicineId ? undefined : 'Escolha o medicamento utilizado',
    herdId: draft.eventType === 'ENTIRE_HERD' && !draft.herdId ? 'Escolha o rebanho' : undefined,
    propertyId:
      draft.eventType === 'ENTIRE_FARM' && !draft.propertyId
        ? 'Escolha a propriedade'
        : undefined,
    description: descriptionError(draft.description),
  });
}

/** Builds a {@link VaccineRecord}, setting only the target matching `eventType`. */
export function vaccineFromDraft(
  draft: VaccineDraft,
  animalId: string,
  base: VaccineRecord | null
): VaccineRecord {
  return {
    ...baseFields(base),
    eventType: draft.eventType,
    eventDate: draft.eventDate,
    medicineId: draft.medicineId,
    description: nullable(draft.description),
    animalId: draft.eventType === 'INDIVIDUAL' ? (base?.animalId ?? animalId) : null,
    herdId: draft.eventType === 'ENTIRE_HERD' ? draft.herdId : null,
    propertyId: draft.eventType === 'ENTIRE_FARM' ? draft.propertyId : null,
  };
}

/** Vaccinations covering `animal` (individual, herd, or property), newest first. */
export function vaccinesCovering(
  animal: Pick<AnimalRecord, 'id' | 'herdId' | 'propertyId'>,
  vaccines: readonly VaccineRecord[]
): VaccineRecord[] {
  return vaccines
    .filter(
      (vaccine) =>
        (vaccine.eventType === 'INDIVIDUAL' && vaccine.animalId === animal.id) ||
        (vaccine.eventType === 'ENTIRE_HERD' &&
          !!animal.herdId &&
          vaccine.herdId === animal.herdId) ||
        (vaccine.eventType === 'ENTIRE_FARM' &&
          !!animal.propertyId &&
          vaccine.propertyId === animal.propertyId)
    )
    .sort(byDateDesc);
}

/** Medicine select options: vaccines first, then other types alphabetically. */
export function medicineOptions(medicines: readonly MedicineRecord[]): OptionEntry[] {
  const sorted = [...medicines].sort(
    (a, b) =>
      Number(a.medicineType !== 'VACCINE') - Number(b.medicineType !== 'VACCINE') ||
      a.commercialName.localeCompare(b.commercialName, 'pt-BR')
  );
  return [
    { value: '', label: 'Selecione o medicamento' },
    ...sorted.map((medicine) => ({
      value: medicine.id,
      label:
        medicine.medicineType === 'VACCINE'
          ? medicine.commercialName
          : `${medicine.commercialName} (${labelOf(MEDICINE_TYPE_LABELS, medicine.medicineType)})`,
    })),
  ];
}
