import { describe, expect, it } from '@jest/globals';
import { createTheme } from 'tempest-react-native-sdk';

import { BRAND_THEME_OVERRIDES } from '../brandTheme';

describe('BRAND_THEME_OVERRIDES', () => {
  it('pins primarySolid and primaryOnSolid to brand greens in light and dark modes', () => {
    const light = createTheme('light', BRAND_THEME_OVERRIDES.light).colors;
    const dark = createTheme('dark', BRAND_THEME_OVERRIDES.dark).colors;

    expect(light.primarySolid).toBe('#1B6E48');
    expect(light.primaryOnSolid).toBe('#FFFFFF');
    expect(dark.primarySolid).toBe('#48BC74');
    expect(dark.primaryOnSolid).toBe('#101828');
  });
});
