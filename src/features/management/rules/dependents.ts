import type { AnimalRecord, BatchRecord, HerdRecord, VaccineRecord } from '../types';
import { formatIsoDate } from './forms';

/** What still points at a property, herd, or batch, by name. */
export interface DependentNames {
  herds: string[];
  batches: string[];
  animals: string[];
  /** Herd- or farm-wide vaccinations naming it ("vacinação de 15/10/2026"). */
  vaccines: string[];
}

const NAMES_SHOWN = 3;

function animalName(animal: AnimalRecord): string {
  return animal.name ?? animal.earringIdentification ?? 'sem identificação';
}

function vaccineName(vaccine: VaccineRecord): string {
  return `vacinação de ${formatIsoDate(vaccine.eventDate)}`;
}

/** Collects herds, batches, animals, and farm-wide vaccinations referencing a property. */
export function propertyDependents(
  propertyId: string,
  rows: {
    herds: readonly HerdRecord[];
    batches: readonly BatchRecord[];
    animals: readonly AnimalRecord[];
    vaccines: readonly VaccineRecord[];
  }
): DependentNames {
  return {
    herds: rows.herds.filter((h) => h.propertyId === propertyId).map((h) => h.name),
    batches: rows.batches.filter((b) => b.propertyId === propertyId).map((b) => b.name),
    animals: rows.animals.filter((a) => a.propertyId === propertyId).map(animalName),
    vaccines: rows.vaccines
      .filter((v) => v.eventType === 'ENTIRE_FARM' && v.propertyId === propertyId)
      .map(vaccineName),
  };
}

/** Collects animals in a herd/batch and herd-wide vaccinations for a herd. */
export function groupDependents(
  field: 'herdId' | 'batchId',
  id: string,
  animals: readonly AnimalRecord[],
  vaccines: readonly VaccineRecord[] = []
): DependentNames {
  return {
    herds: [],
    batches: [],
    animals: animals.filter((a) => a[field] === id).map(animalName),
    vaccines:
      field === 'herdId'
        ? vaccines
            .filter((v) => v.eventType === 'ENTIRE_HERD' && v.herdId === id)
            .map(vaccineName)
        : [],
  };
}

/** Truncates a list of names to the first 3 entries plus `"e mais N"`. */
export function nameList(names: readonly string[]): string {
  const rest = names.length > NAMES_SHOWN ? ` e mais ${names.length - NAMES_SHOWN}` : '';
  return `${names.slice(0, NAMES_SHOWN).join(', ')}${rest}`;
}

/** Formats `"1 rebanho (Rebanho Norte)"` or `"4 animais (... e mais 1)"`, or `null`. */
export function countedNames(
  names: readonly string[],
  one: string,
  many: string
): string | null {
  if (names.length === 0) return null;
  return `${names.length} ${names.length === 1 ? one : many} (${nameList(names)})`;
}

/** Explains why a property/herd/batch cannot be deleted, or `null` when unused. */
export function blockedReason(names: DependentNames): string | null {
  const parts = [
    countedNames(names.herds, 'rebanho', 'rebanhos'),
    countedNames(names.batches, 'lote', 'lotes'),
    countedNames(names.animals, 'animal', 'animais'),
    countedNames(names.vaccines, 'vacinação', 'vacinações'),
  ].filter((part): part is string => part !== null);
  if (parts.length === 0) return null;
  const total =
    names.herds.length + names.batches.length + names.animals.length + names.vaccines.length;
  const list =
    parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}`;
  const action =
    total === 1
      ? 'Mova ou exclua esse registro antes.'
      : 'Mova ou exclua esses registros antes.';
  return `Este cadastro ainda é usado por ${list}. ${action}`;
}

/** Explains why a medicine cannot be deleted when used by vaccinations, or `null`. */
export function medicineBlockedReason(
  medicineId: string,
  vaccines: readonly VaccineRecord[]
): string | null {
  const dates = vaccines
    .filter((v) => v.medicineId === medicineId)
    .map((v) => formatIsoDate(v.eventDate));
  if (dates.length === 0) return null;
  if (dates.length === 1) {
    return `1 vacinação usa este medicamento (de ${dates[0]}). Exclua ou altere essa vacinação antes.`;
  }
  return `${dates.length} vacinações usam este medicamento (de ${nameList(dates)}). Exclua ou altere essas vacinações antes.`;
}
