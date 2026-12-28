import type { FamachaRecommendation, VetScore } from '@/features/history';

const SCORES: Readonly<Record<string, VetScore>> = { '1': 1, '2': 2, '3': 3, '4': 4, '5': 5 };

/**
 * Maps the classifier label to a deworming decision, as the PWA does. An
 * unknown label recommends deworming, the safe side for the animal.
 */
export function decideRecommendation(rawClass: string): {
  recommendation: FamachaRecommendation;
  famachaScore?: VetScore;
} {
  const label = rawClass.trim().toLowerCase();
  const digit = /^(?:famacha[_\s-]?)?([1-5])$/.exec(label)?.[1];
  const score = digit ? SCORES[digit] : undefined;
  if (score) {
    return {
      recommendation: score <= 2 ? 'nao_vermifugar' : 'vermifugar',
      famachaScore: score,
    };
  }
  const healthy = ['nao', 'não', 'healthy', 'not_deworm', 'no_deworm'];
  return {
    recommendation: healthy.some((word) => label.includes(word)) ? 'nao_vermifugar' : 'vermifugar',
  };
}
