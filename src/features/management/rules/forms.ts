import { randomUUID } from 'expo-crypto';

/** Field -> message of a form's validation; an absent key is a valid field. */
export type FormErrors<TField extends string> = Partial<Record<TField, string>>;

/** Longest name/city the famacha-api accepts on a property. */
export const PROPERTY_TEXT_MAX_LENGTH = 120;

/** Longest disease or medicine name the famacha-api accepts. */
export const EVENT_NAME_MAX_LENGTH = 120;

/** Longest ear tag the famacha-api accepts, in characters. */
export const EARRING_MAX_LENGTH = 50;

/** Whether a validation produced no error. */
export function isValid<TField extends string>(errors: FormErrors<TField>): boolean {
  return Object.values(errors).every((message) => !message);
}

/** Collapses inner whitespace and trims, matching famacha-api normalization. */
export function collapseSpaces(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/** Maps a blank select/input value to `null` for storage. */
export function nullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

/**
 * Bookkeeping of a record about to be saved: a new UUID and timestamps for
 * creation, or the existing record (preserving server/sync fields) for an edit.
 */
export function baseFields<TBase extends { id: string; createdAt: number; updatedAt: number }>(
  base: TBase | null
): TBase | { id: string; createdAt: number; updatedAt: number } {
  if (base) return base;
  const now = Date.now();
  return { id: randomUUID(), createdAt: now, updatedAt: now };
}

/** Today in the device's local calendar as `YYYY-MM-DD`. */
export function todayIso(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Converts an epoch timestamp to local `YYYY-MM-DD`. */
export function isoDateOf(timestamp: number): string {
  return todayIso(new Date(timestamp));
}

/** Formats a `YYYY-MM-DD` date as `dd/mm/aaaa`, or `—` when unset. */
export function formatIsoDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const [year, month, day] = iso.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
}

/** Drops undefined entries so `isValid` can inspect the result directly. */
export function compactErrors<TField extends string>(
  errors: Record<TField, string | undefined>
): Partial<Record<TField, string>> {
  const result: Partial<Record<TField, string>> = {};
  for (const [field, message] of Object.entries(errors) as [TField, string | undefined][]) {
    if (message) result[field] = message;
  }
  return result;
}
