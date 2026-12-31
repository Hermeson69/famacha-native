import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';

import type { Account } from '@/core/auth';
import type { AnalysisRecord } from '@/features/history/types';
import { SPECIE_SEED_IDS } from '../api';
import type {
  AnimalMovementRecord,
  AnimalRecord,
  ClinicalOccurrenceRecord,
  HerdRecord,
  MedicineRecord,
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
  canGoBack: jest.fn<() => boolean>(),
};

let mockSearchParams: { id?: string | string[] } = {};

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockRouter.push(...args),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
    back: (...args: unknown[]) => mockRouter.back(...args),
    canGoBack: () => mockRouter.canGoBack(),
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
  useVaccineStore,
  useVerminoseStore,
  useWeightEventStore,
} = jest.requireActual<typeof import('../stores')>('../stores');
const { AnimalSheetScreen } = jest.requireActual<typeof import('../screens/AnimalSheetScreen')>(
  '../screens/AnimalSheetScreen'
);

const ACCOUNT: Account = {
  id: 'u1',
  email: 'ana@fazenda.com',
  name: 'Ana',
  isAdmin: false,
};

const ANIMAL_1: AnimalRecord = {
  id: 'a1',
  specieId: SPECIE_SEED_IDS.ovino,
  name: 'Mimosa',
  earringIdentification: 'BR-1',
  propertyId: 'p1',
  herdId: 'h1',
  createdAt: 1,
  updatedAt: 1,
};

const ANIMAL_2: AnimalRecord = {
  id: 'a2',
  specieId: SPECIE_SEED_IDS.caprino,
  name: 'Outro Bode',
  earringIdentification: 'BR-99',
  propertyId: 'p2',
  herdId: 'h2',
  createdAt: 1,
  updatedAt: 1,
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
  useAnimalStore.setState({ records: [ANIMAL_1, ANIMAL_2], status: 'ready' });
  usePropertyStore.setState({ records: [], status: 'ready' });
  useHerdStore.setState({ records: [], status: 'ready' });
  useBatchStore.setState({ records: [], status: 'ready' });
  useMedicineStore.setState({ records: [], status: 'ready' });
  useVerminoseStore.setState({ records: [], status: 'ready' });
  useWeightEventStore.setState({ records: [], status: 'ready' });
  useClinicalOccurrenceStore.setState({ records: [], status: 'ready' });
  useAnimalMovementStore.setState({ records: [], status: 'ready' });
  useVaccineStore.setState({ records: [], status: 'ready' });
  useCatalogStore.setState({
    species: [
      { id: SPECIE_SEED_IDS.ovino, code: 'ovino', name: 'Ovino' },
      { id: SPECIE_SEED_IDS.caprino, code: 'caprino', name: 'Caprino' },
    ],
    races: [],
  });
  useHistoryStore.setState({ records: [], status: 'ready' });
}

