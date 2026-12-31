import { InfoCircleIcon } from '@solar-icons/react-native/linear/info-circle';
import { LoginIcon } from '@solar-icons/react-native/linear/login';
import { LogoutIcon } from '@solar-icons/react-native/linear/logout';
import { MoonIcon } from '@solar-icons/react-native/linear/moon';
import { TestTubeIcon } from '@solar-icons/react-native/linear/test-tube';
import { UserIcon } from '@solar-icons/react-native/linear/user';
import { router } from 'expo-router';
import { useCallback, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useStyles, useTheme, useUserPreferences } from 'tempest-react-native-sdk';
import { AppBar, Card, ConfirmDialog, ThemedText } from 'tempest-react-native-sdk/ui';

import { accountDisplayName, auth, useAuthStore } from '@/core/auth';
import { APP_VERSION, routes } from '@/core/constants';
import { endManagementSession, useSyncStore } from '@/features/management';
import { SelectField } from '@/shared/components';
import { useAppStore } from '@/shared/stores/appStore';

import { SettingsRow } from '../../components/SettingsRow';
import { PROFILE_TEXTS, THEME_OPTIONS, USER_TYPE_OPTIONS } from '../../data';
import { createStyles } from './styles.module';

const subscribeToAuthHydration = (onChange: () => void) =>
  useAuthStore.persist.onFinishHydration(onChange);
const isAuthHydrated = () => useAuthStore.persist.hasHydrated();

/** Whether the stored session was already read from secure storage. */
function useAuthHydrated(): boolean {
  return useSyncExternalStore(subscribeToAuthHydration, isAuthHydrated, isAuthHydrated);
}

/**
 * Profile and settings tab: identity summary, account sign-in/sign-out,
 * theme and user type preferences, app version, and onboarding guide replay.
 */
export function ProfileScreen() {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { themePreference, setThemePreference, resetOnboarding } = useUserPreferences();
  const userType = useAppStore((state) => state.userType);
  const setUserType = useAppStore((state) => state.setUserType);

  const authHydrated = useAuthHydrated();
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const displayName = accountDisplayName(user);
  const pendingCount = useSyncStore((state) => state.pending);
  const rejectedCount = useSyncStore((state) => state.rejected);
  const overlapCount = useSyncStore((state) => state.overlap);
  const refreshPending = useSyncStore((state) => state.refreshPending);
  const unsyncedCount = Math.max(0, pendingCount + rejectedCount - overlapCount);

  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const loggingOutRef = useRef(false);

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

  const handleOpenLogoutConfirm = useCallback(() => {
    setLogoutConfirmOpen(true);
    void refreshPending().catch(() => undefined);
  }, [refreshPending]);

  const handleConfirmLogout = useCallback(async () => {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    setLoggingOut(true);
    try {
      try {
        await endManagementSession();
      } catch {
        // Still sign out even if clearing local management data fails.
      }
      try {
        await auth.logout();
      } catch {
        // Local session may already be cleared even when remote logout fails.
      }
    } finally {
      loggingOutRef.current = false;
      setLogoutConfirmOpen(false);
      setLoggingOut(false);
    }
  }, []);

  const logoutDescription =
    unsyncedCount > 0
      ? `${PROFILE_TEXTS.logoutDialogDescription} ${
          unsyncedCount === 1
            ? PROFILE_TEXTS.logoutPendingOne
            : PROFILE_TEXTS.logoutPendingMany(unsyncedCount)
        }`
      : PROFILE_TEXTS.logoutDialogDescription;

  const handleCancelLogout = useCallback(() => {
    if (loggingOutRef.current) return;
    setLogoutConfirmOpen(false);
  }, []);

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
          {authHydrated && isAuthenticated && displayName ? (
            <ThemedText style={styles.accountName}>{displayName}</ThemedText>
          ) : null}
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
              <SelectField
                variant="chip"
                aria-label={PROFILE_TEXTS.themeAriaLabel}
                options={THEME_OPTIONS}
                value={themePreference}
                onChange={handleThemeChange}
              />
            </SettingsRow>
            <View style={styles.divider} />
            <SettingsRow icon={UserIcon} label={PROFILE_TEXTS.userTypeLabel}>
              <SelectField
                variant="chip"
                aria-label={PROFILE_TEXTS.userTypeAriaLabel}
                options={USER_TYPE_OPTIONS}
                value={userType}
                onChange={handleUserTypeChange}
              />
            </SettingsRow>
          </Card>
        </View>

        {authHydrated ? (
          <View style={styles.section}>
            <ThemedText accessibilityRole="header" style={styles.sectionTitle}>
              {PROFILE_TEXTS.accountTitle}
            </ThemedText>
            <Card variant="outlined" padding="none" style={styles.card}>
              {isAuthenticated ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={handleOpenLogoutConfirm}
                  style={({ pressed }) => pressed && styles.rowPressed}>
                  <SettingsRow
                    icon={LogoutIcon}
                    label={PROFILE_TEXTS.logoutLabel}
                    hint={PROFILE_TEXTS.logoutHint}
                    tone="danger"
                  />
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setLogoutConfirmOpen(false);
                    router.push(routes.login);
                  }}
                  style={({ pressed }) => pressed && styles.rowPressed}>
                  <SettingsRow icon={LoginIcon} label={PROFILE_TEXTS.loginLabel} />
                </Pressable>
              )}
            </Card>
          </View>
        ) : null}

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
            {__DEV__ ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(routes.visionLab)}
                style={({ pressed }) => pressed && styles.rowPressed}>
                <SettingsRow icon={InfoCircleIcon} label={PROFILE_TEXTS.visionLabLabel} />
              </Pressable>
            ) : null}
          </Card>
        </View>
      </ScrollView>

      <ConfirmDialog
        // The local session ends before the API answers; do not keep the user waiting.
        open={logoutConfirmOpen && isAuthenticated}
        variant="danger"
        title={PROFILE_TEXTS.logoutDialogTitle}
        description={logoutDescription}
        confirmLabel={PROFILE_TEXTS.logoutConfirmLabel}
        cancelLabel={PROFILE_TEXTS.logoutCancelLabel}
        loading={loggingOut}
        onConfirm={() => {
          void handleConfirmLogout();
        }}
        onCancel={handleCancelLogout}
      />
    </View>
  );
}
