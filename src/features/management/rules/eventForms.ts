/**
 * Validation shared by the animal-event forms, mirroring famacha-api rules
 * so rows accepted offline are not refused when pushed.
 */

/** Longest description or notes string accepted by famacha-api. */
export const DESCRIPTION_MAX_LENGTH = 1000;

/** Error message for a missing or future `YYYY-MM-DD` event date, or `undefined`. */
export function eventDateError(
  date: string,
  today: string,
  missing: string
): string | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return missing;
  if (date > today) return 'A data não pode ser no futuro';
  return undefined;
}

/** Parses a plain decimal in either PT-BR comma or dot notation, or `null`. */
export function decimalOf(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+([.,]\d+)?$/.test(trimmed)) return null;
  return Number(trimmed.replace(',', '.'));
}

/** Error message for a missing, invalid, or non-positive weight, or `undefined`. */
export function weightError(text: string): string | undefined {
  if (!text.trim()) return 'Informe o peso';
  const value = decimalOf(text);
  if (value === null || value <= 0) return 'O peso deve ser maior que zero';
  return undefined;
}

/** Error message when a 1-5 grade is unset or out of range, or `undefined`. */
export function gradeError(value: string): string | undefined {
  return /^[1-5]$/.test(value) ? undefined : 'Escolha de 1 a 5';
}

/** Error message when a description exceeds {@link DESCRIPTION_MAX_LENGTH}, or `undefined`. */
export function descriptionError(text: string): string | undefined {
  return text.trim().length > DESCRIPTION_MAX_LENGTH
    ? `Máximo de ${DESCRIPTION_MAX_LENGTH} caracteres`
    : undefined;
}
