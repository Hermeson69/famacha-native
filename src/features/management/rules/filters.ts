import type {
  AnimalRecord,
  BatchRecord,
  HerdRecord,
  MedicineRecord,
  PropertyRecord,
} from '../types';

/** Folds text to lowercase without accents; avoids `\p{...}` for Hermes compatibility. */
export function fold(value: string | null | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function matches(query: string, ...fields: (string | null | undefined)[]): boolean {
  const needle = fold(query);
  return needle === '' || fields.some((field) => fold(field).includes(needle));
}

function either(filter: string, value: string | null | undefined): boolean {
  return filter === '' || filter === (value ?? '');
}

export interface PropertyFilters {
  query: string;
  state: string;
}

export function filterProperties(
  rows: readonly PropertyRecord[],
  f: PropertyFilters
): PropertyRecord[] {
  return rows.filter((p) => matches(f.query, p.name, p.city) && either(f.state, p.state));
}

export interface HerdFilters {
  query: string;
  propertyId: string;
  specieId: string;
  foodManagementType: string;
  productionObjective: string;
}

export function filterHerds(rows: readonly HerdRecord[], f: HerdFilters): HerdRecord[] {
  return rows.filter(
    (h) =>
      matches(f.query, h.name) &&
      either(f.propertyId, h.propertyId) &&
      either(f.specieId, h.specieId) &&
      either(f.foodManagementType, h.foodManagementType) &&
      either(f.productionObjective, h.productionObjective)
  );
}

export interface BatchFilters {
  query: string;
  propertyId: string;
}

export function filterBatches(rows: readonly BatchRecord[], f: BatchFilters): BatchRecord[] {
  return rows.filter(
    (b) => matches(f.query, b.name, b.description) && either(f.propertyId, b.propertyId)
  );
}

export interface AnimalFilters {
  query: string;
  propertyId: string;
  herdId: string;
  batchId: string;
  specieId: string;
  gender: string;
  status: string;
}

export function filterAnimals(rows: readonly AnimalRecord[], f: AnimalFilters): AnimalRecord[] {
  return rows.filter(
    (a) =>
      matches(f.query, a.earringIdentification, a.name) &&
      either(f.propertyId, a.propertyId) &&
      either(f.herdId, a.herdId) &&
      either(f.batchId, a.batchId) &&
      either(f.specieId, a.specieId) &&
      either(f.gender, a.gender) &&
      either(f.status, a.status)
  );
}

export interface MedicineFilters {
  query: string;
  medicineType: string;
}

export function filterMedicines(
  rows: readonly MedicineRecord[],
  f: MedicineFilters
): MedicineRecord[] {
  const needle = fold(f.query);
  return rows
    .filter(
      (m) =>
        needle === '' ||
        fold(m.commercialName).includes(needle) ||
        fold(m.activePrinciple).includes(needle)
    )
    .filter((m) => f.medicineType === '' || m.medicineType === f.medicineType)
    .sort((a, b) => a.commercialName.localeCompare(b.commercialName, 'pt-BR'));
}

/** Counts how many filter facets besides `query` are active. */
export function activeFilterCount(filters: { query: string } & Record<string, string>): number {
  return Object.entries(filters).filter(([key, value]) => key !== 'query' && value !== '').length;
}
