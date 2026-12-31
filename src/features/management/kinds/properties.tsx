import { Home2Icon } from '@solar-icons/react-native/linear/home-2';

import { SelectField } from '@/shared/components';

import {
  activeFilterCount,
  blockedReason,
  filterProperties,
  propertyDependents,
  type PropertyFilters,
  UF_OPTIONS,
} from '../rules';
import { usePropertyStore } from '../stores';
import type { PropertyRecord } from '../types';
import type { KindSpec } from './types';

const EMPTY_FILTERS: PropertyFilters = { query: '', state: '' };

function placeOf(property: PropertyRecord): string {
  const place = [property.city, property.state].filter(Boolean).join(' · ');
  return [place || 'Local não informado', property.isDefault ? 'Padrão' : null]
    .filter(Boolean)
    .join(' · ');
}

export const propertiesKind: KindSpec<PropertyRecord, PropertyFilters> = {
  id: 'properties',
  label: 'Propriedades',
  searchPlaceholder: 'Buscar propriedade ou cidade',
  createLabel: 'Nova propriedade',
  emptyTitle: 'Nenhuma propriedade',
  emptyDescription: 'Cadastre a propriedade onde ficam seus rebanhos e lotes.',
  emptyFilters: EMPTY_FILTERS,
  renderIcon: (size, color) => <Home2Icon size={size} color={color} />,
  getRecords: (data) => data.properties,
  reload: () => usePropertyStore.getState().load(),
  filter: filterProperties,
  countActiveFilters: (filters) => activeFilterCount({ ...filters }),
  renderFilters: (draft, set) => (
    <SelectField
      label="UF"
      value={draft.state}
      options={[{ value: '', label: 'Todas' }, ...UF_OPTIONS]}
      onChange={(state) => set({ state })}
    />
  ),
  title: (property) => property.name,
  subtitle: (property) => placeOf(property),
  deleteSubject: (property) => `a propriedade ${property.name}`,
  deleteBlocked: (property, data) =>
    blockedReason(propertyDependents(property.id, data)),
  deleteDetail: () => undefined,
  removeRecord: (property) => usePropertyStore.getState().remove(property.id),
};
