import { PawPrintIcon } from '@solar-icons/react-native/linear/paw-print';

import { useHistoryStore } from '@/features/history/historyStore';
import { SelectField } from '@/shared/components';

import {
  activeFilterCount,
  type AnimalFilters,
  animalLabel,
  animalRemovalDetail,
  animalRemovalImpact,
  animalSpeciesName,
  CATEGORY_LABELS,
  enumOptions,
  filterAnimals,
  GENDER_LABELS,
  joinParts,
  labelOf,
  nameOf,
  recordOptions,
  STATUS_LABELS,
} from '../rules';
import {
  useAnimalMovementStore,
  useAnimalStore,
  useClinicalOccurrenceStore,
  useVaccineStore,
  useVerminoseStore,
  useWeightEventStore,
} from '../stores';
import type { AnimalRecord } from '../types';
import type { KindSpec } from './types';

const EMPTY_FILTERS: AnimalFilters = {
  query: '',
  propertyId: '',
  herdId: '',
  batchId: '',
  specieId: '',
  gender: '',
  status: '',
};

export const animalsKind: KindSpec<AnimalRecord, AnimalFilters> = {
  id: 'animals',
  label: 'Animais',
  searchPlaceholder: 'Buscar por brinco ou nome',
  createLabel: 'Novo animal',
  emptyTitle: 'Nenhum animal',
  emptyDescription: 'Cadastre seus animais para ligar as análises FAMACHA a cada um.',
  emptyFilters: EMPTY_FILTERS,
  renderIcon: (size, color) => <PawPrintIcon size={size} color={color} />,
  getRecords: (data) => data.animals,
  reload: () => useAnimalStore.getState().load(),
  filter: filterAnimals,
  countActiveFilters: (filters) => activeFilterCount({ ...filters }),
  renderFilters: (draft, set, data) => (
    <>
      <SelectField
        label="Propriedade"
        value={draft.propertyId}
        options={recordOptions(data.properties, (p) => p.name, 'Todas')}
        onChange={(propertyId) => set({ propertyId })}
      />
      <SelectField
        label="Rebanho"
        value={draft.herdId}
        options={recordOptions(data.herds, (h) => h.name, 'Todos')}
        onChange={(herdId) => set({ herdId })}
      />
      <SelectField
        label="Lote"
        value={draft.batchId}
        options={recordOptions(data.batches, (b) => b.name, 'Todos')}
        onChange={(batchId) => set({ batchId })}
      />
      <SelectField
        label="Espécie"
        value={draft.specieId}
        options={recordOptions(data.species, (s) => s.name, 'Todas')}
        onChange={(specieId) => set({ specieId })}
      />
      <SelectField
        label="Sexo"
        value={draft.gender}
        options={enumOptions(GENDER_LABELS, 'Todos')}
        onChange={(gender) => set({ gender })}
      />
      <SelectField
        label="Situação"
        value={draft.status}
        options={enumOptions(STATUS_LABELS, 'Todas')}
        onChange={(status) => set({ status })}
      />
    </>
  ),
  title: (animal) => animalLabel(animal),
  subtitle: (animal, data) =>
    joinParts(
      animal.name && animal.earringIdentification
        ? `Brinco ${animal.earringIdentification}`
        : null,
      animalSpeciesName(animal, data.species),
      labelOf(GENDER_LABELS, animal.gender),
      labelOf(CATEGORY_LABELS, animal.category),
      nameOf(data.properties, animal.propertyId)
    ),
  deleteSubject: (animal) => `o animal ${animalLabel(animal)}`,
  deleteBlocked: () => null,
  deleteDetail: (animal, data) =>
    animalRemovalDetail(
      animalRemovalImpact(animal.id, {
        ...data,
        analyses: useHistoryStore.getState().records,
      })
    ),
  removeRecord: async (animal, data) => {
    const historyStore = useHistoryStore.getState();
    await historyStore.load();
    const history = useHistoryStore.getState();
    const impact = animalRemovalImpact(animal.id, {
      ...data,
      analyses: history.records,
    });
    const removeVerminose = useVerminoseStore.getState().remove;
    const removeWeight = useWeightEventStore.getState().remove;
    const removeClinical = useClinicalOccurrenceStore.getState().remove;
    const removeMovement = useAnimalMovementStore.getState().remove;
    const removeVaccine = useVaccineStore.getState().remove;
    const removeAnimal = useAnimalStore.getState().remove;

    for (const event of impact.verminoses) await removeVerminose(event.id);
    for (const event of impact.weightEvents) await removeWeight(event.id);
    for (const event of impact.clinicalOccurrences) await removeClinical(event.id);
    for (const event of impact.animalMovements) await removeMovement(event.id);
    for (const event of impact.vaccines) await removeVaccine(event.id);
    for (const analysis of impact.analyses) {
      await history.update(analysis.id, { linkedAnimalId: null });
    }
    await removeAnimal(animal.id);
  },
};
