import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, waitFor } from '@testing-library/react-native';
import type { SyncRunSummary, SyncTrigger } from 'tempest-react-native-sdk/offline';

import type { Account } from '@/core/auth';

process.env.EXPO_PUBLIC_FAMACHA_API_URL = 'https://api.famacha.test';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<typeof import('@react-native-async-storage/async-storage')>(
    '@react-native-async-storage/async-storage/jest/async-storage-mock'
  )
);

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

let mockOnline = true;
jest.mock('tempest-react-native-sdk/offline', () => {
  const actual = jest.requireActual<typeof import('tempest-react-native-sdk/offline')>(
    'tempest-react-native-sdk/offline'
  );
  return {
    ...actual,
    useOnline: () => mockOnline,
  };
});

let mockAppActive = true;
jest.mock('@/shared/hooks/useIsAppActive', () => ({
  useIsAppActive: () => mockAppActive,
}));

const mockEnsureOwner = jest.fn<(accountId: string) => Promise<void>>(async () => undefined);
const mockRequeueAllPending = jest.fn<() => Promise<void>>(async () => undefined);
const mockPendingCountAll = jest.fn<() => Promise<number>>(async () => 0);
const mockCountSyncAttention = jest.fn<
  () => Promise<{ pending: number; rejected: number; overlap: number }>
>(async () => ({ pending: 0, rejected: 0, overlap: 0 }));
const mockClearManagementData = jest.fn<() => Promise<void>>(async () => undefined);
const mockFlushAll = jest.fn<(trigger: SyncTrigger) => Promise<SyncRunSummary>>(async (trigger) => ({
  trigger,
  succeeded: 0,
  failed: 0,
  deferred: 0,
  durationMs: 0,
  skipped: false,
  lastError: null,
}));

jest.mock('../sync', () => ({
  ensureOwner: mockEnsureOwner,
  requeueAllPending: mockRequeueAllPending,
  pendingCountAll: mockPendingCountAll,
  countSyncAttention: mockCountSyncAttention,
  clearManagementData: mockClearManagementData,
  flushAll: mockFlushAll,
  propertySync: {},
  herdSync: {},
  batchSync: {},
  medicineSync: {},
  animalSync: {},
  verminoseSync: {},
  weightEventSync: {},
  clinicalOccurrenceSync: {},
  animalMovementSync: {},
  vaccineSync: {},
}));

const mockRefreshSpecies = jest.fn(async () => []);
const mockRefreshRaces = jest.fn(async () => []);

jest.mock('../api', () => {
  const actual = jest.requireActual<typeof import('../api')>('../api');
  return {
    ...actual,
    refreshSpeciesCatalog: mockRefreshSpecies,
    refreshRacesCatalog: mockRefreshRaces,
  };
});

const { useAuthStore } = jest.requireActual<typeof import('@/core/auth')>('@/core/auth');
const { ManagementSync } = jest.requireActual<typeof import('../components/ManagementSync')>(
  '../components/ManagementSync'
);
const { useSyncStore } = jest.requireActual<typeof import('../stores')>('../stores');

function setAuthState(user: Account | null) {
  useAuthStore.setState({
    user,
    token: user ? 'token-1' : null,
  });
}

async function waitForAuthHydration() {
  if (useAuthStore.persist.hasHydrated()) return;
  await new Promise<void>((resolve) => {
    useAuthStore.persist.onFinishHydration(() => resolve());
  });
}

