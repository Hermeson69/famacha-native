import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';

import type { Account } from '@/core/auth';
import type {
  AnimalMovementRecord,
  AnimalRecord,
  ClinicalOccurrenceRecord,
  HerdRecord,
  PropertyRecord,
  VaccineRecord,
  VerminoseEventRecord,
  WeightDevelopmentEventRecord,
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
  setParams: jest.fn(),
};

let mockSearchParams: { tab?: string | string[] } = {};

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockRouter.push(...args),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
    back: (...args: unknown[]) => mockRouter.back(...args),
    setParams: (...args: unknown[]) => mockRouter.setParams(...args),
  },
  useLocalSearchParams: () => mockSearchParams,
}));

const { useAuthStore } = jest.requireActual<typeof import('@/core/auth')>('@/core/auth');
const { useHistoryStore } = jest.requireActual<
  typeof import('@/features/history/historyStore')
>('@/features/history/historyStore');
const {
  useAnimalMovementStore,
  useAnimalStore,
  useBatchStore,
  useCatalogStore,
  useClinicalOccurrenceStore,
  useHerdStore,
  useMedicineStore,
  usePropertyStore,
  useSyncStore,
  useVaccineStore,
  useVerminoseStore,
  useWeightEventStore,
} = jest.requireActual<typeof import('../stores')>('../stores');
const { ManagementScreen } = jest.requireActual<typeof import('../screens/ManagementScreen')>(
  '../screens/ManagementScreen'
);

const ACCOUNT: Account = {
  id: 'u1',
  email: 'ana@fazenda.com',
  name: 'Ana',
  isAdmin: false,
};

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

function setAllStoresReady() {
  usePropertyStore.setState({ records: [], status: 'ready' });
  useHerdStore.setState({ records: [], status: 'ready' });
  useBatchStore.setState({ records: [], status: 'ready' });
  useAnimalStore.setState({ records: [], status: 'ready' });
  useMedicineStore.setState({ records: [], status: 'ready' });
  useVerminoseStore.setState({ records: [], status: 'ready' });
  useWeightEventStore.setState({ records: [], status: 'ready' });
  useClinicalOccurrenceStore.setState({ records: [], status: 'ready' });
  useAnimalMovementStore.setState({ records: [], status: 'ready' });
  useVaccineStore.setState({ records: [], status: 'ready' });
}

