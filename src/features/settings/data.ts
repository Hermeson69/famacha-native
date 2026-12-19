import type { ThemePreference } from 'tempest-react-native-sdk';
import type { SegmentedControlOption } from 'tempest-react-native-sdk/ui';

export const THEME_OPTIONS: SegmentedControlOption<ThemePreference>[] = [
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
  { value: 'system', label: 'Sistema' },
];
