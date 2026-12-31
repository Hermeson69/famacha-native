import { UsersGroupRoundedIcon } from '@solar-icons/react-native/linear/users-group-rounded';

import { SelectField } from '@/shared/components';

import {
  activeFilterCount,
  blockedReason,
  enumOptions,
  filterHerds,
  FOOD_MANAGEMENT_LABELS,
  groupDependents,
  type HerdFilters,
  joinParts,
  labelOf,
  nameOf,
  PRODUCTION_OBJECTIVE_LABELS,
  recordOptions,
} from '../rules';
import { useHerdStore } from '../stores';
import type { HerdRecord } from '../types';
import type { KindSpec } from './types';

const EMPTY_FILTERS: HerdFilters = {
  query: '',
  propertyId: '',
  specieId: '',
  foodManagementType: '',
  productionObjective: '',
};

export const herdsKind: KindSpec<HerdRecord, HerdFilters> = {
  id: 'herds',
  label: 'Rebanhos',
  searchPlaceholder: 'Buscar rebanho',
  createLabel: 'Novo rebanho',
  emptyTitle: 'Nenhum rebanho',
  emptyDescription: 'Agrupe seus animais em rebanhos por espécie e manejo.',
  emptyFilters: EMPTY_FILTERS,
  renderIcon: (size, color) => <UsersGroupRoundedIcon size={size} color={color} />,
  getRecords: (data) => data.herds,
  reload: () => useHerdStore.getState().load(),
  filter: filterHerds,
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
        label="Espécie"
        value={draft.specieId}
        options={recordOptions(data.species, (s) => s.name, 'Todas')}
        onChange={(specieId) => set({ specieId })}
      />
      <SelectField
        label="Manejo alimentar"
        value={draft.foodManagementType}
        options={enumOptions(FOOD_MANAGEMENT_LABELS, 'Todos')}
        onChange={(foodManagementType) => set({ foodManagementType })}
      />
      <SelectField
        label="Finalidade"
        value={draft.productionObjective}
        options={enumOptions(PRODUCTION_OBJECTIVE_LABELS, 'Todas')}
        onChange={(productionObjective) => set({ productionObjective })}
      />
    </>
  ),
  title: (herd) => herd.name,
  subtitle: (herd, data) =>
    joinParts(
      nameOf(data.properties, herd.propertyId) ?? 'Sem propriedade',
      nameOf(data.species, herd.specieId),
      labelOf(FOOD_MANAGEMENT_LABELS, herd.foodManagementType),
      labelOf(PRODUCTION_OBJECTIVE_LABELS, herd.productionObjective)
    ),
  deleteSubject: (herd) => `o rebanho ${herd.name}`,
  deleteBlocked: (herd, data) =>
    blockedReason(groupDependents('herdId', herd.id, data.animals, data.vaccines)),
  deleteDetail: () => undefined,
  removeRecord: (herd) => useHerdStore.getState().remove(herd.id),
};
