import { describe, expect, it } from '@jest/globals';

import { decideRecommendation } from '../recommendation';

describe('decideRecommendation', () => {
  it.each([
    ['deworm', 'vermifugar'],
    ['not_deworm', 'nao_vermifugar'],
    ['healthy', 'nao_vermifugar'],
    ['something else', 'vermifugar'],
  ])('maps %s to %s', (label, recommendation) => {
    expect(decideRecommendation(label)).toEqual({ recommendation });
  });

  it.each([
    ['famacha_2', 'nao_vermifugar', 2],
    ['famacha_3', 'vermifugar', 3],
    ['5', 'vermifugar', 5],
  ])('reads the score of %s', (label, recommendation, famachaScore) => {
    expect(decideRecommendation(label)).toEqual({ recommendation, famachaScore });
  });
});
