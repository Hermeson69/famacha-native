import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

function subscribe(onChange: () => void): () => void {
  const subscription = AppState.addEventListener('change', onChange);
  return () => subscription.remove();
}

function getSnapshot(): boolean {
  return AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
}

function getServerSnapshot(): boolean {
  return true;
}

/**
 * Whether the app is in the foreground. `useSyncExternalStore` re-reads the
 * state right after subscribing, so a change that lands between render and
 * subscription (such as when a permission dialog closes) is not lost.
 */
export function useIsAppActive(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
