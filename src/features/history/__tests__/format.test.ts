import { describe, expect, it } from '@jest/globals';

import {
  formatConfidence,
  formatDateTime,
  recommendationLabel,
  speciesLabel,
} from '../format';

describe('history formatting', () => {
  it('truncates confidence without rounding up', () => {
    expect(formatConfidence(0.99996)).toBe('99,99%');
    expect(formatConfidence(0.9999, 0)).toBe('99%');
    expect(formatConfidence(Number.NaN)).toBe('—');
  });

  it('formats timestamps as dd/mm/aaaa às hh:mm', () => {
    const ts = new Date(2026, 2, 31, 15, 24).getTime();
    expect(formatDateTime(ts)).toBe('31/03/2026 às 15:24');
  });

  it('maps recommendation and species labels in PT-BR', () => {
    expect(recommendationLabel('vermifugar')).toBe('Vermifugar');
    expect(recommendationLabel('nao_vermifugar')).toBe('Não Vermifugar');
    expect(speciesLabel('ovino')).toBe('Ovino');
    expect(speciesLabel('caprino')).toBe('Caprino');
  });
});
