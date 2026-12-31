import type { ReactNode } from 'react';

import type {
  AnimalMovementRecord,
  AnimalRecord,
  BatchRecord,
  ClinicalOccurrenceRecord,
  HerdRecord,
  MedicineRecord,
  PropertyRecord,
  RaceRecord,
  SpecieRecord,
  SyncedRecord,
  VaccineRecord,
  VerminoseEventRecord,
  WeightDevelopmentEventRecord,
} from '../types';

/** Identifier of the five management resource tabs. */
export type ManagementKind = 'animals' | 'batches' | 'herds' | 'properties' | 'medicines';

/** Snapshot of all management records and catalogs used for list rendering and delete checks. */
export interface ManagementDataSnapshot {
  animals: readonly AnimalRecord[];
  batches: readonly BatchRecord[];
  herds: readonly HerdRecord[];
  properties: readonly PropertyRecord[];
  medicines: readonly MedicineRecord[];
  verminoses: readonly VerminoseEventRecord[];
  weightEvents: readonly WeightDevelopmentEventRecord[];
  clinicalOccurrences: readonly ClinicalOccurrenceRecord[];
  animalMovements: readonly AnimalMovementRecord[];
  vaccines: readonly VaccineRecord[];
  species: readonly SpecieRecord[];
  races: readonly RaceRecord[];
}

/** Strategy object describing one management resource tab/list/delete flow. */
export interface KindSpec<
  TRecord extends SyncedRecord = SyncedRecord,
  TFilters extends { query: string } = { query: string } & Record<string, string>,
> {
  id: ManagementKind;
  label: string;
  searchPlaceholder: string;
  createLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  emptyFilters: TFilters;
  renderIcon: (size: number, color: string) => ReactNode;
  getRecords: (data: ManagementDataSnapshot) => readonly TRecord[];
  reload: () => Promise<void>;
  filter: (records: readonly TRecord[], filters: TFilters) => TRecord[];
  countActiveFilters: (filters: TFilters) => number;
  renderFilters: (
    draft: TFilters,
    set: (patch: Partial<TFilters>) => void,
    data: ManagementDataSnapshot
  ) => ReactNode;
  title: (record: TRecord) => string;
  subtitle: (record: TRecord, data: ManagementDataSnapshot) => string;
  deleteSubject: (record: TRecord) => string;
  deleteBlocked: (record: TRecord, data: ManagementDataSnapshot) => string | null;
  deleteDetail: (record: TRecord, data: ManagementDataSnapshot) => string | undefined;
  removeRecord: (record: TRecord, data: ManagementDataSnapshot) => Promise<void>;
}