describe('ManagementScreen', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    mockSearchParams = {};
    await AsyncStorage.clear();
    await waitForAuthHydration();
    setAuthState(null);
    usePropertyStore.getState().reset();
    useHerdStore.getState().reset();
    useBatchStore.getState().reset();
    useAnimalStore.getState().reset();
    useMedicineStore.getState().reset();
    useVerminoseStore.getState().reset();
    useWeightEventStore.getState().reset();
    useClinicalOccurrenceStore.getState().reset();
    useAnimalMovementStore.getState().reset();
    useVaccineStore.getState().reset();
    useCatalogStore.getState().reset();
    useSyncStore.getState().reset();
    useHistoryStore.setState({ records: [], status: 'ready' });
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

  it('shows EmptyState when signed out, hides sync button, and navigates to /login on action', async () => {
    await renderWithTempestProviders(<ManagementScreen />);

    expect(screen.getByText('Entre para usar a Gestão')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Propriedades, rebanhos, lotes, animais e medicamentos ficam ligados à sua conta.'
      )
    ).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Sincronizar' })).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Entrar na conta' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/login');
  });

  it('renders tabs in order with counts, respects ?tab=, and defaults unknown ?tab= to Animais', async () => {
    setAuthState(ACCOUNT);
    setAllStoresReady();
    useAnimalStore.setState({
      records: [{ id: 'a1', specieId: 's1', name: 'Mimosa', createdAt: 1, updatedAt: 1 }],
      status: 'ready',
    });
    usePropertyStore.setState({
      records: [
        {
          id: 'p1',
          name: 'Fazenda Boa',
          state: 'PE',
          city: 'Petrolina',
          isDefault: true,
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: 'p2',
          name: 'Sítio Novo',
          state: 'MS',
          city: null,
          isDefault: false,
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      status: 'ready',
    });

    mockSearchParams = { tab: 'toString' };
    const { unmount } = await renderWithTempestProviders(<ManagementScreen />);

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.props.accessibilityLabel)).toEqual([
      'Animais (1)',
      'Lotes (0)',
      'Rebanhos (0)',
      'Propriedades (2)',
      'Medicamentos (0)',
    ]);
    expect(tabs[0]).toBeSelected();
    expect(screen.getByText('Mimosa')).toBeOnTheScreen();

    await fireEvent.press(tabs[3]);
    expect(mockRouter.setParams).toHaveBeenCalledWith({ tab: 'properties' });
    expect(screen.getByText('Fazenda Boa')).toBeOnTheScreen();

    await unmount();

    mockSearchParams = { tab: 'properties' };
    await renderWithTempestProviders(<ManagementScreen />);
    expect(screen.getAllByRole('tab')[3]).toBeSelected();
    expect(screen.getByText('Fazenda Boa')).toBeOnTheScreen();
  });

  it('shows AppBar sync button, prioritized single-line SyncNotice, and pull-to-refresh indicator', async () => {
    setAuthState(ACCOUNT);
    setAllStoresReady();
    useAnimalStore.setState({
      records: [{ id: 'a1', specieId: 's1', name: 'Mimosa', createdAt: 1, updatedAt: 1 }],
      status: 'ready',
    });

    const flushSpy = jest
      .spyOn(useSyncStore.getState(), 'flush')
      .mockImplementation(async () => null);

    await renderWithTempestProviders(<ManagementScreen />);

    // Idle with 0 pending & 0 rejected: shows no sync text at all
    expect(screen.queryByText(/Salvo na sua conta|Tudo sincronizado|Sincronizando/)).toBeNull();

    const syncButton = screen.getByRole('button', { name: 'Sincronizar' });
    expect(syncButton).not.toBeDisabled();
    await fireEvent.press(syncButton);
    expect(flushSpy).toHaveBeenCalledWith('manual');

    const list = screen.getByTestId('management-list');
    expect(list.props.refreshing).toBe(false);

    // Automatic sync does not turn on pull-to-refresh indicator, disables button, and shows no notice even with pending/rejected
    await act(async () => {
      useSyncStore.setState({ phase: 'syncing', pending: 2, rejected: 1 });
    });
    expect(screen.getByTestId('management-list').props.refreshing).toBe(false);
    expect(screen.getByRole('button', { name: 'Sincronizar' })).toBeDisabled();
    expect(screen.queryByText(/alteração|cadastro|Sincronizando/)).toBeNull();

    await act(async () => {
      useSyncStore.setState({ phase: 'idle', pending: 0, rejected: 0 });
    });

    // Gesture pull-to-refresh turns refreshing on until flush('manual') settles (even on error)
    let resolvePull!: () => void;
    let rejectPull!: (err: Error) => void;
    flushSpy
      .mockImplementationOnce(
        () =>
          new Promise<null>((resolve) => {
            resolvePull = () => resolve(null);
          })
      )
      .mockImplementationOnce(
        () =>
          new Promise<null>((_, reject) => {
            rejectPull = reject;
          })
      );

    await act(async () => {
      screen.getByTestId('management-list').props.onRefresh?.();
    });
    expect(screen.getByTestId('management-list').props.refreshing).toBe(true);
    await act(async () => {
      resolvePull();
    });
    expect(screen.getByTestId('management-list').props.refreshing).toBe(false);

    await act(async () => {
      screen.getByTestId('management-list').props.onRefresh?.();
    });
    expect(screen.getByTestId('management-list').props.refreshing).toBe(true);
    await act(async () => {
      rejectPull(new Error('network error'));
    });
    expect(screen.getByTestId('management-list').props.refreshing).toBe(false);
    expect(flushSpy).toHaveBeenCalledTimes(3);

    // Priority 1: error beats rejected and pending
    await act(async () => {
      useSyncStore.setState({ phase: 'error', rejected: 2, pending: 2 });
    });
    expect(screen.getByText('Não deu para sincronizar. Tente de novo.')).toBeOnTheScreen();
    expect(screen.queryByText(/precisa|alteraç/)).toBeNull();

    // Priority 2: rejected (singular & plural) beats offline and pending
    await act(async () => {
      useSyncStore.setState({ phase: 'idle', rejected: 1, pending: 2 });
    });
    expect(screen.getByText('1 cadastro precisa de correção')).toBeOnTheScreen();
    expect(screen.queryByText(/alteraç/)).toBeNull();

    await act(async () => {
      useSyncStore.setState({ phase: 'offline', rejected: 2, pending: 2 });
    });
    expect(screen.getByText('2 cadastros precisam de correção')).toBeOnTheScreen();
    expect(screen.queryByText(/Sem internet|alteraç/)).toBeNull();

    // Priority 3: offline beats pending
    await act(async () => {
      useSyncStore.setState({ phase: 'offline', rejected: 0, pending: 2 });
    });
    expect(
      screen.getByText('Sem internet. O que você fizer fica salvo no aparelho.')
    ).toBeOnTheScreen();
    expect(screen.queryByText(/alteraç/)).toBeNull();

    // Priority 4: pending (singular & plural)
    await act(async () => {
      useSyncStore.setState({ phase: 'idle', rejected: 0, pending: 1 });
    });
    expect(screen.getByText('1 alteração ainda não enviada')).toBeOnTheScreen();

    await act(async () => {
      useSyncStore.setState({ phase: 'idle', rejected: 0, pending: 3 });
    });
    expect(screen.getByText('3 alterações ainda não enviadas')).toBeOnTheScreen();
  });

  it('preserves search and filters per kind, opens FilterSheet, and shows active filter count', async () => {
    setAuthState(ACCOUNT);
    setAllStoresReady();
    useAnimalStore.setState({
      records: [
        {
          id: 'a1',
          specieId: 's1',
          name: 'Mimosa',
          gender: 'FEMALE',
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: 'a2',
          specieId: 's1',
          name: 'Valente',
          gender: 'MALE',
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      status: 'ready',
    });
    usePropertyStore.setState({
      records: [
        {
          id: 'p1',
          name: 'Fazenda Norte',
          state: 'PE',
          city: 'Petrolina',
          isDefault: false,
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: 'p2',
          name: 'Fazenda Sul',
          state: 'MS',
          city: 'Bonito',
          isDefault: false,
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      status: 'ready',
    });

    await renderWithTempestProviders(<ManagementScreen />);

    // Search on Animais
    await fireEvent.changeText(screen.getByPlaceholderText('Buscar por brinco ou nome'), 'Mimosa');
    expect(screen.getByText('Mimosa')).toBeOnTheScreen();
    expect(screen.queryByText('Valente')).toBeNull();

    // Open FilterSheet on Animais and select Sexo = Macho, then clear and test Apply
    await fireEvent.press(screen.getByRole('button', { name: 'Filtrar cadastros' }));
    expect(screen.getByText('Aplicar')).toBeOnTheScreen();
    expect(screen.getByText('Limpar')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Sexo'));
    await fireEvent.press(await screen.findByText('Fêmea'));
    await fireEvent.press(screen.getByRole('button', { name: 'Aplicar' }));

    expect(screen.getByRole('button', { name: 'Filtrar cadastros (1 ativo)' })).toBeOnTheScreen();
    expect(screen.getByText('1')).toBeOnTheScreen();

    // Switch to Propriedades: search & filter start fresh
    await fireEvent.press(screen.getByRole('tab', { name: 'Propriedades (2)' }));
    expect(screen.getByText('Fazenda Norte')).toBeOnTheScreen();
    expect(screen.getByText('Fazenda Sul')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Filtrar cadastros' })).toBeOnTheScreen();

    await fireEvent.changeText(
      screen.getByPlaceholderText('Buscar propriedade ou cidade'),
      'Bonito'
    );
    expect(screen.queryByText('Fazenda Norte')).toBeNull();
    expect(screen.getByText('Fazenda Sul')).toBeOnTheScreen();

    // Switch back to Animais: search and active filter are preserved
    await fireEvent.press(screen.getByRole('tab', { name: 'Animais (2)' }));
    expect(screen.getByDisplayValue('Mimosa')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Filtrar cadastros (1 ativo)' })).toBeOnTheScreen();

    // Clear filters via FilterSheet
    await fireEvent.press(screen.getByRole('button', { name: 'Filtrar cadastros (1 ativo)' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Limpar' }));
    expect(screen.getByRole('button', { name: 'Filtrar cadastros' })).toBeOnTheScreen();
  });

  it('shows loading, read error with retry, first-sync download, empty, and no-match states', async () => {
    setAuthState(ACCOUNT);
    setAllStoresReady();

    // Loading state
    useAnimalStore.setState({ records: [], status: 'loading' });
    const loadSpy = jest
      .spyOn(useAnimalStore.getState(), 'load')
      .mockImplementation(async () => undefined);

    await renderWithTempestProviders(<ManagementScreen />);
    expect(screen.getByLabelText('Carregando')).toBeOnTheScreen();

    // Error state with "Tentar de novo"
    await act(async () => {
      useAnimalStore.setState({ records: [], status: 'error' });
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(loadSpy).toHaveBeenCalled();

    // First sync downloading state
    await act(async () => {
      useAnimalStore.setState({ records: [], status: 'ready' });
      useSyncStore.setState({ phase: 'syncing', lastSyncedAt: null });
    });
    expect(screen.getByText('Baixando seus cadastros…')).toBeOnTheScreen();

    // Empty state with PWA copy
    await act(async () => {
      useSyncStore.setState({ phase: 'idle', lastSyncedAt: 1000 });
    });
    expect(screen.getByText('Nenhum animal')).toBeOnTheScreen();
    expect(
      screen.getByText('Cadastre seus animais para ligar as análises FAMACHA a cada um.')
    ).toBeOnTheScreen();

    // No match state
    await act(async () => {
      useAnimalStore.setState({
        records: [{ id: 'a1', specieId: 's1', name: 'Mimosa', createdAt: 1, updatedAt: 1 }],
        status: 'ready',
      });
    });
    await fireEvent.changeText(
      screen.getByPlaceholderText('Buscar por brinco ou nome'),
      'Inexistente'
    );
    expect(screen.getByText('Nada encontrado')).toBeOnTheScreen();
    expect(screen.getByText('Nenhum cadastro corresponde à busca ou aos filtros.')).toBeOnTheScreen();
  });

  it('shows Pendente, Não sincronizado with translated or friendly fallback reason, and opens form routes', async () => {
    setAuthState(ACCOUNT);
    setAllStoresReady();
    useAnimalStore.setState({
      records: [
        {
          id: 'a1',
          specieId: 's1',
          name: 'Mimosa',
          earringIdentification: 'BR-1',
          syncStatus: 'pending',
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: 'a2',
          specieId: 's1',
          name: 'Estrela',
          syncStatus: 'failed',
          syncError: 'herd_id: Herd belongs to another property',
          createdAt: 1,
          updatedAt: 1,
        },
        {
          id: 'a3',
          specieId: 's1',
          name: 'Lua',
          syncStatus: 'failed',
          syncError: 'raw english technical detail',
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      status: 'ready',
    });

    await renderWithTempestProviders(<ManagementScreen />);

    expect(screen.getByText('Pendente')).toBeOnTheScreen();
    expect(screen.getAllByText('Não sincronizado')).toHaveLength(2);
    expect(screen.getByText('O rebanho é de outra propriedade')).toBeOnTheScreen();
    expect(
      screen.getByText('O servidor recusou este cadastro. Revise os dados e salve de novo.')
    ).toBeOnTheScreen();

    expect(
      screen.getByRole('button', {
        name: 'Mimosa. Brinco BR-1 · Espécie não informada. Pendente',
      })
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Estrela. Espécie não informada. Não sincronizado. O rebanho é de outra propriedade',
      })
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', {
        name: 'Lua. Espécie não informada. Não sincronizado. O servidor recusou este cadastro. Revise os dados e salve de novo.',
      })
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Mimosa'));
    expect(mockRouter.push).toHaveBeenCalledWith('/management/animal/a1');

    await fireEvent.press(screen.getByRole('button', { name: 'Novo animal' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/management/animals');
  });

  it('opens the form when tapping a batch in the list', async () => {
    setAuthState(ACCOUNT);
    setAllStoresReady();
    useBatchStore.setState({
      records: [
        {
          id: 'b1',
          name: 'Lote Maternidade',
          propertyId: null,
          description: null,
          createdAt: 1,
          updatedAt: 1,
        },
      ],
      status: 'ready',
    });
    mockSearchParams = { tab: 'batches' };

    await renderWithTempestProviders(<ManagementScreen />);

    await fireEvent.press(screen.getByText('Lote Maternidade'));
    expect(mockRouter.push).toHaveBeenCalledWith('/management/batches?id=b1');
  });

  it('handles blocked delete, confirmed delete, delete error, and recalculates block on confirm', async () => {
    setAuthState(ACCOUNT);
    setAllStoresReady();
    const p1: PropertyRecord = {
      id: 'p1',
      name: 'Fazenda 1',
      state: 'PE',
      city: 'Recife',
      isDefault: false,
      createdAt: 1,
      updatedAt: 1,
    };
    const p2: PropertyRecord = {
      id: 'p2',
      name: 'Fazenda 2',
      state: 'PE',
      city: 'Olinda',
      isDefault: false,
      createdAt: 1,
      updatedAt: 1,
    };
    const h1: HerdRecord = {
      id: 'h1',
      name: 'Rebanho Norte',
      propertyId: 'p1',
      specieId: null,
      foodManagementType: null,
      productionObjective: null,
      createdAt: 1,
      updatedAt: 1,
    };
    usePropertyStore.setState({ records: [p1, p2], status: 'ready' });
    useHerdStore.setState({ records: [h1], status: 'ready' });
    mockSearchParams = { tab: 'properties' };

    const removeSpy = jest
      .spyOn(usePropertyStore.getState(), 'remove')
      .mockRejectedValueOnce(new Error('sqlite error'))
      .mockResolvedValueOnce(undefined);

    await renderWithTempestProviders(<ManagementScreen />);

    // Blocked delete for p1
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir Fazenda 1' }));
    expect(screen.getByText('Não é possível excluir')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Este cadastro ainda é usado por 1 rebanho (Rebanho Norte). Mova ou exclua esse registro antes.'
      )
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Entendi' }));

    // Delete error keeps dialog open with message
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir Fazenda 2' }));
    expect(screen.getByText('Excluir a propriedade Fazenda 2?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));

    expect(
      await screen.findByText('Não foi possível excluir. Tente novamente.')
    ).toBeOnTheScreen();
    expect(screen.getByText('Excluir a propriedade Fazenda 2?')).toBeOnTheScreen();

    // If a dependent appears in the store right before confirm (without redraw), confirm blocks instead of deleting
    const confirmButton = screen.getByRole('button', { name: 'Excluir' });
    const herdSnapshot = useHerdStore.getState();
    const herdGetStateSpy = jest.spyOn(useHerdStore, 'getState').mockReturnValue({
      ...herdSnapshot,
      records: [h1, { ...h1, id: 'h2', name: 'Rebanho Novo', propertyId: 'p2' }],
    });
    await fireEvent.press(confirmButton);
    expect(removeSpy).toHaveBeenCalledTimes(1); // still only the failed attempt above
    herdGetStateSpy.mockRestore();

    await act(async () => {
      useHerdStore.setState({
        records: [h1, { ...h1, id: 'h2', name: 'Rebanho Novo', propertyId: 'p2' }],
        status: 'ready',
      });
    });
    expect(screen.getByText('Não é possível excluir')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Entendi' }));

    // Clear blocker and confirm delete succeeds
    await act(async () => {
      useHerdStore.setState({ records: [h1], status: 'ready' });
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir Fazenda 2' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));

    await waitFor(() => {
      expect(removeSpy).toHaveBeenCalledWith('p2');
    });
    await waitFor(() => {
      expect(screen.queryByText('Excluir a propriedade Fazenda 2?')).toBeNull();
    });
  });

  it('deletes an animal events one by one before deleting the animal itself', async () => {
    setAuthState(ACCOUNT);
    setAllStoresReady();

    const animal: AnimalRecord = {
      id: 'a1',
      specieId: 's1',
      name: 'Mimosa',
      createdAt: 1,
      updatedAt: 1,
    };
    const verminose: VerminoseEventRecord = {
      id: 'ver1',
      animalId: 'a1',
      eventDate: '2026-10-01',
      eventType: 'MANUAL',
      famachaScore: 2,
      opgExam: null,
      hairsStanding: false,
      analysisId: null,
      localAnalysisId: null,
      createdAt: 1,
      updatedAt: 1,
    };
    const weight: WeightDevelopmentEventRecord = {
      id: 'w1',
      animalId: 'a1',
      eventDate: '2026-10-02',
      measurePeriod: 'OUTROS',
      weightKg: 35,
      ecc: 3,
      eventType: 'MANUAL',
      conformation: 3,
      precocity: 3,
      musculature: 3,
      createdAt: 1,
      updatedAt: 1,
    };
    const clinical: ClinicalOccurrenceRecord = {
      id: 'c1',
      animalId: 'a1',
      disease: 'Verminose',
      eventDate: '2026-10-03',
      description: null,
      createdAt: 1,
      updatedAt: 1,
    };
    const movement: AnimalMovementRecord = {
      id: 'mov1',
      animalId: 'a1',
      eventDate: '2026-10-04',
      weight: 35,
      reason: 'EMPRESTIMO',
      description: null,
      createdAt: 1,
      updatedAt: 1,
    };
    const indVaccine: VaccineRecord = {
      id: 'vac1',
      eventType: 'INDIVIDUAL',
      eventDate: '2026-10-05',
      description: null,
      medicineId: 'm1',
      animalId: 'a1',
      herdId: null,
      propertyId: null,
      createdAt: 1,
      updatedAt: 1,
    };
    const herdVaccine: VaccineRecord = {
      id: 'vac-herd',
      eventType: 'ENTIRE_HERD',
      eventDate: '2026-10-05',
      description: null,
      medicineId: 'm1',
      animalId: null,
      herdId: 'h1',
      propertyId: null,
      createdAt: 1,
      updatedAt: 1,
    };

    useAnimalStore.setState({ records: [animal], status: 'ready' });
    useVerminoseStore.setState({ records: [verminose], status: 'ready' });
    useWeightEventStore.setState({ records: [weight], status: 'ready' });
    useClinicalOccurrenceStore.setState({ records: [clinical], status: 'ready' });
    useAnimalMovementStore.setState({ records: [movement], status: 'ready' });
    useVaccineStore.setState({ records: [indVaccine, herdVaccine], status: 'ready' });

    const callOrder: string[] = [];
    jest
      .spyOn(useVerminoseStore.getState(), 'remove')
      .mockImplementation(async (id: string) => {
        callOrder.push(`verminose:${id}`);
      });
    jest
      .spyOn(useWeightEventStore.getState(), 'remove')
      .mockImplementation(async (id: string) => {
        callOrder.push(`weight:${id}`);
      });
    jest
      .spyOn(useClinicalOccurrenceStore.getState(), 'remove')
      .mockImplementation(async (id: string) => {
        callOrder.push(`clinical:${id}`);
      });
    jest
      .spyOn(useAnimalMovementStore.getState(), 'remove')
      .mockImplementation(async (id: string) => {
        callOrder.push(`movement:${id}`);
      });
    jest
      .spyOn(useVaccineStore.getState(), 'remove')
      .mockImplementation(async (id: string) => {
        callOrder.push(`vaccine:${id}`);
      });
    jest
      .spyOn(useAnimalStore.getState(), 'remove')
      .mockImplementation(async (id: string) => {
        callOrder.push(`animal:${id}`);
      });

    await renderWithTempestProviders(<ManagementScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir Mimosa' }));
    expect(screen.getByText('Excluir o animal Mimosa?')).toBeOnTheScreen();
    expect(
      screen.getByText(
        'Também serão excluídos: 1 evento de verminose, 1 pesagem, 1 ocorrência clínica, 1 movimentação, 1 vacinação individual. Esta ação não pode ser desfeita.'
      )
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));

    await waitFor(() => {
      expect(callOrder).toEqual([
        'verminose:ver1',
        'weight:w1',
        'clinical:c1',
        'movement:mov1',
        'vaccine:vac1',
        'animal:a1',
      ]);
    });
  });

  it('unlinks linked analyses without deleting them when an animal is removed', async () => {
    setAuthState(ACCOUNT);
    setAllStoresReady();

    const animal: AnimalRecord = {
      id: 'a1',
      specieId: 's1',
      name: 'Mimosa',
      createdAt: 1,
      updatedAt: 1,
    };
    useAnimalStore.setState({ records: [animal], status: 'ready' });

    const linkedAnalysis = {
      id: 'ana-1',
      createdAt: 1000,
      updatedAt: 1000,
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar' as const,
        confidence: 0.9,
        rawClass: 'deworm',
      },
      animalId: 'BR-1',
      linkedAnimalId: 'a1',
      species: 'ovino' as const,
      vetScore: null,
      notes: '',
      syncStatus: 'pending' as const,
      ownerId: null,
    };
    const otherAnalysis = { ...linkedAnalysis, id: 'ana-2', linkedAnimalId: 'a2' };

    // Confirmation uses already-loaded analyses from the store
    useHistoryStore.setState({ records: [linkedAnalysis], status: 'idle' });
    const loadSpy = jest
      .spyOn(useHistoryStore.getState(), 'load')
      .mockImplementation(async () => {
        useHistoryStore.setState({
          records: [linkedAnalysis, otherAnalysis],
          status: 'ready',
        });
      });
    const updateAnalysisSpy = jest
      .spyOn(useHistoryStore.getState(), 'update')
      .mockImplementation(async () => null);
    const removeAnalysisSpy = jest
      .spyOn(useHistoryStore.getState(), 'remove')
      .mockImplementation(async () => undefined);
    const removeAnimalSpy = jest
      .spyOn(useAnimalStore.getState(), 'remove')
      .mockImplementation(async () => undefined);

    await renderWithTempestProviders(<ManagementScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir Mimosa' }));
    expect(
      screen.getByText(
        '1 análise ligada perderá o vínculo (continua no Histórico). Esta ação não pode ser desfeita.'
      )
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));

    await waitFor(() => {
      expect(loadSpy).toHaveBeenCalledTimes(1);
      expect(updateAnalysisSpy).toHaveBeenCalledTimes(1);
      expect(updateAnalysisSpy).toHaveBeenCalledWith('ana-1', { linkedAnimalId: null });
      expect(removeAnalysisSpy).not.toHaveBeenCalled();
      expect(removeAnimalSpy).toHaveBeenCalledWith('a1');
    });
  });
});
