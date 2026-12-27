import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import React, { Activity } from 'react';
import { TempestApiError } from 'tempest-react-native-sdk/http';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';

import { LoginScreen } from '../screens/LoginScreen';

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn<() => boolean>(),
};

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockRouter.push(...args),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
    back: (...args: unknown[]) => mockRouter.back(...args),
    canGoBack: () => mockRouter.canGoBack(),
  },
}));

jest.mock('expo-image', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  const { View: RNView } = jest.requireActual<typeof import('react-native')>('react-native');

  return {
    Image: (props: {
      source?: unknown;
      accessibilityElementsHidden?: boolean;
      importantForAccessibility?: 'auto' | 'yes' | 'no' | 'no-hide-descendants';
    }) =>
      ReactActual.createElement(RNView, {
        testID: 'login-logo',
        accessibilityElementsHidden: props.accessibilityElementsHidden,
        importantForAccessibility: props.importantForAccessibility,
      }),
  };
});

const mockAuthState = {
  isAuthenticated: false,
  isApiConfigured: true,
};

const mockLogin = jest.fn<(credentials: { email: string; password: string }) => Promise<null>>();

jest.mock('@/core/auth', () => {
  const actualErrors = jest.requireActual<typeof import('@/core/auth/errors')>(
    '@/core/auth/errors'
  );
  return {
    get isApiConfigured() {
      return mockAuthState.isApiConfigured;
    },
    auth: {
      login: (credentials: { email: string; password: string }) => mockLogin(credentials),
    },
    useAuthStore: <T,>(selector?: (state: { isAuthenticated: boolean }) => T) => {
      const state = { isAuthenticated: mockAuthState.isAuthenticated };
      return selector ? selector(state) : state;
    },
    describeLoginError: actualErrors.describeLoginError,
  };
});

