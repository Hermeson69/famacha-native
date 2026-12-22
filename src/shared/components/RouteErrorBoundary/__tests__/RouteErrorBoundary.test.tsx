import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';

import { RouteErrorBoundary } from '..';

const mockRouter = {
  replace: jest.fn(),
};

jest.mock('expo-router', () => ({
  router: {
    replace: (...args: unknown[]) => mockRouter.replace(...args),
  },
}));

describe('RouteErrorBoundary', () => {
  const originalDev = (globalThis as { __DEV__?: boolean }).__DEV__;

  beforeEach(() => {
    jest.clearAllMocks();
    (globalThis as { __DEV__?: boolean }).__DEV__ = true;
  });

  afterEach(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = originalDev;
  });

  it('shows Algo deu errado, calls retry on Tentar de novo, and replaces to / on Voltar ao início', async () => {
    const retry = jest.fn<() => Promise<void>>().mockResolvedValue(undefined);
    const error = new Error('Falha interna secreta');

    await renderWithTempestProviders(<RouteErrorBoundary error={error} retry={retry} />);

    expect(screen.getByText('Algo deu errado')).toBeOnTheScreen();
    expect(screen.getByText(/Falha interna secreta/)).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Tentar de novo'));
    expect(retry).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByText('Voltar ao início'));
    expect(mockRouter.replace).toHaveBeenCalledWith('/');
  });

  it('hides error.message when __DEV__ is false', async () => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    const retry = jest.fn<() => Promise<void>>().mockResolvedValue(undefined);
    const error = new Error('Detalhes internos não devem vazar');

    await renderWithTempestProviders(<RouteErrorBoundary error={error} retry={retry} />);

    expect(screen.getByText('Algo deu errado')).toBeOnTheScreen();
    expect(screen.queryByText(/Detalhes internos não devem vazar/)).toBeNull();
  });
});
