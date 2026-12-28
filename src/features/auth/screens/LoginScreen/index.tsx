import { Image, type ImageSource } from 'expo-image';
import { router } from 'expo-router';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, type TextInput, View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { KeyboardAwareScreen } from 'tempest-react-native-sdk/layouts';
import { Alert, AppBar, Button, Input, PasswordInput, ThemedText } from 'tempest-react-native-sdk/ui';

import { auth, describeLoginError, isApiConfigured, useAuthStore } from '@/core/auth';
import { APP_NAME, routes } from '@/core/constants';

import { LOGIN_TEXTS } from '../../data';
import { createStyles } from './styles.module';

const logoSource = require<ImageSource>('@/assets/images/logo.png');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

/**
 * Email and password sign-in screen for FAMACHApp accounts.
 */
export function LoginScreen() {
  const styles = useStyles(createStyles);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [didSignInHere, setDidSignInHere] = useState(false);

  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const submittingRef = useRef(false);
  const mountedRef = useRef(true);

  // Set on every run: a hidden screen has its effects torn down and re-run.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isAuthenticated && !didSignInHere) {
      router.replace(routes.profile);
    }
  }, [didSignInHere, isAuthenticated]);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace(routes.home);
  }, []);

  const handleEmailChange = useCallback((value: string) => {
    setEmail(value);
    setSubmitError(null);
  }, []);

  const handlePasswordChange = useCallback((value: string) => {
    setPassword(value);
    setSubmitError(null);
  }, []);

  const trimmedEmail = email.trim();
  const emailValid = isValidEmail(email);
  const showEmailError = (emailTouched || submitAttempted) && !emailValid;
  const emailError = showEmailError ? LOGIN_TEXTS.invalidEmail : undefined;
  const canSubmit = isApiConfigured && emailValid && password.length > 0;

  const handleSubmit = useCallback(async () => {
    if (submittingRef.current || !isApiConfigured) return;

    setSubmitAttempted(true);
    if (!emailValid || password.length === 0) return;

    submittingRef.current = true;
    setDidSignInHere(true);
    setSubmitting(true);
    setSubmitError(null);

    try {
      await auth.login({ email: trimmedEmail, password });
      if (!mountedRef.current) return;
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace(routes.profile);
      }
    } catch (error) {
      if (!mountedRef.current) return;
      setDidSignInHere(false);
      setSubmitError(describeLoginError(error));
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  }, [emailValid, password, trimmedEmail]);

  if (isAuthenticated && !didSignInHere) {
    return null;
  }

  return (
    <View style={styles.page}>
      <AppBar title={LOGIN_TEXTS.appBarTitle} showBack onBack={handleBack} />

      <KeyboardAwareScreen style={styles.keyboard}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <View style={styles.brand}>
              <Image
                source={logoSource}
                style={styles.logo}
                contentFit="cover"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
              <ThemedText style={styles.brandName}>{APP_NAME}</ThemedText>
            </View>

            <View style={styles.form}>
              <Input
                label={LOGIN_TEXTS.emailLabel}
                value={email}
                onChangeText={handleEmailChange}
                onBlur={() => setEmailTouched(true)}
                error={emailError}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => passwordRef.current?.focus()}
              />

              <PasswordInput
                ref={passwordRef}
                label={LOGIN_TEXTS.passwordLabel}
                value={password}
                onChangeText={handlePasswordChange}
                autoComplete="current-password"
                returnKeyType="go"
                onSubmitEditing={() => {
                  void handleSubmit();
                }}
              />

              {!isApiConfigured ? (
                <Alert
                  accessible
                  variant="warning"
                  description={LOGIN_TEXTS.apiUnconfigured}
                />
              ) : submitError ? (
                <Alert accessible variant="danger" description={submitError} />
              ) : null}

              <Button
                label={LOGIN_TEXTS.submitLabel}
                variant="primary"
                size="lg"
                fullWidth
                disabled={!canSubmit}
                loading={submitting}
                onPress={() => {
                  void handleSubmit();
                }}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAwareScreen>
    </View>
  );
}
