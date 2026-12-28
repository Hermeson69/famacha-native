import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, screen } from '@testing-library/react-native';
import React from 'react';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';
import { ToastProvider } from 'tempest-react-native-sdk/ui';

import { SessionExpiredNotice } from '../SessionExpiredNotice';

let expiredListener: (() => void) | null = null;
const mockUnsubscribe = jest.fn();

jest.mock('@/core/auth', () => ({
  onSessionExpired: jest.fn((listener: () => void) => {
    expiredListener = listener;
    return mockUnsubscribe;
  }),
}));

function TestToastWrapper({ children }: React.PropsWithChildren) {
  return <ToastProvider>{children}</ToastProvider>;
}

describe('SessionExpiredNotice', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    expiredListener = null;
  });

  it('shows session expired info toast once when onSessionExpired fires and unsubscribes on unmount', async () => {
    const { unmount } = await renderWithTempestProviders(<SessionExpiredNotice />, {
      wrapper: TestToastWrapper,
    });

    expect(expiredListener).not.toBeNull();

    await act(async () => {
      expiredListener?.();
    });

    const messages = await screen.findAllByText(
      'Sua sessão expirou. Entre novamente para continuar.'
    );
    expect(messages).toHaveLength(1);

    await unmount();
    expect(mockUnsubscribe).toHaveBeenCalledTimes(1);
  });
});
