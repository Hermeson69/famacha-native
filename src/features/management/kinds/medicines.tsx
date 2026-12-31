import { PillIcon } from '@solar-icons/react-native/linear/pill';

import { SelectField } from '@/shared/components';

import {
  activeFilterCount,
  enumOptions,
  filterMedicines,
  joinParts,
  labelOf,
  MEDICINE_TYPE_LABELS,
  medicineBlockedReason,
  type MedicineFilters,
} from '../rules';
import { useMedicineStore } from '../stores';
import type { MedicineRecord } from '../types';
import type { KindSpec } from './types';

const EMPTY_FILTERS: MedicineFilters = { query: '', medicineType: '' };

function graceLabel(days: number | null): string | null {
  if (days === null) return null;
  return `Carência de ${days} ${days === 1 ? 'dia' : 'dias'}`;
}

export const medicinesKind: KindSpec<MedicineRecord, MedicineFilters> = {
  id: 'medicines',
  label: 'Medicamentos',
  searchPlaceholder: 'Buscar medicamento ou princípio ativo',
  createLabel: 'Novo medicamento',
  emptyTitle: 'Nenhum medicamento',
  emptyDescription:
    'Cadastre vacinas, vermífugos, antibióticos e suplementos para registrar as vacinações.',
  emptyFilters: EMPTY_FILTERS,
  renderIcon: (size, color) => <PillIcon size={size} color={color} />,
  getRecords: (data) => data.medicines,
  reload: () => useMedicineStore.getState().load(),
  filter: filterMedicines,
  countActiveFilters: (filters) => activeFilterCount({ ...filters }),
  renderFilters: (draft, set) => (
    <SelectField
      label="Tipo"
      value={draft.medicineType}
      options={enumOptions(MEDICINE_TYPE_LABELS, 'Todos')}
      onChange={(medicineType) => set({ medicineType })}
    />
  ),
  title: (medicine) => medicine.commercialName,
  subtitle: (medicine) =>
    joinParts(
      labelOf(MEDICINE_TYPE_LABELS, medicine.medicineType),
      medicine.activePrinciple,
      graceLabel(medicine.graceOfDaysPeriod)
    ),
  deleteSubject: (medicine) => `o medicamento ${medicine.commercialName}`,
  deleteBlocked: (medicine, data) => medicineBlockedReason(medicine.id, data.vaccines),
  deleteDetail: () => undefined,
  removeRecord: (medicine) => useMedicineStore.getState().remove(medicine.id),
};
