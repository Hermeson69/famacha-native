import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { useOnline } from 'tempest-react-native-sdk/offline';

import { isApiConfigured, useAuthStore } from '@/core/auth';
import { useIsAppActive } from '@/shared/hooks/useIsAppActive';

import { startManagementSession, useSyncStore } from '../../stores';

const FOREGROUND_SYNC_INTERVAL_MS = 5 * 60 * 1000;

const subscribeToAuthHydration = (onChange: () => void) =>
  useAuthStore.persist.onFinishHydration(onChange);
const isAuthHydrated = () => useAuthStore.persist.hasHydrated();

function useAuthHydrated(): boolean {
  return useSyncExternalStore(subscribeToAuthHydration, isAuthHydrated, isAuthHydrated);
}

/**
 * Headless sync coordinator mounted in the root layout. Starts the management
 * session once per authenticated account and triggers sync on reconnect or
 * foreground return after more than 5 minutes since the last attempt.
 */
export function ManagementSync() {
  const authHydrated = useAuthHydrated();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);
  const online = useOnline();
  const isActive = useIsAppActive();

  const accountId = authHydrated && isAuthenticated && isApiConfigured ? (user?.id ?? null) : null;
  const startedAccountRef = useRef<string | null>(null);
  const prevOnlineRef = useRef(online);
  const prevActiveRef = useRef(isActive);

  const ensureSessionStarted = useCallback((id: string) => {
    startedAccountRef.current = id;
    void startManagementSession(id).catch((error) => {
      if (startedAccountRef.current === id) {
        startedAccountRef.current = null;
      }
      if (__DEV__) {
        console.warn('Failed to start management session:', error);
      }
    });
  }, []);

  useEffect(() => {
    if (!accountId) {
      startedAccountRef.current = null;
      return;
    }
    if (startedAccountRef.current === accountId) return;
    ensureSessionStarted(accountId);
  }, [accountId, ensureSessionStarted]);

  useEffect(() => {
    const wasOnline = prevOnlineRef.current;
    prevOnlineRef.current = online;
    if (!wasOnline && online && accountId) {
      if (startedAccountRef.current !== accountId) {
        ensureSessionStarted(accountId);
        return;
      }
      void useSyncStore.getState().flush('online-event');
    }
  }, [online, accountId, ensureSessionStarted]);

  useEffect(() => {
    const wasActive = prevActiveRef.current;
    prevActiveRef.current = isActive;
    if (!wasActive && isActive && accountId) {
      if (startedAccountRef.current !== accountId) {
        ensureSessionStarted(accountId);
        return;
      }
      const { lastAttemptAt } = useSyncStore.getState();
      if (lastAttemptAt !== null && Date.now() - lastAttemptAt > FOREGROUND_SYNC_INTERVAL_MS) {
        void useSyncStore.getState().flush('foreground');
      }
    }
  }, [isActive, accountId, ensureSessionStarted]);

  return null;
}
