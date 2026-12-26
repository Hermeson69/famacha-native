/**
 * FAMACHApp brand tokens, ported from the PWA (`famachapp-pwa/src/styles/tokens.ts`).
 *
 * `BRAND_COLORS` are the seeds the SDK's `createTheme` derives ramps from;
 * `SURFACE_COLORS` pin the surfaces and text instead of using the SDK's derived
 * grays: light matches the PWA, dark is neutral black (the PWA's is green-tinted).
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
    gray: '#9A9A9A',
  },
} as const;

export const SURFACE_COLORS = {
  light: {
    background: '#FFFFFF',
    surface: '#FFFFFF',
    surfaceSubtle: '#EBF1ED',
    border: '#D8DEDB',
    text: '#0E1A14',
    textSecondary: '#3F4A45',
    textMuted: '#6B7572',
    accent: '#1B6E48',
    accentTint: '#DDF0E6',
    primarySolid: '#1B6E48',
    primaryOnSolid: '#FFFFFF',
  },
  dark: {
    background: '#000000',
    surface: '#121212',
    surfaceSubtle: '#1E1E1E',
    border: '#2E2E2E',
    text: '#F5F5F5',
    textSecondary: '#D0D0D0',
    textMuted: '#9A9A9A',
    accent: '#48BC74',
    accentTint: '#1F4030',
    primarySolid: '#48BC74',
    primaryOnSolid: '#101828',
  },
} as const;

/**
 * The PWA "VERSÃO DEMO" pill. Its orange border and text are `:root`-only
 * tokens in the PWA (they do not flip), only the soft fill does.
 */
export const DEMO_PILL_COLORS = {
  light: { border: '#E07F2B', background: '#FCE9D5', text: '#B05E16' },
  dark: { border: '#E07F2B', background: '#3A2916', text: '#B05E16' },
} as const;

/**
 * Soft background tints matching `--color-*-soft` in the PWA `tokens.css`.
 */
export const SOFT_COLORS = {
  light: {
    primary: '#DDF0E6',
    accent: '#FCE9D5',
    vermifugar: '#FBDADA',
    naoVermifugar: '#D6EFE0',
    info: '#DCE9FE',
  },
  dark: {
    primary: '#1F4030',
    accent: '#3A2916',
    vermifugar: '#3F1818',
    naoVermifugar: '#1F4030',
    info: '#1A2A40',
  },
} as const;

/**
 * Colours that do not flip with the theme: the numbered-step accents of the
 * onboarding, drawn over their own tinted badge.
 */
export const FIXED_COLORS = {
  onBrand: '#FFFFFF',
  scrim: '#000000',
  stepBlue: '#2196F3',
  stepPurple: '#9C27B0',
  stepGreen: '#388E3C',
} as const;

/** Levels 1-5 of the FAMACHA scale (`VetScorePicker`), from healthy red to pale. */
export const FAMACHA_SCALE_COLORS = {
  1: '#C92A2A',
  2: '#E66B4F',
  3: '#E89B5B',
  4: '#F2B98C',
  5: '#F8D6BD',
} as const;

/** PWA type scale (`FONT_TOKENS.size`) used by the ported screens. */
export const FONT_SIZES = {
  headingMd: 22,
  headingSm: 18,
  title: 17,
  textMedium: 14,
  textSmall: 13,
  textXs: 12,
  textTiny: 11,
} as const;

/** Boot screen green, light and dark. Keep equal to `expo-splash-screen` in app.json. */
export const SPLASH_BACKGROUND = '#165A3B';
