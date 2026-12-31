import { animalsKind } from './animals';
import { batchesKind } from './batches';
import { herdsKind } from './herds';
import { medicinesKind } from './medicines';
import { propertiesKind } from './properties';
import type { KindSpec, ManagementKind } from './types';

export { animalsKind, batchesKind, herdsKind, medicinesKind, propertiesKind };
export type { KindSpec, ManagementDataSnapshot, ManagementKind } from './types';

/** Ordered list of management tabs: most frequently used first. */
export const MANAGEMENT_KINDS: readonly KindSpec[] = [
  animalsKind as unknown as KindSpec,
  batchesKind as unknown as KindSpec,
  herdsKind as unknown as KindSpec,
  propertiesKind as unknown as KindSpec,
  medicinesKind as unknown as KindSpec,
];

export const KIND_SPECS: Readonly<Record<ManagementKind, KindSpec>> = {
  animals: animalsKind as unknown as KindSpec,
  batches: batchesKind as unknown as KindSpec,
  herds: herdsKind as unknown as KindSpec,
  properties: propertiesKind as unknown as KindSpec,
  medicines: medicinesKind as unknown as KindSpec,
};

/** Returns true only when `value` is one of the five own management kind keys. */
export function isManagementKind(value: string | null | undefined): value is ManagementKind {
  return typeof value === 'string' && Object.hasOwn(KIND_SPECS, value);
}

/** Resolves a route `?tab=` value to a valid {@link ManagementKind}, defaulting to `'animals'`. */
export function kindOf(value: string | null | undefined): ManagementKind {
  return isManagementKind(value) ? value : 'animals';
}
