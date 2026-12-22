import type { Species } from '../types';

export type FilterValue =
  | 'todos'
  | 'vermifugar'
  | 'nao_vermifugar'
  | 'validados'
  | 'pendentes';

/**
 * Colour family of a quick-filter chip.
 */
export type FilterTone = 'neutral' | 'danger' | 'success' | 'info' | 'warning';

export interface FilterOption {
  value: FilterValue;
  label: string;
  tone: FilterTone;
}

/**
 * Quick-filter chips shown above the history list.
 */
export const FILTER_OPTIONS: readonly FilterOption[] = [
  { value: 'todos', label: 'Todos', tone: 'neutral' },
  { value: 'vermifugar', label: 'Vermifugar', tone: 'danger' },
  { value: 'nao_vermifugar', label: 'Não Vermifugar', tone: 'success' },
  { value: 'validados', label: 'Validados', tone: 'info' },
  { value: 'pendentes', label: 'Pendentes', tone: 'warning' },
];

/**
 * Advanced filter state matching the bottom-sheet filter controls.
 */
export interface AdvancedFilter {
  /** ISO `yyyy-MM-dd` lower bound (inclusive). `null` = no lower bound. */
  dateStart: string | null;
  /** ISO `yyyy-MM-dd` upper bound (inclusive — full day). `null` = open. */
  dateEnd: string | null;
  /** When non-empty, keep only records whose species is in this set. */
  species: ReadonlySet<Species>;
  /** Minimum classification confidence (0..1). 0 = no minimum. */
  minConfidence: number;
}

export interface HistoryStats {
  total: number;
  vermifugar: number;
  naoVermifugar: number;
  validated: number;
}

/**
 * Confidence-comparison tolerance so the 100% slider step keeps scores that
 * round to 100% (>= 99.9%).
 */
export const CONFIDENCE_EPSILON = 0.001;
