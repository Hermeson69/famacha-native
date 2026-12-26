import { InfoCircleIcon } from '@solar-icons/react-native/linear/info-circle';
import { MoonIcon } from '@solar-icons/react-native/linear/moon';
import { TestTubeIcon } from '@solar-icons/react-native/linear/test-tube';
import { UserIcon } from '@solar-icons/react-native/linear/user';
import { Pressable, ScrollView, View } from 'react-native';
import { useStyles, useTheme, useUserPreferences } from 'tempest-react-native-sdk';
import { AppBar, Card, Select, ThemedText } from 'tempest-react-native-sdk/ui';

import { APP_VERSION } from '@/core/constants';
import { useAppStore } from '@/shared/stores/appStore';

import { SettingsRow } from '../../components/SettingsRow';
import { PROFILE_TEXTS, THEME_OPTIONS, USER_TYPE_OPTIONS } from '../../data';
import { createStyles } from './styles.module';

/**
 * Profile and settings tab matching the PWA structure for features available
 * without authentication: identity summary, theme and user type preferences,
 * app version, and onboarding guide replay.
 */
export function ProfileScreen() {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { themePreference, setThemePreference, resetOnboarding } = useUserPreferences();
  const userType = useAppStore((state) => state.userType);
  const setUserType = useAppStore((state) => state.setUserType);

  const handleThemeChange = (value: string) => {
    const match = THEME_OPTIONS.find((option) => option.value === value);
    if (match) {
      void setThemePreference(match.value);
    }
  };

  const handleUserTypeChange = (value: string) => {
    const match = USER_TYPE_OPTIONS.find((option) => option.value === value);
    if (match) {
      setUserType(match.value);
    }
  };

  return (
    <View style={styles.page}>
      <AppBar
        bordered={false}
        style={styles.appBar}
        title={
          <ThemedText accessibilityRole="header" style={styles.headerTitle}>
            {PROFILE_TEXTS.appBarTitle}
          </ThemedText>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.identity}>
          <View
            style={styles.avatar}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants">
            <TestTubeIcon size={48} color={theme.colors.primaryOnSolid} />
          </View>
          <ThemedText style={styles.role}>
            {PROFILE_TEXTS.roles[userType]}
          </ThemedText>
          <View style={styles.badge}>
            <ThemedText style={styles.badgeText}>
              {PROFILE_TEXTS.badges[userType]}
            </ThemedText>
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText accessibilityRole="header" style={styles.sectionTitle}>
            {PROFILE_TEXTS.settingsTitle}
          </ThemedText>
          <Card variant="outlined" padding="none" style={styles.card}>
            <SettingsRow icon={MoonIcon} label={PROFILE_TEXTS.themeLabel}>
              <Select
                variant="chip"
                aria-label={PROFILE_TEXTS.themeAriaLabel}
                options={THEME_OPTIONS}
                value={themePreference}
                onChange={handleThemeChange}
              />
            </SettingsRow>
            <View style={styles.divider} />
            <SettingsRow icon={UserIcon} label={PROFILE_TEXTS.userTypeLabel}>
              <Select
                variant="chip"
                aria-label={PROFILE_TEXTS.userTypeAriaLabel}
                options={USER_TYPE_OPTIONS}
                value={userType}
                onChange={handleUserTypeChange}
              />
            </SettingsRow>
          </Card>
        </View>

        <View style={styles.section}>
          <ThemedText accessibilityRole="header" style={styles.sectionTitle}>
            {PROFILE_TEXTS.aboutTitle}
          </ThemedText>
          <Card variant="outlined" padding="none" style={styles.card}>
            <SettingsRow label={PROFILE_TEXTS.versionLabel}>
              <ThemedText style={styles.rowValue}>{APP_VERSION}</ThemedText>
            </SettingsRow>
            <View style={styles.divider} />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                void resetOnboarding();
              }}
              style={({ pressed }) => pressed && styles.rowPressed}>
              <SettingsRow icon={InfoCircleIcon} label={PROFILE_TEXTS.guideLabel} />
            </Pressable>
          </Card>
        </View>
      </ScrollView>
    </View>
  );
}
