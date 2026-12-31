import type {
  AnimalRecord,
  BatchRecord,
  HerdRecord,
  PropertyRecord,
  ServerOwnedFields,
  SyncedRecord,
} from '../types';
import type {
  AnimalResponse,
  AnimalUpsert,
  BatchResponse,
  BatchUpsert,
  HerdResponse,
  HerdUpsert,
  ManagedResponse,
  PropertyResponse,
  PropertyUpsert,
} from './wire';

function parseServerTimestamp(value: string, field: string): number {
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid server timestamp for "${field}": ${String(value)}`);
  }
  return parsed;
}

function toNumberOrNull(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Trims text and returns `null` when empty so cleared fields overwrite on PUT. */
export function textOrNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed === '' ? null : trimmed;
}

/** Extracts common server-owned fields and stamps the record as synced. */
export function managedFromSchema(
  schema: ManagedResponse
): Omit<SyncedRecord, 'syncError'> & ServerOwnedFields {
  return {
    id: schema.id,
    ownerId: schema.owner_id,
    iagroId: schema.iagro_id,
    createdAt: parseServerTimestamp(schema.created_at, 'created_at'),
    updatedAt: parseServerTimestamp(schema.updated_at, 'updated_at'),
    syncStatus: 'synced',
    syncedAt: Date.now(),
  };
}

/** Maps a local property to the full PUT body. */
export function propertyToSchema(record: PropertyRecord): PropertyUpsert {
  return {
    name: record.name.trim(),
    state: textOrNull(record.state)?.toUpperCase() ?? null,
    city: textOrNull(record.city),
    is_default: record.isDefault,
  };
}

/** Maps a server property response to a local record. */
export function propertyFromSchema(schema: PropertyResponse): PropertyRecord {
  return {
    ...managedFromSchema(schema),
    name: schema.name,
    state: schema.state ?? null,
    city: schema.city ?? null,
    isDefault: schema.is_default,
    iagroProducerId: schema.iagro_producer_id ?? null,
  };
}

/** Maps a local herd to the full PUT body. */
export function herdToSchema(record: HerdRecord): HerdUpsert {
  return {
    name: record.name.trim(),
    property_id: textOrNull(record.propertyId),
    specie_id: textOrNull(record.specieId),
    food_management_type: record.foodManagementType ?? null,
    production_objective: record.productionObjective ?? null,
  };
}

/** Maps a server herd response to a local record. */
export function herdFromSchema(schema: HerdResponse): HerdRecord {
  return {
    ...managedFromSchema(schema),
    name: schema.name,
    propertyId: schema.property_id ?? null,
    specieId: schema.specie_id ?? null,
    foodManagementType: schema.food_management_type ?? null,
    productionObjective: schema.production_objective ?? null,
  };
}

/** Maps a local batch to the full PUT body. */
export function batchToSchema(record: BatchRecord): BatchUpsert {
  return {
    name: record.name.trim(),
    property_id: textOrNull(record.propertyId),
    description: textOrNull(record.description),
  };
}

/** Maps a server batch response to a local record. */
export function batchFromSchema(schema: BatchResponse): BatchRecord {
  return {
    ...managedFromSchema(schema),
    name: schema.name,
    propertyId: schema.property_id ?? null,
    description: schema.description ?? null,
  };
}

/** Maps a local animal to the full PUT body. */
export function animalToSchema(record: AnimalRecord): AnimalUpsert {
  return {
    specie_id: record.specieId,
    race_id: textOrNull(record.raceId),
    father_id: textOrNull(record.fatherId),
    mother_id: textOrNull(record.motherId),
    earring_identification: textOrNull(record.earringIdentification),
    name: textOrNull(record.name),
    gender: record.gender ?? null,
    category: textOrNull(record.category),
    objective: textOrNull(record.objective),
    birth_date: textOrNull(record.birthDate),
    birth_weaning: textOrNull(record.birthWeaning),
    birth_weight: record.birthWeight ?? null,
    weight: record.weight ?? null,
    status: textOrNull(record.status),
    status_description: textOrNull(record.statusDescription),
    origin: textOrNull(record.origin),
    childbirth_type: textOrNull(record.childbirthType),
    genetic_composition: textOrNull(record.geneticComposition),
    property_id: textOrNull(record.propertyId),
    herd_id: textOrNull(record.herdId),
    batch_id: textOrNull(record.batchId),
  };
}

/** Maps a server animal response to a local record, coercing decimal weight strings. */
export function animalFromSchema(schema: AnimalResponse): AnimalRecord {
  return {
    ...managedFromSchema(schema),
    specieId: schema.specie_id,
    earringIdentification: schema.earring_identification ?? null,
    name: schema.name ?? null,
    gender: schema.gender ?? null,
    raceId: schema.race_id ?? null,
    fatherId: schema.father_id ?? null,
    motherId: schema.mother_id ?? null,
    category: schema.category ?? null,
    objective: schema.objective ?? null,
    birthDate: schema.birth_date ?? null,
    birthWeaning: schema.birth_weaning ?? null,
    birthWeight: toNumberOrNull(schema.birth_weight),
    weight: toNumberOrNull(schema.weight),
    status: schema.status ?? null,
    statusDescription: schema.status_description ?? null,
    origin: schema.origin ?? null,
    childbirthType: schema.childbirth_type ?? null,
    geneticComposition: schema.genetic_composition ?? null,
    propertyId: schema.property_id ?? null,
    herdId: schema.herd_id ?? null,
    batchId: schema.batch_id ?? null,
  };
}
