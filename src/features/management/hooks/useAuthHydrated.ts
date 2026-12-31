import { useSyncExternalStore } from 'react';

import { useAuthStore } from '@/core/auth';

const subscribeToAuthHydration = (onChange: () => void) =>
  useAuthStore.persist.onFinishHydration(onChange);
const isAuthHydrated = () => useAuthStore.persist.hasHydrated();

/** Whether the persisted auth session has finished hydrating from storage. */
export function useAuthHydrated(): boolean {
  return useSyncExternalStore(subscribeToAuthHydration, isAuthHydrated, isAuthHydrated);
}
