import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { createMemoryStorage, STORAGE_KEYS } from 'tempest-react-native-sdk';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';

import { useAppStore } from '@/shared/stores/appStore';

const mockSecureStoreData = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockSecureStoreData.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockSecureStoreData.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockSecureStoreData.delete(key);
  }),
}));

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
};

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockRouter.push(...args),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
    back: (...args: unknown[]) => mockRouter.back(...args),
  },
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<typeof import('@react-native-async-storage/async-storage')>(
    '@react-native-async-storage/async-storage/jest/async-storage-mock'
  )
);

const appJson = jest.requireActual<{ expo: { version: string } }>(
  '../../../../app.json'
);

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    expoConfig: {
      version: jest.requireActual<{ expo: { version: string } }>(
        '../../../../app.json'
      ).expo.version,
    },
  },
}));

process.env.EXPO_PUBLIC_FAMACHA_API_URL = 'https://api.famacha.test';

const { auth, useAuthStore } = jest.requireActual<typeof import('@/core/auth')>('@/core/auth');
const { ProfileScreen } = jest.requireActual<typeof import('../screens/ProfileScreen')>(
  '../screens/ProfileScreen'
);

describe('ProfileScreen', () => {
  const originalFetch = globalThis.fetch;
  let mockFetchImpl: jest.Mock<() => Promise<Response>>;

  beforeEach(async () => {
    jest.clearAllMocks();
    mockSecureStoreData.clear();
    await AsyncStorage.clear();
    useAppStore.setState({ userType: 'comum' });
    mockFetchImpl = jest.fn<() => Promise<Response>>(async () => ({
      ok: true,
      status: 204,
      headers: { get: () => null },
      text: async () => '',
      clone: () => ({} as Response),
    }) as unknown as Response);
    globalThis.fetch = () => mockFetchImpl();
    await auth.logout();
    mockFetchImpl.mockClear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('shows Produtor Rural and COMUM by default and switches to Laboratório Analista and ANALISTA', async () => {
    await renderWithTempestProviders(<ProfileScreen />);

    expect(screen.getByText('Produtor Rural')).toBeOnTheScreen();
    expect(screen.getByText('COMUM')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('combobox', { name: 'Tipo de usuário' }));
    await fireEvent.press(screen.getByRole('option', { name: 'Analista' }));

    expect(screen.getByText('Laboratório Analista')).toBeOnTheScreen();
    expect(screen.getByText('ANALISTA')).toBeOnTheScreen();
  });

  it('persists Escuro theme preference and updates the control label', async () => {
    const storage = createMemoryStorage();
    await renderWithTempestProviders(<ProfileScreen />, {
      providers: { storage },
    });

    const themeControl = screen.getByRole('combobox', { name: 'Tema do aplicativo' });
    await fireEvent.press(themeControl);
    await fireEvent.press(screen.getByRole('option', { name: 'Escuro' }));

    await waitFor(async () => {
      expect(await storage.getItem(STORAGE_KEYS.themePreference)).toBe('"dark"');
    });
    expect(within(themeControl).getByText('Escuro')).toBeOnTheScreen();
  });

  it('displays the app version from app.json', async () => {
    await renderWithTempestProviders(<ProfileScreen />);

    expect(screen.getByText(appJson.expo.version)).toBeOnTheScreen();
  });

  it('resets onboarding when pressing Ver guia rápido', async () => {
    const storage = createMemoryStorage({
      [STORAGE_KEYS.hasCompletedOnboarding]: 'true',
    });
    await renderWithTempestProviders(<ProfileScreen />, {
      providers: { storage },
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Ver guia rápido' }));

    await waitFor(async () => {
      expect(await storage.getItem(STORAGE_KEYS.hasCompletedOnboarding)).toBe('false');
    });
  });

  it('shows Entrar na conta and omits Sair da conta and web-only sections when signed out', async () => {
    await renderWithTempestProviders(<ProfileScreen />);

    expect(await screen.findByText('Conta')).toBeOnTheScreen();
    expect(screen.getByText('Entrar na conta')).toBeOnTheScreen();
    expect(screen.queryByText('Sair da conta')).toBeNull();
    expect(screen.queryByText('Sincronização')).toBeNull();
    expect(screen.queryByText('Notificações')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Entrar na conta' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/login');
  });

  it('hides account section and name before auth hydration completes', async () => {
    let finishHydration!: () => void;
    let hydrated = false;
    jest.spyOn(useAuthStore.persist, 'hasHydrated').mockImplementation(() => hydrated);
    jest.spyOn(useAuthStore.persist, 'onFinishHydration').mockImplementation((listener) => {
      finishHydration = () => {
        hydrated = true;
        listener();
      };
      return () => undefined;
    });

    await renderWithTempestProviders(<ProfileScreen />);

    expect(screen.queryByText('Conta')).toBeNull();
    expect(screen.queryByText('Entrar na conta')).toBeNull();
    expect(screen.queryByText('Sair da conta')).toBeNull();

    await act(async () => {
      finishHydration();
    });

    expect(screen.getByText('Conta')).toBeOnTheScreen();
    expect(screen.getByText('Entrar na conta')).toBeOnTheScreen();
  });

  it('shows the account section when hydration ends before the screen subscribes', async () => {
    let hydrated = false;
    jest.spyOn(useAuthStore.persist, 'hasHydrated').mockImplementation(() => hydrated);
    jest.spyOn(useAuthStore.persist, 'onFinishHydration').mockImplementation(() => {
      hydrated = true;
      return () => undefined;
    });

    await renderWithTempestProviders(<ProfileScreen />);

    expect(screen.getByText('Entrar na conta')).toBeOnTheScreen();
  });

  it('shows account name and Sair da conta section when signed in', async () => {
    await auth.setSession({
      token: 'access-1',
      refreshToken: 'refresh-1',
      user: { id: 'u1', email: 'ana@fazenda.com', name: 'Ana Maria', isAdmin: false },
    });

    await renderWithTempestProviders(<ProfileScreen />);

    expect(await screen.findByText('Ana Maria')).toBeOnTheScreen();
    expect(screen.getByText('Conta')).toBeOnTheScreen();
    expect(screen.getByText('Sair da conta')).toBeOnTheScreen();
    expect(screen.getByText('Encerrar sessão atual')).toBeOnTheScreen();
    expect(screen.queryByText('Entrar na conta')).toBeNull();
  });

  it('falls back to email when signed-in account has no name', async () => {
    await auth.setSession({
      token: 'access-1',
      refreshToken: 'refresh-1',
      user: { id: 'u1', email: 'ana@fazenda.com', name: null, isAdmin: false },
    });

    await renderWithTempestProviders(<ProfileScreen />);

    expect(await screen.findByText('ana@fazenda.com')).toBeOnTheScreen();
  });

  it('confirms logout, prevents double tap, and switches to signed-out state', async () => {
    let resolveLogoutFetch!: (res: Response) => void;
    mockFetchImpl.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveLogoutFetch = resolve;
        })
    );

    await auth.setSession({
      token: 'access-1',
      refreshToken: 'refresh-1',
      user: { id: 'u1', email: 'ana@fazenda.com', name: 'Ana Maria', isAdmin: false },
    });

    await renderWithTempestProviders(<ProfileScreen />);

    await fireEvent.press(await screen.findByText('Sair da conta'));

    expect(screen.getByText('Deseja sair?')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Você será desconectado da sua conta. As análises salvas neste aparelho continuam aqui.'
      )
    ).toBeOnTheScreen();

    const confirmButton = screen.getByRole('button', { name: 'Sair' });
    await fireEvent.press(confirmButton);
    await fireEvent.press(confirmButton);

    await waitFor(() => {
      expect(mockFetchImpl).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      resolveLogoutFetch({
        ok: true,
        status: 204,
        headers: { get: () => null },
        text: async () => '',
        clone: () => ({} as Response),
      } as unknown as Response);
    });

    expect(await screen.findByText('Entrar na conta')).toBeOnTheScreen();
    expect(screen.queryByText('Ana Maria')).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('closes the confirmation as soon as the local session ends, without waiting for the API', async () => {
    mockFetchImpl.mockImplementationOnce(() => new Promise<Response>(() => undefined));
    await auth.setSession({
      token: 'access-1',
      refreshToken: 'refresh-1',
      user: { id: 'u1', email: 'ana@fazenda.com', name: 'Ana Maria', isAdmin: false },
    });

    await renderWithTempestProviders(<ProfileScreen />);

    await fireEvent.press(await screen.findByText('Sair da conta'));
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

    expect(await screen.findByText('Entrar na conta')).toBeOnTheScreen();
    await waitFor(() => {
      expect(screen.queryByText('Deseja sair?')).toBeNull();
    });
  });

  it('closes logout confirmation without signing out when pressing Cancelar', async () => {
    await auth.setSession({
      token: 'access-1',
      refreshToken: 'refresh-1',
      user: { id: 'u1', email: 'ana@fazenda.com', name: 'Ana Maria', isAdmin: false },
    });

    await renderWithTempestProviders(<ProfileScreen />);

    await fireEvent.press(await screen.findByText('Sair da conta'));
    expect(screen.getByText('Deseja sair?')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => {
      expect(screen.queryByText('Deseja sair?')).toBeNull();
    });
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(screen.getByText('Ana Maria')).toBeOnTheScreen();
  });

  it('still clears local session on logout when the API is unreachable', async () => {
    mockFetchImpl.mockImplementationOnce(async () => {
      throw new TypeError('Network request failed');
    });

    await auth.setSession({
      token: 'access-1',
      refreshToken: 'refresh-1',
      user: { id: 'u1', email: 'ana@fazenda.com', name: 'Ana Maria', isAdmin: false },
    });

    await renderWithTempestProviders(<ProfileScreen />);

    await fireEvent.press(await screen.findByText('Sair da conta'));
    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

    expect(await screen.findByText('Entrar na conta')).toBeOnTheScreen();
    expect(screen.queryByText('Ana Maria')).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });
});
