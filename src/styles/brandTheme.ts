import type { TempestProviderProps } from 'tempest-react-native-sdk';

import { BRAND_COLORS, SURFACE_COLORS } from './tokens';

type ThemeOverrides = NonNullable<TempestProviderProps['themeOverrides']>;

/**
 * Brand overrides for the SDK theme, light and dark.
 *
 * The seeds (`primary`, statuses, `gray`) go through the SDK's `createTheme`
 * so every derived token (ramps, hover, focus ring) follows the brand; then
 * `colors` pins the surfaces and text to the PWA values. `success`/`danger`
 * are the recommendation pair (Não Vermifugar / Vermifugar), as in the PWA's
 * `BRAND_THEME`.
 */
export const BRAND_THEME_OVERRIDES: ThemeOverrides = {
  light: {
    primary: BRAND_COLORS.light.primary,
    gray: BRAND_COLORS.light.gray,
    success: BRAND_COLORS.light.naoVermifugar,
    danger: BRAND_COLORS.light.vermifugar,
    warning: BRAND_COLORS.light.accent,
    info: BRAND_COLORS.light.info,
    colors: SURFACE_COLORS.light,
  },
  dark: {
    primary: BRAND_COLORS.dark.primary,
    gray: BRAND_COLORS.dark.gray,
    success: BRAND_COLORS.dark.naoVermifugar,
    danger: BRAND_COLORS.dark.vermifugar,
    warning: BRAND_COLORS.dark.accent,
    info: BRAND_COLORS.dark.info,
    colors: SURFACE_COLORS.dark,
  },
};