describe('AnimalSheetScreen', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    mockSearchParams = { id: 'a1' };
    mockRouter.canGoBack.mockReturnValue(true);
    await AsyncStorage.clear();
    await waitForAuthHydration();
    setAuthState(ACCOUNT);
    setAllStoresReady();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('redirects signed-out users to /management and shows missing notice for nonexistent animal', async () => {
    setAuthState(null);
    const view1 = await renderWithTempestProviders(<AnimalSheetScreen />);
    await waitFor(() => {
      expect(mockRouter.replace).toHaveBeenCalledWith('/management');
    });
    await view1.unmount();

    jest.clearAllMocks();
    setAuthState(ACCOUNT);
    mockSearchParams = { id: 'missing-animal' };
    await renderWithTempestProviders(<AnimalSheetScreen />);
    expect(screen.getByText('Animal não encontrado')).toBeOnTheScreen();
  });

  it('shows data and events of this animal only, toggles overview fields, and formats herd vaccinations with group delete warning', async () => {
    const prop: PropertyRecord = {
      id: 'p1',
      name: 'Fazenda Boa',
      state: 'PE',
      city: null,
      isDefault: true,
      createdAt: 1,
      updatedAt: 1,
    };
    const herd: HerdRecord = {
      id: 'h1',
      name: 'Rebanho Norte',
      propertyId: 'p1',
      specieId: null,
      foodManagementType: null,
      productionObjective: null,
      createdAt: 1,
      updatedAt: 1,
    };
    const medicine: MedicineRecord = {
      id: 'm1',
      commercialName: 'RaivaVac',
      activePrinciple: null,
      medicineType: 'VACCINE',
      graceOfDaysPeriod: null,
      createdAt: 1,
      updatedAt: 1,
    };
    const clinicalOwn: ClinicalOccurrenceRecord = {
      id: 'c1',
      animalId: 'a1',
      disease: 'Mamite Mimosa',
      eventDate: '2026-11-10',
      description: null,
      createdAt: 1,
      updatedAt: 1,
    };
    const clinicalOther: ClinicalOccurrenceRecord = {
      id: 'c2',
      animalId: 'a2',
      disease: 'Doença do Outro',
      eventDate: '2026-11-11',
      description: null,
      createdAt: 1,
      updatedAt: 1,
    };
    const herdVaccine: VaccineRecord = {
      id: 'vac-herd',
      eventType: 'ENTIRE_HERD',
      eventDate: '2026-11-12',
      description: null,
      medicineId: 'm1',
      animalId: null,
      herdId: 'h1',
      propertyId: null,
      createdAt: 1,
      updatedAt: 1,
    };
    const otherHerdVaccine: VaccineRecord = {
      ...herdVaccine,
      id: 'vac-other',
      herdId: 'h2',
      eventDate: '2026-11-13',
    };
    const movementOwn: AnimalMovementRecord = {
      id: 'mov1',
      animalId: 'a1',
      eventDate: '2026-11-15',
      weight: 42,
      reason: 'EMPRESTIMO',
      description: null,
      createdAt: 1,
      updatedAt: 1,
    };

    usePropertyStore.setState({ records: [prop], status: 'ready' });
    useHerdStore.setState({ records: [herd], status: 'ready' });
    useMedicineStore.setState({ records: [medicine], status: 'ready' });
    useClinicalOccurrenceStore.setState({
      records: [clinicalOwn, clinicalOther],
      status: 'ready',
    });
    useVaccineStore.setState({
      records: [herdVaccine, otherHerdVaccine],
      status: 'ready',
    });
    useAnimalMovementStore.setState({ records: [movementOwn], status: 'ready' });

    const removeVaccineSpy = jest
      .spyOn(useVaccineStore.getState(), 'remove')
      .mockResolvedValue(undefined);

    await renderWithTempestProviders(<AnimalSheetScreen />);

    expect(screen.getByText('Mimosa')).toBeOnTheScreen();
    expect(screen.getByText('BR-1')).toBeOnTheScreen();
    expect(screen.getByText('Mamite Mimosa')).toBeOnTheScreen();
    expect(screen.queryByText('Doença do Outro')).toBeNull();
    expect(screen.getByText('RaivaVac')).toBeOnTheScreen();
    expect(screen.getByText('12/11/2026 · Rebanho inteiro (Rebanho Norte)')).toBeOnTheScreen();
    expect(screen.queryByText(/13\/11\/2026/)).toBeNull();

    // Overview toggle with accessibilityState.expanded
    const toggleBtn = screen.getByRole('button', { name: 'Mostrar todos os campos' });
    expect(toggleBtn.props.accessibilityState?.expanded).toBe(false);
    expect(screen.queryByText('Composição genética')).toBeNull();

    await fireEvent.press(toggleBtn);
    const collapseBtn = screen.getByRole('button', {
      name: 'Mostrar só os campos preenchidos',
    });
    expect(collapseBtn.props.accessibilityState?.expanded).toBe(true);
    expect(screen.getByText('Composição genética')).toBeOnTheScreen();

    // Herd vaccination deletion warns it applies to the entire herd
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir a vacinação de 12/11/2026' }));
    expect(
      screen.getByText(
        'Ela vale para o rebanho inteiro, não só para este animal. Esta ação não pode ser desfeita.'
      )
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));

    await waitFor(() => {
      expect(removeVaccineSpy).toHaveBeenCalledWith('vac-herd');
    });
  });

  it('opens the right routes for Adicionar, tapping an event row, and editing animal', async () => {
    const weight: WeightDevelopmentEventRecord = {
      id: 'w1',
      animalId: 'a1',
      eventDate: '2026-11-20',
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
    useWeightEventStore.setState({ records: [weight], status: 'ready' });

    await renderWithTempestProviders(<AnimalSheetScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar pesagem' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/management/animal/a1/weight');

    await fireEvent.press(screen.getByText('35 kg · 20/11/2026'));
    expect(mockRouter.push).toHaveBeenCalledWith('/management/animal/a1/weight?record=w1');

    await fireEvent.press(screen.getByRole('button', { name: 'Editar animal' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/management/animals?id=a1');
  });

  it('caps visible events at 5 and toggles "Ver todas (6)" / "Ver menos"', async () => {
    const weights: WeightDevelopmentEventRecord[] = Array.from({ length: 6 }, (_, i) => ({
      id: `w${i + 1}`,
      animalId: 'a1',
      eventDate: `2026-11-${String(10 + i).padStart(2, '0')}`,
      measurePeriod: 'OUTROS',
      weightKg: 30 + i + 1,
      ecc: 3,
      eventType: 'MANUAL',
      conformation: 3,
      precocity: 3,
      musculature: 3,
      createdAt: 1,
      updatedAt: 1,
    }));
    useWeightEventStore.setState({ records: weights, status: 'ready' });

    await renderWithTempestProviders(<AnimalSheetScreen />);

    expect(screen.getByText('Pesagens (6)')).toBeOnTheScreen();
    expect(screen.getByText('36 kg · 15/11/2026')).toBeOnTheScreen();
    expect(screen.queryByText('31 kg · 10/11/2026')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Ver todas (6)' }));
    expect(screen.getByText('31 kg · 10/11/2026')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ver menos' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Ver menos' }));
    expect(screen.queryByText('31 kg · 10/11/2026')).toBeNull();
  });

  it('shows linked analyses, opens analysis or verminose form, shows "Ver verminose" when registered, and retries on history error', async () => {
    const ana1: AnalysisRecord = {
      id: 'ana-1',
      createdAt: new Date(2026, 10, 20, 14, 0).getTime(),
      updatedAt: new Date(2026, 10, 20, 14, 0).getTime(),
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.9,
        rawClass: 'deworm',
        famachaScore: 4,
      },
      animalId: 'BR-1',
      linkedAnimalId: 'a1',
      species: 'ovino',
      vetScore: null,
      notes: '',
      syncStatus: 'pending',
      ownerId: null,
    };
    const ana2: AnalysisRecord = {
      ...ana1,
      id: 'ana-2',
      createdAt: new Date(2026, 10, 19, 10, 0).getTime(),
      classification: {
        recommendation: 'nao_vermifugar',
        confidence: 0.95,
        rawClass: 'ok',
        famachaScore: 2,
      },
    };
    const linkedVerminose: VerminoseEventRecord = {
      id: 'ver1',
      animalId: 'a1',
      eventDate: '2026-11-20',
      eventType: 'FAMACHAPP',
      famachaScore: 4,
      opgExam: null,
      hairsStanding: false,
      analysisId: null,
      localAnalysisId: 'ana-1',
      createdAt: 1,
      updatedAt: 1,
    };

    // Error state first with retry
    useHistoryStore.setState({ records: [], status: 'error' });
    const loadSpy = jest
      .spyOn(useHistoryStore.getState(), 'load')
      .mockImplementation(async () => undefined);

    await renderWithTempestProviders(<AnimalSheetScreen />);
    expect(loadSpy).toHaveBeenCalled();

    const retryBtn = screen.getByRole('button', { name: 'Tentar de novo' });
    await fireEvent.press(retryBtn);
    expect(loadSpy).toHaveBeenCalledTimes(2);

    // Populate analyses and verminose
    await act(async () => {
      useVerminoseStore.setState({ records: [linkedVerminose], status: 'ready' });
      useHistoryStore.setState({ records: [ana1, ana2], status: 'ready' });
    });

    expect(screen.getByText('Análises FAMACHA (2)')).toBeOnTheScreen();
    expect(screen.getByText('Vermifugar · Grau 4')).toBeOnTheScreen();
    expect(screen.getByText('Não Vermifugar · Grau 2')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Ver verminose' }));
    expect(mockRouter.push).toHaveBeenCalledWith(
      '/management/animal/a1/verminose?analysis=ana-1'
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Registrar verminose' }));
    expect(mockRouter.push).toHaveBeenCalledWith(
      '/management/animal/a1/verminose?analysis=ana-2'
    );

    await fireEvent.press(screen.getByText(/Vermifugar · Grau 4/));
    expect(mockRouter.push).toHaveBeenCalledWith('/result/ana-1');
  });

  it('caps linked analyses at 5 and toggles "Ver todas (6)" / "Ver menos"', async () => {
    const analyses: AnalysisRecord[] = Array.from({ length: 6 }, (_, i) => ({
      id: `ana-${i + 1}`,
      createdAt: new Date(2026, 10, 10 + i, 12, 0).getTime(),
      updatedAt: new Date(2026, 10, 10 + i, 12, 0).getTime(),
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar' as const,
        confidence: 0.9,
        rawClass: 'deworm',
        famachaScore: 4 as const,
      },
      animalId: 'BR-1',
      linkedAnimalId: 'a1',
      species: 'ovino' as const,
      vetScore: null,
      notes: `Análise ${i + 1}`,
      syncStatus: 'pending' as const,
      ownerId: null,
    }));
    useHistoryStore.setState({ records: analyses, status: 'ready' });

    await renderWithTempestProviders(<AnimalSheetScreen />);

    expect(screen.getByText('Análises FAMACHA (6)')).toBeOnTheScreen();
    expect(screen.getByText(/15\/11\/2026/)).toBeOnTheScreen();
    expect(screen.queryByText(/10\/11\/2026/)).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Ver todas (6)' }));
    expect(screen.getByText(/10\/11\/2026/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Ver menos' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Ver menos' }));
    expect(screen.queryByText(/10\/11\/2026/)).toBeNull();
  });

  it('deletes the animal, unlinks analyses, and returns to the list without flashing "Animal não encontrado"', async () => {
    const linkedAnalysis: AnalysisRecord = {
      id: 'ana-1',
      createdAt: 1000,
      updatedAt: 1000,
      imageOriginalUri: null,
      imageCropUri: null,
      detection: null,
      classification: {
        recommendation: 'vermifugar',
        confidence: 0.9,
        rawClass: 'deworm',
      },
      animalId: 'BR-1',
      linkedAnimalId: 'a1',
      species: 'ovino',
      vetScore: null,
      notes: '',
      syncStatus: 'pending',
      ownerId: null,
    };
    useHistoryStore.setState({ records: [linkedAnalysis], status: 'ready' });
    jest.spyOn(useHistoryStore.getState(), 'load').mockResolvedValue(undefined);
    const updateAnalysisSpy = jest
      .spyOn(useHistoryStore.getState(), 'update')
      .mockResolvedValue(null);
    const removeAnimalSpy = jest
      .spyOn(useAnimalStore.getState(), 'remove')
      .mockImplementation(async (id) => {
        useAnimalStore.setState((state) => ({
          ...state,
          records: state.records.filter((a) => a.id !== id),
        }));
      });

    await renderWithTempestProviders(<AnimalSheetScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir animal' }));
    expect(screen.getByText('Excluir o animal Mimosa?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));

    await waitFor(() => {
      expect(updateAnalysisSpy).toHaveBeenCalledWith('ana-1', { linkedAnimalId: null });
      expect(removeAnimalSpy).toHaveBeenCalledWith('a1');
      expect(mockRouter.back).toHaveBeenCalled();
    });
    expect(screen.queryByText('Animal não encontrado')).toBeNull();
  });

  it('never flashes "Animal não encontrado" while deleting and keeps DeleteDialog error on failure', async () => {
    let finishRemoval!: () => void;
    let failRemoval!: (err: Error) => void;
    const removeAnimalSpy = jest
      .spyOn(useAnimalStore.getState(), 'remove')
      .mockImplementationOnce(
        () =>
          new Promise<void>((_, reject) => {
            failRemoval = reject;
          })
      )
      .mockImplementationOnce(
        (id) =>
          new Promise<void>((resolve) => {
            useAnimalStore.setState((state) => ({
              ...state,
              records: state.records.filter((a) => a.id !== id),
            }));
            finishRemoval = resolve;
          })
      );

    await renderWithTempestProviders(<AnimalSheetScreen />);

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir animal' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));

    await act(async () => {
      failRemoval(new Error('sqlite failed'));
    });

    expect(
      await screen.findByText('Não foi possível excluir. Tente novamente.')
    ).toBeOnTheScreen();
    expect(screen.getByText('Excluir o animal Mimosa?')).toBeOnTheScreen();
    expect(screen.queryByText('Animal não encontrado')).toBeNull();

    // Retry succeeds: animal disappears from store before removal settles, yet not-found never appears
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }));
    await waitFor(() => {
      expect(removeAnimalSpy).toHaveBeenCalledTimes(2);
    });
    expect(useAnimalStore.getState().records.find((a) => a.id === 'a1')).toBeUndefined();
    expect(screen.queryByText('Animal não encontrado')).toBeNull();

    await act(async () => {
      finishRemoval();
    });
    await waitFor(() => {
      expect(mockRouter.back).toHaveBeenCalled();
    });
    expect(screen.queryByText('Animal não encontrado')).toBeNull();
  });
});
