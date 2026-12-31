import type { ManagementDataSnapshot } from '../kinds/types';
import type { AnimalRecord } from '../types';
import { formatKg } from './eventRows';
import { formatIsoDate } from './forms';
import {
  CATEGORY_LABELS,
  CHILDBIRTH_LABELS,
  GENDER_LABELS,
  GENETIC_LABELS,
  labelOf,
  OBJECTIVE_LABELS,
  ORIGIN_LABELS,
  STATUS_LABELS,
} from './labels';
import { animalSpeciesName, nameOf } from './names';
import { latestWeighing, weighingNote } from './weighing';

/** One row in the animal overview section; `value` is `null` when not informed. */
export interface OverviewItem {
  term: string;
  value: string | null;
  always?: boolean;
}

/** Catalogs and related rows needed to render an animal's overview. */
export type OverviewData = Pick<
  ManagementDataSnapshot,
  'animals' | 'species' | 'races' | 'properties' | 'herds' | 'batches' | 'weightEvents'
>;

function kg(value: number | null | undefined): string | null {
  return value === null || value === undefined ? null : formatKg(value);
}

/** Origin label of an animal record: `"IAGRO"` when mirrored, else `"FAMACHApp"`. */
export function animalOrigin(animal: AnimalRecord): string {
  return animal.iagroId ? 'IAGRO' : 'FAMACHApp';
}

/** All overview rows for `animal`, falling back to the latest weighing for current weight. */
export function overviewItems(animal: AnimalRecord, data: OverviewData): OverviewItem[] {
  const parent = (id: string | null | undefined): string | null => {
    if (!id) return null;
    const found = data.animals.find((item) => item.id === id);
    return found ? (found.name ?? found.earringIdentification ?? 'Sem identificação') : null;
  };
  const date = (iso: string | null | undefined): string | null =>
    iso ? formatIsoDate(iso) : null;
  const weighing = latestWeighing(animal.id, data.weightEvents);
  const status = [labelOf(STATUS_LABELS, animal.status), animal.statusDescription]
    .filter(Boolean)
    .join(' — ');

  return [
    { term: 'Brinco', value: animal.earringIdentification ?? null, always: true },
    { term: 'Espécie', value: animalSpeciesName(animal, data.species), always: true },
    { term: 'Raça', value: nameOf(data.races, animal.raceId) },
    { term: 'Sexo', value: labelOf(GENDER_LABELS, animal.gender) },
    { term: 'Categoria', value: labelOf(CATEGORY_LABELS, animal.category) },
    { term: 'Propriedade', value: nameOf(data.properties, animal.propertyId) },
    { term: 'Rebanho', value: nameOf(data.herds, animal.herdId) },
    { term: 'Lote', value: nameOf(data.batches, animal.batchId) },
    { term: 'Finalidade', value: labelOf(OBJECTIVE_LABELS, animal.objective) },
    { term: 'Situação', value: status || null },
    { term: 'Origem', value: labelOf(ORIGIN_LABELS, animal.origin) },
    { term: 'Nascimento', value: date(animal.birthDate) },
    { term: 'Desmame', value: date(animal.birthWeaning) },
    { term: 'Peso ao nascer', value: kg(animal.birthWeight) },
    {
      term: 'Peso atual',
      value: kg(animal.weight) ?? (weighing ? weighingNote(weighing) : null),
    },
    { term: 'Tipo de parto', value: labelOf(CHILDBIRTH_LABELS, animal.childbirthType) },
    { term: 'Composição genética', value: labelOf(GENETIC_LABELS, animal.geneticComposition) },
    { term: 'Pai', value: parent(animal.fatherId) },
    { term: 'Mãe', value: parent(animal.motherId) },
    { term: 'Origem do cadastro', value: animalOrigin(animal), always: true },
  ];
}

/** Filters overview rows to informed or always-visible items unless `showAll` is set. */
export function visibleItems(
  items: readonly OverviewItem[],
  showAll: boolean
): OverviewItem[] {
  return showAll ? [...items] : items.filter((item) => item.always || item.value);
}
