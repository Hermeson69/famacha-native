import type { Species, VetScore } from '@/features/history';

/** Offline synchronization state of a local management record. */
export type SyncStatus = 'pending' | 'synced' | 'failed';

/**
 * Bookkeeping every offline-synced management row carries: the client-generated
 * id, the last-write-wins clock and the outcome of the last push.
 */
export interface SyncedRecord {
  id: string;
  /** Last local or server mutation timestamp; drives last-write-wins. */
  updatedAt: number;
  syncStatus?: SyncStatus;
  syncedAt?: number;
  syncError?: string;
}

/** Fields the famacha-api stamps on every management row. */
export interface ServerOwnedFields {
  ownerId?: string;
  iagroId?: string | null;
  createdAt: number;
}

/** All management and history resources persisted locally and synced with famacha-api. */
export type ResourceName =
  | 'properties'
  | 'herds'
  | 'batches'
  | 'medicines'
  | 'animals'
  | 'analyses'
  | 'verminoses'
  | 'weightEvents'
  | 'clinicalOccurrences'
  | 'animalMovements'
  | 'vaccines';

/** Sex of an animal, spelled as the famacha-api enum (`MALE`/`FEMALE`). */
export type AnimalGender = 'MALE' | 'FEMALE';

/** Food management of a herd, spelled as the famacha-api enum. */
export type FoodManagementType = 'EXTENSIVO' | 'SEMI_INTENSIVO' | 'INTENSIVO';

/** Production objective of a herd, spelled as the famacha-api enum. */
export type ProductionObjective = 'CARNE' | 'LEITE' | 'MISTO';

/** How a verminose event was registered: by hand or from an analysis. */
export type VerminoseEventType = 'MANUAL' | 'FAMACHAPP';

/** What a medicine is, spelled as the famacha-api enum. */
export type MedicineType = 'VACCINE' | 'ANTHELMINTIC' | 'ANTIBIOTIC' | 'SUPPLEMENT';

/** When a weighing was taken, spelled as the famacha-api enum. */
export type MeasurePeriod = 'AO_NASCER' | 'DESMAME' | 'OUTROS';

/** How a weight was obtained: weighed by hand or predicted (`PRED_PESO`). */
export type WeightEventType = 'MANUAL' | 'PRED_PESO';

/** Why an animal left the herd, spelled as the famacha-api enum. */
export type MovementReason = 'MORTE' | 'ROUBO' | 'ALIMENTACAO' | 'EMPRESTIMO';

/** Who a vaccination covers: one animal, a whole herd or a whole property. */
export type VaccineEventType = 'INDIVIDUAL' | 'ENTIRE_HERD' | 'ENTIRE_FARM';

/**
 * One species of the famacha-api catalog (`GET /api/species`).
 *
 * `code` is what ties the catalog to the analysis's `Species`: the API only
 * marks the two FAMACHA species, so any other entry carries `null`.
 */
export interface SpecieRecord {
  id: string;
  code: Species | null;
  name: string;
}

/** One breed of the famacha-api catalog (`GET /api/races`). */
export interface RaceRecord {
  id: string;
  specieId: string;
  name: string;
}

/**
 * Animal persisted in SQLite, mirroring `AnimalResponseSchema` in camelCase.
 */
export interface AnimalRecord extends SyncedRecord, ServerOwnedFields {
  specieId: string;
  earringIdentification?: string | null;
  name?: string | null;
  gender?: AnimalGender | null;
  raceId?: string | null;
  fatherId?: string | null;
  motherId?: string | null;
  category?: string | null;
  objective?: string | null;
  birthDate?: string | null;
  birthWeaning?: string | null;
  birthWeight?: number | null;
  weight?: number | null;
  status?: string | null;
  statusDescription?: string | null;
  origin?: string | null;
  childbirthType?: string | null;
  geneticComposition?: string | null;
  propertyId?: string | null;
  herdId?: string | null;
  batchId?: string | null;
}

/**
 * A rural property. `isDefault` is exclusive per owner: marking one unmarks
 * the others, on the server and locally.
 */
export interface PropertyRecord extends SyncedRecord, ServerOwnedFields {
  name: string;
  /** Two-letter UF, or `null`. */
  state: string | null;
  city: string | null;
  isDefault: boolean;
  iagroProducerId?: string | null;
}

/** A herd, optionally tied to a property and a species. */
export interface HerdRecord extends SyncedRecord, ServerOwnedFields {
  name: string;
  propertyId: string | null;
  specieId: string | null;
  foodManagementType: FoodManagementType | null;
  productionObjective: ProductionObjective | null;
}

/** A batch ("lote/piquete"), optionally tied to a property. */
export interface BatchRecord extends SyncedRecord, ServerOwnedFields {
  name: string;
  propertyId: string | null;
  description: string | null;
}

/**
 * One verminose observation of an animal.
 *
 * `localAnalysisId` links to a local analysis on this device and is never sent
 * to the server; `analysisId` stores only what came from the server.
 */
export interface VerminoseEventRecord extends SyncedRecord, ServerOwnedFields {
  animalId: string;
  /** `YYYY-MM-DD`, never in the future. */
  eventDate: string;
  eventType: VerminoseEventType;
  famachaScore: VetScore | null;
  opgExam: number | null;
  hairsStanding: boolean;
  analysisId: string | null;
  localAnalysisId: string | null;
  /** Read-only: filled by the IAGRO sync. */
  iagroMedicineId?: string | null;
}

/** A medicine of the user's catalog, referenced by vaccinations. */
export interface MedicineRecord extends SyncedRecord, ServerOwnedFields {
  commercialName: string;
  activePrinciple: string | null;
  medicineType: MedicineType;
  /** Withdrawal period in days, `null` when not informed. */
  graceOfDaysPeriod: number | null;
}

/**
 * One weighing of an animal ("desenvolvimento ponderal"): weight, body
 * condition score and the CPM grades, every grade 1-5.
 */
export interface WeightDevelopmentEventRecord extends SyncedRecord, ServerOwnedFields {
  animalId: string;
  /** `YYYY-MM-DD`, never in the future. */
  eventDate: string;
  measurePeriod: MeasurePeriod;
  weightKg: number;
  ecc: number;
  eventType: WeightEventType;
  conformation: number;
  precocity: number;
  musculature: number;
}

/** One clinical occurrence (disease) of an animal. */
export interface ClinicalOccurrenceRecord extends SyncedRecord, ServerOwnedFields {
  animalId: string;
  disease: string;
  /** `YYYY-MM-DD`, never in the future. */
  eventDate: string;
  description: string | null;
}

/** The exit of an animal from the herd. */
export interface AnimalMovementRecord extends SyncedRecord, ServerOwnedFields {
  animalId: string;
  /** `YYYY-MM-DD`, never in the future. */
  eventDate: string;
  weight: number;
  reason: MovementReason;
  description: string | null;
}

/**
 * One vaccination. Exactly the target of `eventType` is set — `animalId` for
 * `INDIVIDUAL`, `herdId` for `ENTIRE_HERD`, `propertyId` for `ENTIRE_FARM` —
 * and the other two are `null`.
 */
export interface VaccineRecord extends SyncedRecord, ServerOwnedFields {
  eventType: VaccineEventType;
  /** `YYYY-MM-DD`, never in the future. */
  eventDate: string;
  description: string | null;
  medicineId: string;
  animalId: string | null;
  herdId: string | null;
  propertyId: string | null;
}
