import { analysisRecordRepo, HistoryRepo } from '@/features/history/storage/historyRepo';
import { analysisSync } from '@/features/history/sync/analysisSync';

import {
  animalFromSchema,
  animalToSchema,
  batchFromSchema,
  batchToSchema,
  clinicalFromSchema,
  clinicalToSchema,
  herdFromSchema,
  herdToSchema,
  managementApi,
  medicineFromSchema,
  medicineToSchema,
  movementFromSchema,
  movementToSchema,
  propertyFromSchema,
  propertyToSchema,
  vaccineFromSchema,
  vaccineToSchema,
  verminoseFromSchema,
  verminoseToSchema,
  weightEventFromSchema,
  weightEventToSchema,
} from '../api';
import {
  animalMovementRepo,
  animalRepo,
  batchRepo,
  clinicalOccurrenceRepo,
  herdRepo,
  medicineRepo,
  propertyRepo,
  type RecordRepo,
  vaccineRepo,
  verminoseRepo,
  weightEventRepo,
} from '../storage';
import type {
  AnimalMovementRecord,
  AnimalRecord,
  BatchRecord,
  ClinicalOccurrenceRecord,
  HerdRecord,
  MedicineRecord,
  PropertyRecord,
  ResourceName,
  SyncedRecord,
  VaccineRecord,
  VerminoseEventRecord,
  WeightDevelopmentEventRecord,
} from '../types';
import { isSyncCurrent } from './coordinator';
import { createResourceSync, type ResourceSync } from './resourceSync';

const checkCurrent = () => isSyncCurrent();

export const propertySync: ResourceSync<PropertyRecord> = createResourceSync({
  resource: 'properties',
  api: managementApi.properties,
  repo: propertyRepo,
  toSchema: propertyToSchema,
  fromSchema: propertyFromSchema,
  isCurrent: checkCurrent,
});

export const herdSync: ResourceSync<HerdRecord> = createResourceSync({
  resource: 'herds',
  api: managementApi.herds,
  repo: herdRepo,
  toSchema: herdToSchema,
  fromSchema: herdFromSchema,
  isCurrent: checkCurrent,
});

export const batchSync: ResourceSync<BatchRecord> = createResourceSync({
  resource: 'batches',
  api: managementApi.batches,
  repo: batchRepo,
  toSchema: batchToSchema,
  fromSchema: batchFromSchema,
  isCurrent: checkCurrent,
});

export const medicineSync: ResourceSync<MedicineRecord> = createResourceSync({
  resource: 'medicines',
  api: managementApi.medicines,
  repo: medicineRepo,
  toSchema: medicineToSchema,
  fromSchema: medicineFromSchema,
  isCurrent: checkCurrent,
});

export const animalSync: ResourceSync<AnimalRecord> = createResourceSync({
  resource: 'animals',
  api: managementApi.animals,
  repo: animalRepo,
  toSchema: animalToSchema,
  fromSchema: animalFromSchema,
  isCurrent: checkCurrent,
});

export const verminoseSync: ResourceSync<VerminoseEventRecord> = createResourceSync({
  resource: 'verminoses',
  api: managementApi.verminoses,
  repo: verminoseRepo,
  toSchema: verminoseToSchema,
  fromSchema: verminoseFromSchema,
  async assertReady(record) {
    if (!record.analysisId) return;
    const localAnalysis = await HistoryRepo.getById(record.analysisId);
    if (localAnalysis && localAnalysis.syncedAt === undefined) {
      throw new Error(
        `Verminose "${record.id}" is waiting for analysis "${record.analysisId}" to sync.`
      );
    }
  },
  mergeLocal: (remote, local) => ({
    ...remote,
    localAnalysisId: local.localAnalysisId,
  }),
  isCurrent: checkCurrent,
});

export { analysisSync };

export const weightEventSync: ResourceSync<WeightDevelopmentEventRecord> = createResourceSync({
  resource: 'weightEvents',
  api: managementApi.weightEvents,
  repo: weightEventRepo,
  toSchema: weightEventToSchema,
  fromSchema: weightEventFromSchema,
  isCurrent: checkCurrent,
});

export const clinicalOccurrenceSync: ResourceSync<ClinicalOccurrenceRecord> = createResourceSync({
  resource: 'clinicalOccurrences',
  api: managementApi.clinicalOccurrences,
  repo: clinicalOccurrenceRepo,
  toSchema: clinicalToSchema,
  fromSchema: clinicalFromSchema,
  isCurrent: checkCurrent,
});

export const animalMovementSync: ResourceSync<AnimalMovementRecord> = createResourceSync({
  resource: 'animalMovements',
  api: managementApi.animalMovements,
  repo: animalMovementRepo,
  toSchema: movementToSchema,
  fromSchema: movementFromSchema,
  isCurrent: checkCurrent,
});

export const vaccineSync: ResourceSync<VaccineRecord> = createResourceSync({
  resource: 'vaccines',
  api: managementApi.vaccines,
  repo: vaccineRepo,
  toSchema: vaccineToSchema,
  fromSchema: vaccineFromSchema,
  isCurrent: checkCurrent,
});

/** Ordered in server foreign-key order for flushAll. */
export const orderedManagementSyncs: readonly {
  name: ResourceName;
  repo: RecordRepo<SyncedRecord>;
  sync: ResourceSync<SyncedRecord>;
}[] = [
  { name: 'properties', repo: propertyRepo as RecordRepo<SyncedRecord>, sync: propertySync as ResourceSync<SyncedRecord> },
  { name: 'herds', repo: herdRepo as RecordRepo<SyncedRecord>, sync: herdSync as ResourceSync<SyncedRecord> },
  { name: 'batches', repo: batchRepo as RecordRepo<SyncedRecord>, sync: batchSync as ResourceSync<SyncedRecord> },
  { name: 'medicines', repo: medicineRepo as RecordRepo<SyncedRecord>, sync: medicineSync as ResourceSync<SyncedRecord> },
  { name: 'animals', repo: animalRepo as RecordRepo<SyncedRecord>, sync: animalSync as ResourceSync<SyncedRecord> },
  { name: 'analyses', repo: analysisRecordRepo as RecordRepo<SyncedRecord>, sync: analysisSync as ResourceSync<SyncedRecord> },
  { name: 'verminoses', repo: verminoseRepo as RecordRepo<SyncedRecord>, sync: verminoseSync as ResourceSync<SyncedRecord> },
  { name: 'weightEvents', repo: weightEventRepo as RecordRepo<SyncedRecord>, sync: weightEventSync as ResourceSync<SyncedRecord> },
  {
    name: 'clinicalOccurrences',
    repo: clinicalOccurrenceRepo as RecordRepo<SyncedRecord>,
    sync: clinicalOccurrenceSync as ResourceSync<SyncedRecord>,
  },
  {
    name: 'animalMovements',
    repo: animalMovementRepo as RecordRepo<SyncedRecord>,
    sync: animalMovementSync as ResourceSync<SyncedRecord>,
  },
  { name: 'vaccines', repo: vaccineRepo as RecordRepo<SyncedRecord>, sync: vaccineSync as ResourceSync<SyncedRecord> },
];
