import type { FamachaRecommendation, Species } from './types';

// Local mirror of the SDK's `formatPercent`: importing `tempest-react-native-sdk/utils`
// eagerly loads `ids.js` -> `expo-crypto`, which is not installed in this app.
function truncateDecimal(value: number, digits: number): number {
  const [mantissa, exponent = '0'] = String(value).split('e');
  const scaled = Math.trunc(Number(`${mantissa}e${Number(exponent) + digits}`));
  return Number(`${scaled}e${-digits}`) + 0;
}

/**
 * Human-readable PT-BR label for the binary FAMACHA decision.
 */
export function recommendationLabel(value: FamachaRecommendation): string {
  return value === 'vermifugar' ? 'Vermifugar' : 'Não Vermifugar';
}

/** Single source of truth for the species display label. */
export function speciesLabel(value: Species): string {
  return value === 'caprino' ? 'Caprino' : 'Ovino';
}

/**
 * Formats a confidence value (0..1) as a PT-BR percentage (`99,99%`),
 * truncated rather than rounded so near-1 scores never read as 100%.
 */
export function formatConfidence(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '—';
  const clamped = Math.min(1, Math.max(0, value));
  const truncated = truncateDecimal(clamped, decimals + 2);
  return new Intl.NumberFormat('pt-BR', {
    style: 'percent',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(truncated);
}

/**
 * Formats epoch milliseconds as `dd/mm/aaaa às hh:mm` in local time.
 */
export function formatDateTime(timestamp: number): string {
  const date = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(timestamp);
  const time = new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(timestamp);
  return `${date} às ${time}`;
}
