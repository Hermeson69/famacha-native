import { FAMACHA_SCALE_COLORS } from '@/styles';

import type { VetScore } from './types';

/** Colour of a 1-5 FAMACHA level; fixed, so the red-to-pale order holds in both themes. */
export function famachaColor(score: VetScore): string {
  return FAMACHA_SCALE_COLORS[score];
}
