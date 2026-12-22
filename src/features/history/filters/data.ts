import type { FamachaRecommendation, Species, VetScore } from '../types';

/** Quick filter: one FAMACHA level, or `null` for every record. */
export type FilterValue = VetScore | null;

export type ValidationFilter = 'validados' | 'pendentes';

/** Levels offered by the quick-filter chips above the history list. */
export const FAMACHA_LEVELS: readonly VetScore[] = [1, 2, 3, 4, 5];

/**
 * Advanced filter state matching the bottom-sheet filter controls.
 */
export interface AdvancedFilter {
  /** ISO `yyyy-MM-dd` lower bound (inclusive). `null` = no lower bound. */
  dateStart: string | null;
  /** ISO `yyyy-MM-dd` upper bound (inclusive — full day). `null` = open. */
  dateEnd: string | null;
  /** Selected recommendation filters (OR within this group). */
  recommendations: ReadonlySet<FamachaRecommendation>;
  /** Selected analyst-validation filters (OR within this group). */
  validationStatuses: ReadonlySet<ValidationFilter>;
  /** When non-empty, keep only records whose species is in this set. */
  species: ReadonlySet<Species>;
}
