import { InfoCircleIcon } from '@solar-icons/react-native/bold-duotone/info-circle';
import { View } from 'react-native';
import {
  type ThemePreference,
  useStyles,
  useTheme,
  useUserPreferences,
} from 'tempest-react-native-sdk';
import { ScreenLayout } from 'tempest-react-native-sdk/layouts';
import { Button, Card, SegmentedControl, ThemedText } from 'tempest-react-native-sdk/ui';

import { THEME_OPTIONS } from '../../data';
import { createStyles } from './styles.module';

/**
 * Perfil tab. For now it carries what this migration step touches: the theme
 * preference (light / dark / system, persisted by the SDK) and the entry to
 * the onboarding, which replaces the PWA's "Sobre" link to `/info`.
 */
export function ProfileScreen() {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { themePreference, setThemePreference, resetOnboarding } = useUserPreferences();

  const changeTheme = (value: ThemePreference) => {
    void setThemePreference(value);
  };

  return (
    <ScreenLayout contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <ThemedText type="title">Perfil</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Aparência e informações do aplicativo.
        </ThemedText>
      </View>

      <Card padding="lg" style={styles.section}>
        <ThemedText type="smallBold">Tema do aplicativo</ThemedText>
        <SegmentedControl
          options={THEME_OPTIONS}
          value={themePreference}
          onChange={changeTheme}
        />
      </Card>

      <Card padding="lg" style={styles.section}>
        <ThemedText type="smallBold">Sobre o FAMACHApp</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Reveja como funciona a captura, a análise e as dicas de campo.
        </ThemedText>
        <Button
          label="Ver guia rápido"
          variant="secondary"
          leftIcon={<InfoCircleIcon size={18} color={theme.colors.accent} />}
          onPress={() => {
            void resetOnboarding();
          }}
        />
      </Card>
    </ScreenLayout>
  );
}