describe('LoginScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuthState.isAuthenticated = false;
    mockAuthState.isApiConfigured = true;
    mockRouter.canGoBack.mockReturnValue(true);
    mockLogin.mockResolvedValue(null);
  });

  it('renders AppBar with Entrar title and navigates back or home when pressing Voltar', async () => {
    await renderWithTempestProviders(<LoginScreen />);

    expect(screen.getByRole('header', { name: 'Entrar' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);

    mockRouter.canGoBack.mockReturnValue(false);
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(mockRouter.replace).toHaveBeenCalledWith('/');
  });

  it('renders decorative logo and FAMACHApp title', async () => {
    await renderWithTempestProviders(<LoginScreen />);

    const logo = screen.getByTestId('login-logo', { includeHiddenElements: true });
    expect(logo).toBeOnTheScreen();
    expect(logo.props.accessibilityElementsHidden).toBe(true);
    expect(logo.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(screen.getByText('FAMACHApp')).toBeOnTheScreen();
  });

  it('configures email and password inputs and moves focus on Próximo and submits on Ir', async () => {
    await renderWithTempestProviders(<LoginScreen />);

    const emailInput = screen.getByLabelText('E-mail');
    const passwordInput = screen.getByLabelText('Senha');

    expect(emailInput.props.keyboardType).toBe('email-address');
    expect(emailInput.props.autoCapitalize).toBe('none');
    expect(emailInput.props.autoCorrect).toBe(false);
    expect(emailInput.props.autoComplete).toBe('email');
    expect(emailInput.props.returnKeyType).toBe('next');

    expect(passwordInput.props.autoComplete).toBe('current-password');
    expect(passwordInput.props.returnKeyType).toBe('go');
    expect(passwordInput.props.secureTextEntry).toBe(true);

    // Trigger submitEditing on email field to verify focus transfer does not submit
    await fireEvent.changeText(emailInput, 'ana@fazenda.com');
    await fireEvent(emailInput, 'submitEditing');
    expect(mockLogin).not.toHaveBeenCalled();

    // Trigger submitEditing ("Ir") on password field with valid data
    await fireEvent.changeText(passwordInput, 'segredo123');
    await fireEvent(passwordInput, 'submitEditing');

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: 'ana@fazenda.com',
        password: 'segredo123',
      });
    });
  });

  it('shows invalid email error only after blur or submit attempt, and trims email without trimming password', async () => {
    await renderWithTempestProviders(<LoginScreen />);

    const emailInput = screen.getByLabelText('E-mail');
    const passwordInput = screen.getByLabelText('Senha');

    await fireEvent.changeText(emailInput, 'invalido');
    expect(screen.queryByText('Informe um e-mail válido.')).toBeNull();

    await fireEvent(emailInput, 'blur');
    expect(screen.getByText('Informe um e-mail válido.')).toBeOnTheScreen();

    // Becomes valid once corrected
    await fireEvent.changeText(emailInput, '  ana@fazenda.com  ');
    expect(screen.queryByText('Informe um e-mail válido.')).toBeNull();

    // Password keeps leading/trailing spaces
    await fireEvent.changeText(passwordInput, '  senha com espacos  ');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith({
        email: 'ana@fazenda.com',
        password: '  senha com espacos  ',
      });
    });
  });

  it('shows invalid email error when submitting via keyboard Go with invalid email', async () => {
    await renderWithTempestProviders(<LoginScreen />);

    const emailInput = screen.getByLabelText('E-mail');
    const passwordInput = screen.getByLabelText('Senha');

    await fireEvent.changeText(emailInput, 'sem-arroba');
    await fireEvent.changeText(passwordInput, 'segredo');
    await fireEvent(passwordInput, 'submitEditing');

    expect(screen.getByText('Informe um e-mail válido.')).toBeOnTheScreen();
    expect(mockLogin).not.toHaveBeenCalled();
  });

  it('disables Entrar without valid email or password, shows loading, and prevents double submit', async () => {
    let resolveLogin!: () => void;
    mockLogin.mockImplementation(
      () =>
        new Promise<null>((resolve) => {
          resolveLogin = () => resolve(null);
        })
    );

    await renderWithTempestProviders(<LoginScreen />);

    const submitButton = screen.getByRole('button', { name: 'Entrar' });
    expect(submitButton).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'ana@fazenda.com');
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeDisabled();

    await fireEvent.changeText(screen.getByLabelText('Senha'), 'segredo');
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    expect(mockLogin).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Entrar', busy: true })).toBeDisabled();
    expect(
      screen.getByTestId('tempest-button-spinner', { includeHiddenElements: true })
    ).toBeOnTheScreen();

    await act(async () => {
      resolveLogin();
    });
  });

  it('shows accessible error alert above button on failure, keeps password, and clears error on edit', async () => {
    mockLogin.mockRejectedValueOnce(new TempestApiError({ status: 401, detail: 'Unauthorized' }));

    await renderWithTempestProviders(<LoginScreen />);

    const emailInput = screen.getByLabelText('E-mail');
    const passwordInput = screen.getByLabelText('Senha');

    await fireEvent.changeText(emailInput, 'ana@fazenda.com');
    await fireEvent.changeText(passwordInput, 'errada');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toBeOnTheScreen();
    expect(
      screen.getByText('E-mail ou senha incorretos. Confira os dados e tente novamente.')
    ).toBeOnTheScreen();
    expect(passwordInput.props.value).toBe('errada');

    await fireEvent.changeText(passwordInput, 'nova');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('navigates back on login success when history exists, or replaces to /profile when not', async () => {
    await renderWithTempestProviders(<LoginScreen />);

    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'ana@fazenda.com');
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'segredo');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => {
      expect(mockRouter.back).toHaveBeenCalledTimes(1);
    });
    expect(mockRouter.replace).not.toHaveBeenCalled();

    jest.clearAllMocks();
    mockRouter.canGoBack.mockReturnValue(false);
    await renderWithTempestProviders(<LoginScreen />);

    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'ana@fazenda.com');
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'segredo');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => {
      expect(mockRouter.replace).toHaveBeenCalledWith('/profile');
    });
  });

  it('still leaves the screen after signing in after being hidden and shown again', async () => {
    const tree = (mode: 'visible' | 'hidden') => (
      <Activity mode={mode}>
        <LoginScreen />
      </Activity>
    );
    const { rerender } = await renderWithTempestProviders(tree('visible'));
    await rerender(tree('hidden'));
    await rerender(tree('visible'));

    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'ana@fazenda.com');
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'segredo');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));

    await waitFor(() => {
      expect(mockRouter.back).toHaveBeenCalledTimes(1);
    });
  });

  it('redirects to /profile when already authenticated', async () => {
    mockAuthState.isAuthenticated = true;

    await renderWithTempestProviders(<LoginScreen />);

    await waitFor(() => {
      expect(mockRouter.replace).toHaveBeenCalledWith('/profile');
    });
  });

  it('shows unconfigured server notice and disables submit when API URL is missing', async () => {
    mockAuthState.isApiConfigured = false;

    await renderWithTempestProviders(<LoginScreen />);

    expect(
      screen.getByText('Servidor não configurado neste aplicativo.')
    ).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('E-mail'), 'ana@fazenda.com');
    await fireEvent.changeText(screen.getByLabelText('Senha'), 'segredo');
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeDisabled();
  });
});
