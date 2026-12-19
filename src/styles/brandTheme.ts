import type { TempestProviderProps } from 'tempest-react-native-sdk';

import { BRAND_COLORS } from './tokens';

type ThemeOverrides = NonNullable<TempestProviderProps['themeOverrides']>;

/**
 * Brand overrides for the SDK theme, light and dark.
 *
 * `success`/`danger` are the recommendation pair (Não Vermifugar / Vermifugar),
 * so SDK status colours (Badge, toast, Alert) agree with the diagnosis, as in
 * the PWA's `BRAND_THEME`.
 */
export const BRAND_THEME_OVERRIDES: ThemeOverrides = {
  light: {
    primary: BRAND_COLORS.light.primary,
    gray: BRAND_COLORS.light.gray,
    success: BRAND_COLORS.light.naoVermifugar,
    danger: BRAND_COLORS.light.vermifugar,
    warning: BRAND_COLORS.light.accent,
    info: BRAND_COLORS.light.info,
  },
  dark: {
    primary: BRAND_COLORS.dark.primary,
    gray: BRAND_COLORS.dark.gray,
    success: BRAND_COLORS.dark.naoVermifugar,
    danger: BRAND_COLORS.dark.vermifugar,
    warning: BRAND_COLORS.dark.accent,
    info: BRAND_COLORS.dark.info,
  },
};
