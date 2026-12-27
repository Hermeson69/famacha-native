import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { createMemoryStorage, STORAGE_KEYS } from 'tempest-react-native-sdk';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';

import { useAppStore } from '@/shared/stores/appStore';

import { ProfileScreen } from '../screens/ProfileScreen';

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

describe('ProfileScreen', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    useAppStore.setState({ userType: 'comum' });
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

  it('omits account-dependent and web-only sections', async () => {
    await renderWithTempestProviders(<ProfileScreen />);

    expect(screen.queryByText('Sair da conta')).toBeNull();
    expect(screen.queryByText('Sincronização')).toBeNull();
    expect(screen.queryByText('Notificações')).toBeNull();
  });
});
