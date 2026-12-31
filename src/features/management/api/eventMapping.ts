import type { Species, VetScore } from '@/features/history';

import type {
  AnimalMovementRecord,
  ClinicalOccurrenceRecord,
  MedicineRecord,
  RaceRecord,
  SpecieRecord,
  VaccineRecord,
  VerminoseEventRecord,
  WeightDevelopmentEventRecord,
} from '../types';
import { managedFromSchema, textOrNull } from './entityMapping';
import type {
  AnimalMovementResponse,
  AnimalMovementUpsert,
  ClinicalOccurrenceResponse,
  ClinicalOccurrenceUpsert,
  MedicineResponse,
  MedicineUpsert,
  RaceResponse,
  SpecieResponse,
  VaccineResponse,
  VaccineUpsert,
  VerminoseEventResponse,
  VerminoseEventUpsert,
  WeightDevelopmentEventResponse,
  WeightDevelopmentEventUpsert,
} from './wire';

function scoreOrNull(value: number | null | undefined): VetScore | null {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5
    ? value
    : null;
}

/** Maps a local medicine to the full PUT body. */
export function medicineToSchema(record: MedicineRecord): MedicineUpsert {
  return {
    commercial_name: record.commercialName.trim(),
    active_principle: textOrNull(record.activePrinciple),
    medicine_type: record.medicineType,
    grace_of_days_period: record.graceOfDaysPeriod ?? null,
  };
}

/** Maps a server medicine response to a local record. */
export function medicineFromSchema(schema: MedicineResponse): MedicineRecord {
  return {
    ...managedFromSchema(schema),
    commercialName: schema.commercial_name,
    activePrinciple: schema.active_principle ?? null,
    medicineType: schema.medicine_type,
    graceOfDaysPeriod: schema.grace_of_days_period ?? null,
  };
}

/**
 * Maps a local verminose event to the full PUT body.
 * Sends `analysisId` only (never `localAnalysisId`), preserving server-side links.
 */
export function verminoseToSchema(record: VerminoseEventRecord): VerminoseEventUpsert {
  return {
    animal_id: record.animalId,
    event_date: record.eventDate.slice(0, 10),
    event_type: record.eventType,
    famacha_score: record.famachaScore ?? null,
    opg_exam: record.opgExam ?? null,
    hairs_standing: record.hairsStanding,
    analysis_id: record.analysisId ?? null,
  };
}

/** Maps a server verminose response to a local record. */
export function verminoseFromSchema(schema: VerminoseEventResponse): VerminoseEventRecord {
  return {
    ...managedFromSchema(schema),
    animalId: schema.animal_id,
    eventDate: schema.event_date.slice(0, 10),
    eventType: schema.event_type === 'FAMACHAPP' ? 'FAMACHAPP' : 'MANUAL',
    famachaScore: scoreOrNull(schema.famacha_score),
    opgExam: schema.opg_exam ?? null,
    hairsStanding: schema.hairs_standing,
    analysisId: schema.analysis_id ?? null,
    localAnalysisId: null,
    iagroMedicineId: schema.iagro_medicine_id ?? null,
  };
}

/** Maps a local weighing event to the full PUT body. */
export function weightEventToSchema(
  record: WeightDevelopmentEventRecord
): WeightDevelopmentEventUpsert {
  return {
    animal_id: record.animalId,
    event_date: record.eventDate.slice(0, 10),
    measure_period: record.measurePeriod,
    weight_kg: record.weightKg,
    ecc: record.ecc,
    event_type: record.eventType,
    conformation: record.conformation,
    precocity: record.precocity,
    musculature: record.musculature,
  };
}

/** Maps a server weighing response to a local record. */
export function weightEventFromSchema(
  schema: WeightDevelopmentEventResponse
): WeightDevelopmentEventRecord {
  return {
    ...managedFromSchema(schema),
    animalId: schema.animal_id,
    eventDate: schema.event_date.slice(0, 10),
    measurePeriod: schema.measure_period,
    weightKg: schema.weight_kg,
    ecc: schema.ecc,
    eventType: schema.event_type === 'PRED_PESO' ? 'PRED_PESO' : 'MANUAL',
    conformation: schema.conformation,
    precocity: schema.precocity,
    musculature: schema.musculature,
  };
}

/** Maps a local clinical occurrence to the full PUT body. */
export function clinicalToSchema(
  record: ClinicalOccurrenceRecord
): ClinicalOccurrenceUpsert {
  return {
    animal_id: record.animalId,
    disease: record.disease.trim(),
    event_date: record.eventDate.slice(0, 10),
    description: textOrNull(record.description),
  };
}

/** Maps a server clinical occurrence response to a local record. */
export function clinicalFromSchema(
  schema: ClinicalOccurrenceResponse
): ClinicalOccurrenceRecord {
  return {
    ...managedFromSchema(schema),
    animalId: schema.animal_id,
    disease: schema.disease,
    eventDate: schema.event_date.slice(0, 10),
    description: schema.description ?? null,
  };
}

/** Maps a local animal movement to the full PUT body. */
export function movementToSchema(record: AnimalMovementRecord): AnimalMovementUpsert {
  return {
    animal_id: record.animalId,
    event_date: record.eventDate.slice(0, 10),
    weight: record.weight,
    reason: record.reason,
    description: textOrNull(record.description),
  };
}

/** Maps a server animal movement response to a local record. */
export function movementFromSchema(schema: AnimalMovementResponse): AnimalMovementRecord {
  return {
    ...managedFromSchema(schema),
    animalId: schema.animal_id,
    eventDate: schema.event_date.slice(0, 10),
    weight: schema.weight,
    reason: schema.reason,
    description: schema.description ?? null,
  };
}

/**
 * Maps a local vaccination to the full PUT body, keeping only the target
 * matching `eventType` so the server never rejects extra targets with 422.
 */
export function vaccineToSchema(record: VaccineRecord): VaccineUpsert {
  return {
    event_type: record.eventType,
    event_date: record.eventDate.slice(0, 10),
    description: textOrNull(record.description),
    medicine_id: record.medicineId,
    animal_id: record.eventType === 'INDIVIDUAL' ? record.animalId : null,
    herd_id: record.eventType === 'ENTIRE_HERD' ? record.herdId : null,
    property_id: record.eventType === 'ENTIRE_FARM' ? record.propertyId : null,
  };
}

/** Maps a server vaccination response to a local record. */
export function vaccineFromSchema(schema: VaccineResponse): VaccineRecord {
  return {
    ...managedFromSchema(schema),
    eventType: schema.event_type,
    eventDate: schema.event_date.slice(0, 10),
    description: schema.description ?? null,
    medicineId: schema.medicine_id,
    animalId: schema.animal_id ?? null,
    herdId: schema.herd_id ?? null,
    propertyId: schema.property_id ?? null,
  };
}

/** Maps a `GET /api/species` item, preserving `code` only for FAMACHA species. */
export function specieFromSchema(schema: SpecieResponse): SpecieRecord {
  const code: Species | null =
    schema.code === 'ovino' || schema.code === 'caprino' ? schema.code : null;
  return { id: schema.id, code, name: schema.name };
}

/** Maps a `GET /api/races` item. */
export function raceFromSchema(schema: RaceResponse): RaceRecord {
  return { id: schema.id, specieId: schema.specie_id, name: schema.name };
}
