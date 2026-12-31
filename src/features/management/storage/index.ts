import type {
  AnimalMovementRecord,
  AnimalRecord,
  BatchRecord,
  ClinicalOccurrenceRecord,
  HerdRecord,
  MedicineRecord,
  PropertyRecord,
  VaccineRecord,
  VerminoseEventRecord,
  WeightDevelopmentEventRecord,
} from '../types';
import { createRecordRepo, type RecordRepo } from './recordRepo';

export { createRecordRepo, type RecordRepo } from './recordRepo';

export const propertyRepo: RecordRepo<PropertyRecord> = createRecordRepo('properties');
export const herdRepo: RecordRepo<HerdRecord> = createRecordRepo('herds');
export const batchRepo: RecordRepo<BatchRecord> = createRecordRepo('batches');
export const medicineRepo: RecordRepo<MedicineRecord> = createRecordRepo('medicines');
export const animalRepo: RecordRepo<AnimalRecord> = createRecordRepo('animals');
export const verminoseRepo: RecordRepo<VerminoseEventRecord> = createRecordRepo('verminoses');
export const weightEventRepo: RecordRepo<WeightDevelopmentEventRecord> =
  createRecordRepo('weightEvents');
export const clinicalOccurrenceRepo: RecordRepo<ClinicalOccurrenceRecord> =
  createRecordRepo('clinicalOccurrences');
export const animalMovementRepo: RecordRepo<AnimalMovementRecord> =
  createRecordRepo('animalMovements');
export const vaccineRepo: RecordRepo<VaccineRecord> = createRecordRepo('vaccines');
