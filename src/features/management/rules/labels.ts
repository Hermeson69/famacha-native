import { listStates } from 'tempest-react-native-sdk/br';
import type { OptionEntry } from 'tempest-react-native-sdk/ui';

import type {
  AnimalGender,
  FoodManagementType,
  MedicineType,
  ProductionObjective,
} from '../types';

/** One enum option, optionally restricted to one sex (`category`). */
export interface EnumOption extends OptionEntry {
  gender?: AnimalGender;
}

export const MISSING_OPTION_LABEL = 'Não encontrado neste aparelho';

export const GENDER_LABELS: readonly EnumOption[] = [
  { value: 'FEMALE', label: 'Fêmea' },
  { value: 'MALE', label: 'Macho' },
];

export const CATEGORY_LABELS: readonly EnumOption[] = [
  { value: 'MALE_KID', label: 'Cabrito', gender: 'MALE' },
  { value: 'FEMALE_KID', label: 'Cabrita', gender: 'FEMALE' },
  { value: 'RAM_LAMB', label: 'Borrego', gender: 'MALE' },
  { value: 'EWE_LAMB', label: 'Borrega', gender: 'FEMALE' },
  { value: 'MARRAO', label: 'Marrão', gender: 'MALE' },
  { value: 'MARRA', label: 'Marrã', gender: 'FEMALE' },
  { value: 'BREEDING_MALE', label: 'Reprodutor', gender: 'MALE' },
  { value: 'BREEDING_FEMALE', label: 'Matriz', gender: 'FEMALE' },
];

export const OBJECTIVE_LABELS: readonly EnumOption[] = [
  { value: 'PRODUCTION', label: 'Produção' },
  { value: 'REPRODUCTION', label: 'Reprodução' },
];

export const STATUS_LABELS: readonly EnumOption[] = [
  { value: 'ALIVE', label: 'Vivo' },
  { value: 'SOLD', label: 'Vendido' },
  { value: 'DEAD', label: 'Morto' },
  { value: 'THEFT', label: 'Furto' },
  { value: 'SLAUGHTER', label: 'Abatido' },
  { value: 'LOAN', label: 'Empréstimo' },
  { value: 'OTHER', label: 'Outro' },
];

export const ORIGIN_LABELS: readonly EnumOption[] = [
  { value: 'BORN_PROPERTY', label: 'Nascimento na propriedade' },
  { value: 'PURCHASE', label: 'Compra' },
  { value: 'LEASE', label: 'Arrendamento' },
];

export const CHILDBIRTH_LABELS: readonly EnumOption[] = [
  { value: 'SIMPLE', label: 'Simples' },
  { value: 'DOUBLE', label: 'Duplo' },
  { value: 'TRIPLE', label: 'Triplo' },
  { value: 'QUADRUPLE', label: 'Quádruplo' },
];

export const GENETIC_LABELS: readonly EnumOption[] = [
  { value: 'PUREBRED', label: 'Puro de origem' },
  { value: 'GRADED_PUREBRED', label: 'Puro por cruza' },
  { value: 'MIXED_BREED', label: 'Mestiço' },
];

export const FOOD_MANAGEMENT_LABELS: readonly EnumOption[] = [
  { value: 'EXTENSIVO', label: 'Extensivo' },
  { value: 'SEMI_INTENSIVO', label: 'Semi-intensivo' },
  { value: 'INTENSIVO', label: 'Intensivo' },
] satisfies readonly (EnumOption & { value: FoodManagementType })[];

export const PRODUCTION_OBJECTIVE_LABELS: readonly EnumOption[] = [
  { value: 'CARNE', label: 'Carne' },
  { value: 'LEITE', label: 'Leite' },
  { value: 'MISTO', label: 'Misto' },
] satisfies readonly (EnumOption & { value: ProductionObjective })[];

export const MEDICINE_TYPE_LABELS: readonly EnumOption[] = [
  { value: 'VACCINE', label: 'Vacina' },
  { value: 'ANTHELMINTIC', label: 'Vermífugo (anti-helmíntico)' },
  { value: 'ANTIBIOTIC', label: 'Antibiótico' },
  { value: 'SUPPLEMENT', label: 'Suplemento' },
] satisfies readonly (EnumOption & { value: MedicineType })[];

/** The 27 UFs as options formatted as `"PE — Pernambuco"`. */
export const UF_OPTIONS: readonly OptionEntry[] = listStates().map((state) => ({
  value: state.uf,
  label: `${state.uf} — ${state.name}`,
}));

/** PT-BR label of an enum value, the raw value if unknown, or `null` when unset. */
export function labelOf(
  options: readonly EnumOption[],
  value: string | null | undefined
): string | null {
  if (!value) return null;
  return options.find((option) => option.value === value)?.label ?? value;
}

/** Builds options from a list of records, preceded by an empty `""` option. */
export function recordOptions<TRow extends { id: string }>(
  rows: readonly TRow[],
  label: (row: TRow) => string,
  emptyLabel: string
): OptionEntry[] {
  return [{ value: '', label: emptyLabel }, ...rows.map((row) => ({ value: row.id, label: label(row) }))];
}

/** Builds options from an enum list, preceded by an empty `""` option. */
export function enumOptions(options: readonly EnumOption[], emptyLabel: string): OptionEntry[] {
  return [{ value: '', label: emptyLabel }, ...options.map(({ value, label }) => ({ value, label }))];
}

/**
 * Keeps a referenced id selectable when the target record is not present on this
 * device so saving an unrelated edit never drops the remote reference silently.
 */
export function withMissingOption(options: readonly OptionEntry[], value: string): OptionEntry[] {
  if (!value || options.some((option) => option.value === value)) {
    return [...options];
  }
  return [...options, { value, label: MISSING_OPTION_LABEL }];
}