describe('ManagementSync', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    await waitForAuthHydration();
    mockOnline = true;
    mockAppActive = true;
    useSyncStore.getState().reset();
    setAuthState(null);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('makes no sync or API calls when signed out', async () => {
    await render(<ManagementSync />);
    await new Promise((r) => setTimeout(r, 15));

    expect(mockEnsureOwner).not.toHaveBeenCalled();
    expect(mockFlushAll).not.toHaveBeenCalled();
    expect(mockRefreshSpecies).not.toHaveBeenCalled();
  });

  it('starts management session once per account and keeps data when session expires until another account signs in', async () => {
    const callOrder: string[] = [];

    mockEnsureOwner.mockImplementation(async (accountId: string) => {
      callOrder.push(`ensureOwner:${accountId}`);
    });
    mockFlushAll.mockImplementation(async (trigger: SyncTrigger) => {
      callOrder.push(`flush:${trigger}`);
      return {
        trigger,
        succeeded: 0,
        failed: 0,
        deferred: 0,
        durationMs: 0,
        skipped: false,
        lastError: null,
      };
    });

    setAuthState({ id: 'u1', email: 'u1@test.com', name: 'U1', isAdmin: false });
    const view = await render(<ManagementSync />);

    await waitFor(() => {
      expect(mockFlushAll).toHaveBeenCalledTimes(1);
    });
    expect(mockEnsureOwner).toHaveBeenCalledWith('u1');
    expect(callOrder.indexOf('ensureOwner:u1')).toBeLessThan(callOrder.indexOf('flush:boot'));

    // Re-rendering with same account does not restart session
    await view.rerender(<ManagementSync />);
    expect(mockEnsureOwner).toHaveBeenCalledTimes(1);

    // Session expires (signed out without explicit logout): data is NOT cleared
    await act(async () => {
      setAuthState(null);
    });
    await view.rerender(<ManagementSync />);
    expect(mockClearManagementData).not.toHaveBeenCalled();

    // Another account signs in -> ensureOwner runs before flush
    await act(async () => {
      setAuthState({ id: 'u2', email: 'u2@test.com', name: 'U2', isAdmin: false });
    });
    await view.rerender(<ManagementSync />);

    await waitFor(() => {
      expect(mockFlushAll).toHaveBeenCalledTimes(2);
    });
    expect(mockEnsureOwner).toHaveBeenNthCalledWith(2, 'u2');
    expect(callOrder.lastIndexOf('ensureOwner:u2')).toBeLessThan(
      callOrder.lastIndexOf('flush:boot')
    );
  });

  it('flushes when connectivity comes back online and when returning to foreground after >5 minutes', async () => {
    let fakeNow = 1_000_000;
    const nowSpy = jest.spyOn(Date, 'now').mockImplementation(() => fakeNow);

    mockOnline = false;
    setAuthState({ id: 'u1', email: 'u1@test.com', name: 'U1', isAdmin: false });

    const view = await render(<ManagementSync />);
    await waitFor(() => {
      expect(mockFlushAll).toHaveBeenCalledTimes(1);
    });
    expect(mockFlushAll).toHaveBeenLastCalledWith('boot');

    // Network comes back online
    mockOnline = true;
    await view.rerender(<ManagementSync />);
    await waitFor(() => {
      expect(mockFlushAll).toHaveBeenCalledTimes(2);
    });
    expect(mockFlushAll).toHaveBeenLastCalledWith('online-event');

    // Background -> foreground within 5 minutes: no flush
    mockAppActive = false;
    await view.rerender(<ManagementSync />);
    fakeNow += 4 * 60 * 1000;
    mockAppActive = true;
    await view.rerender(<ManagementSync />);
    await new Promise((r) => setTimeout(r, 15));
    expect(mockFlushAll).toHaveBeenCalledTimes(2);

    // Background -> foreground after > 5 minutes: flushes
    mockAppActive = false;
    await view.rerender(<ManagementSync />);
    fakeNow += 6 * 60 * 1000;
    mockAppActive = true;
    await view.rerender(<ManagementSync />);
    await waitFor(() => {
      expect(mockFlushAll).toHaveBeenCalledTimes(3);
    });
    expect(mockFlushAll).toHaveBeenLastCalledWith('foreground');

    nowSpy.mockRestore();
  });

  it('catches failed startManagementSession without unhandled rejection and retries on reconnect or foreground', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockEnsureOwner
      .mockRejectedValueOnce(new Error('sqlite init error'))
      .mockRejectedValueOnce(new Error('still failing'))
      .mockResolvedValue(undefined);

    mockOnline = false;
    setAuthState({ id: 'u1', email: 'u1@test.com', name: 'U1', isAdmin: false });

    const view = await render(<ManagementSync />);
    await waitFor(() => {
      expect(mockEnsureOwner).toHaveBeenCalledTimes(1);
    });
    expect(mockFlushAll).not.toHaveBeenCalled();

    // Reconnect retries startManagementSession (fails a second time, still handled)
    mockOnline = true;
    await view.rerender(<ManagementSync />);
    await waitFor(() => {
      expect(mockEnsureOwner).toHaveBeenCalledTimes(2);
    });

    // Foreground return retries startManagementSession and succeeds
    mockAppActive = false;
    await view.rerender(<ManagementSync />);
    mockAppActive = true;
    await view.rerender(<ManagementSync />);

    await waitFor(() => {
      expect(mockFlushAll).toHaveBeenCalledTimes(1);
    });
    expect(mockEnsureOwner).toHaveBeenCalledTimes(3);
    expect(mockFlushAll).toHaveBeenLastCalledWith('boot');
    warnSpy.mockRestore();
  });
});
