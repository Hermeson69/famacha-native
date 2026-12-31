import { LayersIcon } from '@solar-icons/react-native/linear/layers';

import { SelectField } from '@/shared/components';

import {
  activeFilterCount,
  type BatchFilters,
  blockedReason,
  filterBatches,
  groupDependents,
  joinParts,
  nameOf,
  recordOptions,
} from '../rules';
import { useBatchStore } from '../stores';
import type { BatchRecord } from '../types';
import type { KindSpec } from './types';

const EMPTY_FILTERS: BatchFilters = { query: '', propertyId: '' };

export const batchesKind: KindSpec<BatchRecord, BatchFilters> = {
  id: 'batches',
  label: 'Lotes',
  searchPlaceholder: 'Buscar lote ou descrição',
  createLabel: 'Novo lote',
  emptyTitle: 'Nenhum lote',
  emptyDescription: 'Cadastre lotes ou piquetes para organizar os animais no pasto.',
  emptyFilters: EMPTY_FILTERS,
  renderIcon: (size, color) => <LayersIcon size={size} color={color} />,
  getRecords: (data) => data.batches,
  reload: () => useBatchStore.getState().load(),
  filter: filterBatches,
  countActiveFilters: (filters) => activeFilterCount({ ...filters }),
  renderFilters: (draft, set, data) => (
    <SelectField
      label="Propriedade"
      value={draft.propertyId}
      options={recordOptions(data.properties, (p) => p.name, 'Todas')}
      onChange={(propertyId) => set({ propertyId })}
    />
  ),
  title: (batch) => batch.name,
  subtitle: (batch, data) =>
    joinParts(nameOf(data.properties, batch.propertyId) ?? 'Sem propriedade', batch.description),
  deleteSubject: (batch) => `o lote ${batch.name}`,
  deleteBlocked: (batch, data) =>
    blockedReason(groupDependents('batchId', batch.id, data.animals)),
  deleteDetail: () => undefined,
  removeRecord: (batch) => useBatchStore.getState().remove(batch.id),
};
