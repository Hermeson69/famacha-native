import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';

import type { Account } from '@/core/auth';
import type {
  AnimalRecord,
  BatchRecord,
  HerdRecord,
  MedicineRecord,
  PropertyRecord,
} from '../types';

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

jest.mock('expo-sqlite', () => jest.requireActual('../../../../jest/fakeSqlite'));
jest.mock('expo-network', () => ({
  getNetworkStateAsync: jest.fn(async () => ({
    isConnected: true,
    isInternetReachable: true,
  })),
  addNetworkStateListener: jest.fn(() => ({ remove: () => undefined })),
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

const { useAuthStore } = jest.requireActual<typeof import('@/core/auth')>('@/core/auth');
const {
  useAnimalStore,
  useBatchStore,
  useHerdStore,
  useMedicineStore,
  usePropertyStore,
  useSyncStore,
} = jest.requireActual<typeof import('../stores')>('../stores');
const { ManagementScreen } = jest.requireActual<typeof import('../screens/ManagementScreen')>(
  '../screens/ManagementScreen'
);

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

describe('ManagementScreen', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    await waitForAuthHydration();
    setAuthState(null);
    usePropertyStore.getState().reset();
    useHerdStore.getState().reset();
    useBatchStore.getState().reset();
    useAnimalStore.getState().reset();
    useMedicineStore.getState().reset();
    useSyncStore.getState().reset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('hides the login prompt while auth session is still hydrating', async () => {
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

    await renderWithTempestProviders(<ManagementScreen />);

    expect(screen.queryByText('Entre para usar a Gestão')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Entrar na conta' })).toBeNull();

    await act(async () => {
      finishHydration();
    });

    expect(screen.getByText('Entre para usar a Gestão')).toBeOnTheScreen();
  });

  it('shows EmptyState when signed out and navigates to /login on action', async () => {
    await renderWithTempestProviders(<ManagementScreen />);

    expect(screen.getByText('Entre para usar a Gestão')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Propriedades, rebanhos, lotes, animais e medicamentos ficam ligados à sua conta.'
      )
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Entrar na conta' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/login');
  });

  it('shows downloaded counts, sync status with singular/plural, error, and disables button while syncing', async () => {
    setAuthState({ id: 'u1', email: 'ana@fazenda.com', name: 'Ana', isAdmin: false });

    const prop: PropertyRecord = {
      id: 'p1',
      name: 'Fazenda 1',
      state: 'MS',
      city: null,
      isDefault: true,
      createdAt: 1,
      updatedAt: 1,
    };
    const herd: HerdRecord = {
      id: 'h1',
      name: 'Rebanho 1',
      propertyId: 'p1',
      specieId: null,
      foodManagementType: null,
      productionObjective: null,
      createdAt: 1,
      updatedAt: 1,
    };
    const batch: BatchRecord = {
      id: 'b1',
      name: 'Lote 1',
      propertyId: 'p1',
      description: null,
      createdAt: 1,
      updatedAt: 1,
    };
    const animal: AnimalRecord = {
      id: 'a1',
      specieId: 's1',
      createdAt: 1,
      updatedAt: 1,
    };
    const med: MedicineRecord = {
      id: 'm1',
      commercialName: 'Vacina',
      activePrinciple: null,
      medicineType: 'VACCINE',
      graceOfDaysPeriod: null,
      createdAt: 1,
      updatedAt: 1,
    };

    usePropertyStore.setState({ records: [prop], status: 'ready' });
    useHerdStore.setState({ records: [herd, { ...herd, id: 'h2' }], status: 'ready' });
    useBatchStore.setState({ records: [batch, { ...batch, id: 'b2' }, { ...batch, id: 'b3' }], status: 'ready' });
    useAnimalStore.setState({
      records: [
        animal,
        { ...animal, id: 'a2' },
        { ...animal, id: 'a3' },
        { ...animal, id: 'a4' },
      ],
      status: 'ready',
    });
    useMedicineStore.setState({
      records: [
        med,
        { ...med, id: 'm2' },
        { ...med, id: 'm3' },
        { ...med, id: 'm4' },
        { ...med, id: 'm5' },
      ],
      status: 'ready',
    });

    const flushSpy = jest
      .spyOn(useSyncStore.getState(), 'flush')
      .mockImplementation(async () => null);

    await renderWithTempestProviders(<ManagementScreen />);

    expect(screen.getByText('Propriedades')).toBeOnTheScreen();
    expect(screen.getByText('1')).toBeOnTheScreen();
    expect(screen.getByText('Rebanhos')).toBeOnTheScreen();
    expect(screen.getByText('2')).toBeOnTheScreen();
    expect(screen.getByText('Lotes')).toBeOnTheScreen();
    expect(screen.getByText('3')).toBeOnTheScreen();
    expect(screen.getByText('Animais')).toBeOnTheScreen();
    expect(screen.getByText('4')).toBeOnTheScreen();
    expect(screen.getByText('Medicamentos')).toBeOnTheScreen();
    expect(screen.getByText('5')).toBeOnTheScreen();
    expect(screen.getByText('Os cadastros chegam na próxima atualização.')).toBeOnTheScreen();

    // Idle with 0 pending -> Tudo sincronizado
    expect(screen.getByText('Tudo sincronizado')).toBeOnTheScreen();

    const syncButton = screen.getByRole('button', { name: 'Sincronizar agora' });
    expect(syncButton).not.toBeDisabled();
    await fireEvent.press(syncButton);
    expect(flushSpy).toHaveBeenCalledWith('manual');

    // 1 pending -> singular
    await act(async () => {
      useSyncStore.setState({ phase: 'idle', pending: 1 });
    });
    expect(screen.getByText('1 alteração pendente')).toBeOnTheScreen();

    // 3 pending -> plural
    await act(async () => {
      useSyncStore.setState({ phase: 'idle', pending: 3 });
    });
    expect(screen.getByText('3 alterações pendentes')).toBeOnTheScreen();

    // Error
    await act(async () => {
      useSyncStore.setState({ phase: 'error', pending: 2 });
    });
    expect(screen.getByText('Não foi possível sincronizar. Tente novamente.')).toBeOnTheScreen();

    // Syncing -> disables button
    await act(async () => {
      useSyncStore.setState({ phase: 'syncing', pending: 2 });
    });
    expect(screen.getByText('Sincronizando…')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Sincronizar agora' })).toBeDisabled();

    // Offline with no pending/rejected
    await act(async () => {
      useSyncStore.setState({ phase: 'offline', pending: 0, rejected: 0 });
    });
    expect(
      screen.getByText('Sem conexão. A sincronização continua quando a internet voltar.')
    ).toBeOnTheScreen();

    // Offline with pending shows pending
    await act(async () => {
      useSyncStore.setState({ phase: 'offline', pending: 2, rejected: 0 });
    });
    expect(screen.getByText('2 alterações pendentes')).toBeOnTheScreen();

    // Rejected only (singular and plural)
    await act(async () => {
      useSyncStore.setState({ phase: 'idle', pending: 0, rejected: 1 });
    });
    expect(screen.getByText('1 registro recusado pelo servidor')).toBeOnTheScreen();

    await act(async () => {
      useSyncStore.setState({ phase: 'idle', pending: 0, rejected: 3 });
    });
    expect(screen.getByText('3 registros recusados pelo servidor')).toBeOnTheScreen();

    // Both pending and rejected: shows pending and rejected underneath
    await act(async () => {
      useSyncStore.setState({ phase: 'idle', pending: 2, rejected: 1 });
    });
    expect(screen.getByText('2 alterações pendentes')).toBeOnTheScreen();
    expect(screen.getByText('1 registro recusado pelo servidor')).toBeOnTheScreen();
  });
});
