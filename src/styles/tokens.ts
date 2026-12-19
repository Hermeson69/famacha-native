/**
 * FAMACHApp brand tokens, ported from the PWA (`famachapp-pwa/src/styles/tokens.ts`).
 *
 * Only the seeds go here: the SDK's `createTheme` derives every ramp, tint and
 * contrast-picked foreground from them (see `brandTheme.ts`).
 */
export const BRAND_COLORS = {
  light: {
    primary: '#1B6E48',
    accent: '#E07F2B',
    vermifugar: '#C92A2A',
    naoVermifugar: '#0F8147',
    info: '#2563EB',
    gray: '#5A6661',
  },
  dark: {
    primary: '#48BC74',
    accent: '#F0A85C',
    vermifugar: '#FF9696',
    naoVermifugar: '#5FCB85',
    info: '#7AB3FF',
    gray: '#94A19A',
  },
} as const;

/**
 * Colours that do not flip with the theme: the numbered-step accents of the
 * onboarding, drawn over their own tinted badge.
 */
export const FIXED_COLORS = {
  onBrand: '#FFFFFF',
  stepBlue: '#2196F3',
  stepPurple: '#9C27B0',
  stepGreen: '#388E3C',
} as const;
