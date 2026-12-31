import { isApiConfigured, useAuthStore } from '@/core/auth';

type SyncRequester = () => void;
type VerminoseReload = () => Promise<void> | void;

let syncRequester: SyncRequester | null = null;
let verminoseReload: VerminoseReload | null = null;

/** Registers the sync trigger without creating a `historyStore -> syncStore` cycle. */
export function registerHistorySyncRequester(requester: SyncRequester): void {
  syncRequester = requester;
}

/** Registers a callback to reload in-memory management stores after unlinking verminoses. */
export function registerVerminoseReload(reloader: VerminoseReload): void {
  verminoseReload = reloader;
}

/** Requests a sync round only when an account is signed in and the API is configured. */
export function requestHistorySync(): void {
  if (!useAuthStore.getState().isAuthenticated || !isApiConfigured) return;
  syncRequester?.();
}

/** Notifies registered listeners that local verminose links were updated. */
export function notifyVerminosesUnlinked(): void {
  void verminoseReload?.();
}
