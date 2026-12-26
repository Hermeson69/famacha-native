import { createTempestAuth, type TempestSessionEnd } from 'tempest-react-native-sdk/auth';

import { type Account, parseAccount } from './account';
import { FAMACHA_API_URL, isApiConfigured } from './config';

const sessionExpiredListeners = new Set<() => void>();

function notifySessionExpired(): void {
  for (const listener of [...sessionExpiredListeners]) {
    listener();
  }
}

function handleSessionEnd(reason: TempestSessionEnd): void {
  if (reason === 'refresh-failed' || reason === 'unauthorized') {
    notifySessionExpired();
  }
}

/**
 * FAMACHApp authentication client backed by `tempest-react-native-sdk/auth`
 * with tokens stored in `expo-secure-store` (Keychain / Keystore).
 */
export const auth = createTempestAuth<Account>({
  baseURL: FAMACHA_API_URL,
  loginPath: '/api/auth/login',
  refreshPath: '/api/auth/refresh',
  mePath: '/api/auth/me',
  logoutPath: '/api/auth/logout',
  storeName: 'famachapp-auth',
  parseUser: parseAccount,
  onSessionEnd: handleSessionEnd,
});

/** Reactive store hook holding `{ user, token, isAuthenticated }` and persist controls. */
export const useAuthStore = auth.useAuthStore;

function waitForHydration(): Promise<void> {
  if (useAuthStore.persist.hasHydrated()) {
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    useAuthStore.persist.onFinishHydration(resolve);
  });
}

/**
 * Waits for secure-storage hydration and attempts to refresh the persisted
 * session in the background. Never rejects, and keeps offline sessions intact.
 */
export async function restoreSession(): Promise<void> {
  try {
    await waitForHydration();
    if (!isApiConfigured) return;
    await auth.restore();
  } catch {
    // Session restoration must never fail app boot.
  }
}

/**
 * Subscribes to involuntary session termination (`refresh-failed` or
 * `unauthorized`), never firing on explicit `logout()`.
 *
 * @returns Unsubscribe callback.
 */
export function onSessionExpired(listener: () => void): () => void {
  sessionExpiredListeners.add(listener);
  return () => {
    sessionExpiredListeners.delete(listener);
  };
}
