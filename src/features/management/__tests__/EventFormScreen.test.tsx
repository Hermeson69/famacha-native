import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';

import type { Account } from '@/core/auth';
import type { AnalysisRecord } from '@/features/history/types';
import { SPECIE_SEED_IDS } from '../api';
import type {
  AnimalMovementRecord,
  AnimalRecord,
  ClinicalOccurrenceRecord,
  HerdRecord,
  PropertyRecord,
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

let mockUuidCounter = 0;
jest.mock('expo-crypto', () => ({
  randomUUID: () => `new-event-uuid-${++mockUuidCounter}`,
}));

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn<() => boolean>(),
};

let mockSearchParams: {
  id?: string | string[];
  event?: string | string[];
  record?: string | string[];
  analysis?: string | string[];
} = {};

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
  useClinicalOccurrenceStore,
  useHerdStore,
  useMedicineStore,
  usePropertyStore,
  useVaccineStore,
  useVerminoseStore,
  useWeightEventStore,
} = jest.requireActual<typeof import('../stores')>('../stores');
const { EventFormScreen } = jest.requireActual<typeof import('../screens/EventFormScreen')>(
  '../screens/EventFormScreen'
);

const ACCOUNT: Account = {
  id: 'u1',
  email: 'ana@fazenda.com',
  name: 'Ana',
  isAdmin: false,
};

const ANIMAL: AnimalRecord = {
  id: 'a1',
  specieId: SPECIE_SEED_IDS.ovino,
  name: 'Mimosa',
  earringIdentification: 'BR-1',
  status: 'ALIVE',
  propertyId: 'p1',
  herdId: 'h1',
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
  useAnimalStore.setState({ records: [ANIMAL], status: 'ready' });
  usePropertyStore.setState({ records: [], status: 'ready' });
  useHerdStore.setState({ records: [], status: 'ready' });
  useMedicineStore.setState({ records: [], status: 'ready' });
  useVerminoseStore.setState({ records: [], status: 'ready' });
  useWeightEventStore.setState({ records: [], status: 'ready' });
  useClinicalOccurrenceStore.setState({ records: [], status: 'ready' });
  useAnimalMovementStore.setState({ records: [], status: 'ready' });
  useVaccineStore.setState({ records: [], status: 'ready' });
  useHistoryStore.setState({ records: [], status: 'ready' });
}

function pressSegment(groupLabel: string, optionLabel: string) {
  const group = screen.getByLabelText(groupLabel);
  return fireEvent.press(within(group).getByRole('tab', { name: optionLabel }));
}

describe('EventFormScreen', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    mockUuidCounter = 0;
    mockSearchParams = {};
    mockRouter.canGoBack.mockReturnValue(true);
    jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove: jest.fn() });
    await AsyncStorage.clear();
    await waitForAuthHydration();
    setAuthState(ACCOUNT);
    setAllStoresReady();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows not-found for unknown event kind including Object prototype names', async () => {
    mockSearchParams = { id: 'x', event: 'toString' };
    await renderWithTempestProviders(<EventFormScreen />);

    expect(screen.getByText(/não encontrado/i)).toBeOnTheScreen();
  });

  it('creates a new weighing with the right fields and refuses saving empty', async () => {
    const saveSpy = jest
      .spyOn(useWeightEventStore.getState(), 'save')
      .mockImplementation(async (record) => record);

    mockSearchParams = { id: 'a1', event: 'weight' };
    await renderWithTempestProviders(<EventFormScreen />);

    // Saving empty shows errors and does not save
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar' }));
    expect(screen.getByText('Informe o peso')).toBeOnTheScreen();
    expect(screen.getAllByText('Escolha de 1 a 5')).toHaveLength(4);
    expect(saveSpy).not.toHaveBeenCalled();

    // Fill fields and save
    await fireEvent.press(screen.getByLabelText('Período de mensuração'));
    await fireEvent.press(await screen.findByText('Desmame'));
    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '34,5');
    await pressSegment('Escore de condição corporal (ECC)', '4');
    await pressSegment('Conformação (C)', '3');
    await pressSegment('Precocidade (P)', '5');
    await pressSegment('Musculatura (M)', '2');

    await fireEvent.press(screen.getByRole('button', { name: 'Registrar' }));

    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'new-event-uuid-1',
          animalId: 'a1',
          measurePeriod: 'DESMAME',
          weightKg: 34.5,
          eventType: 'MANUAL',
          ecc: 4,
          conformation: 3,
          precocity: 5,
          musculature: 2,
        })
      );
    });
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it('prevents double tap while saving and preserves id and server fields on edit', async () => {
    let resolveSave!: (r: ClinicalOccurrenceRecord) => void;
    const saveClinicalSpy = jest
      .spyOn(useClinicalOccurrenceStore.getState(), 'save')
      .mockImplementationOnce(
        () =>
          new Promise<ClinicalOccurrenceRecord>((resolve) => {
            resolveSave = resolve;
          })
      );

    mockSearchParams = { id: 'a1', event: 'clinical' };
    const view1 = await renderWithTempestProviders(<EventFormScreen />);

    await fireEvent.changeText(screen.getByLabelText('Doença'), 'Mamite');
    const submitBtn = screen.getByRole('button', { name: 'Registrar' });
    await fireEvent.press(submitBtn);
    await fireEvent.press(submitBtn);
    expect(saveClinicalSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveSave({
        id: 'new-event-uuid-1',
        animalId: 'a1',
        disease: 'Mamite',
        eventDate: '2026-12-31',
        description: null,
        createdAt: 1,
        updatedAt: 1,
      });
    });
    await waitFor(() => {
      expect(mockRouter.back).toHaveBeenCalledTimes(1);
    });
    await view1.unmount();

    // Edit weighing: keeps id, ownerId, iagroId, and eventType PRED_PESO
    const existingWeight: WeightDevelopmentEventRecord = {
      id: 'w-edit',
      ownerId: 'u1',
      iagroId: 'iagro-w1',
      animalId: 'a1',
      eventDate: '2026-11-20',
      measurePeriod: 'OUTROS',
      weightKg: 35,
      ecc: 3,
      eventType: 'PRED_PESO',
      conformation: 3,
      precocity: 3,
      musculature: 3,
      createdAt: 10,
      updatedAt: 20,
    };
    useWeightEventStore.setState({ records: [existingWeight], status: 'ready' });
    const saveWeightSpy = jest
      .spyOn(useWeightEventStore.getState(), 'save')
      .mockImplementation(async (r) => r);

    mockSearchParams = { id: 'a1', event: 'weight', record: 'w-edit' };
    await renderWithTempestProviders(<EventFormScreen />);

    expect(screen.getByText('Peso estimado pelo PredPeso')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '36,2');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      expect(saveWeightSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'w-edit',
          ownerId: 'u1',
          iagroId: 'iagro-w1',
          eventType: 'PRED_PESO',
          weightKg: 36.2,
        })
      );
    });
  });

  it('edits existing verminose when opened from an analysis that already has one, or prefills/opens empty otherwise', async () => {
    const analysisWithVerminose: AnalysisRecord = {
      id: 'ana-1',
      createdAt: new Date(2026, 10, 20, 10, 0).getTime(),
      updatedAt: new Date(2026, 10, 20, 10, 0).getTime(),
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
    const analysisFresh: AnalysisRecord = {
      ...analysisWithVerminose,
      id: 'ana-2',
      vetScore: 2,
    };
    const existingVerminose: VerminoseEventRecord = {
      id: 'ver-1',
      ownerId: 'u1',
      iagroMedicineId: 'iagro-med-1',
      animalId: 'a1',
      eventDate: '2026-11-20',
      eventType: 'FAMACHAPP',
      famachaScore: 4,
      opgExam: 100,
      hairsStanding: false,
      analysisId: null,
      localAnalysisId: 'ana-1',
      createdAt: 10,
      updatedAt: 20,
    };

    useHistoryStore.setState({
      records: [analysisWithVerminose, analysisFresh],
      status: 'ready',
    });
    useVerminoseStore.setState({ records: [existingVerminose], status: 'ready' });
    const saveSpy = jest
      .spyOn(useVerminoseStore.getState(), 'save')
      .mockImplementation(async (r) => r);

    // Existing verminose for ana-1 -> opens for edit
    mockSearchParams = { id: 'a1', event: 'verminose', analysis: 'ana-1' };
    const view1 = await renderWithTempestProviders(<EventFormScreen />);

    expect(screen.getByText('Editar verminose')).toBeOnTheScreen();
    expect(screen.getByText('Registrado a partir de uma análise FAMACHApp')).toBeOnTheScreen();
    expect(screen.getByDisplayValue('100')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('OPG (ovos por grama)'), '250');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'ver-1',
          localAnalysisId: 'ana-1',
          iagroMedicineId: 'iagro-med-1',
          opgExam: 250,
        })
      );
    });
    await view1.unmount();

    // Fresh analysis ana-2 -> prefills score 2 and FAMACHAPP; stays in create mode while saving
    jest.clearAllMocks();
    let finishAna2Save!: () => void;
    saveSpy.mockImplementationOnce(
      (record) =>
        new Promise<VerminoseEventRecord>((resolve) => {
          useVerminoseStore.setState((state) => ({
            ...state,
            records: [...state.records, record],
          }));
          finishAna2Save = () => resolve(record);
        })
    );
    mockSearchParams = { id: 'a1', event: 'verminose', analysis: 'ana-2' };
    const view2 = await renderWithTempestProviders(<EventFormScreen />);

    expect(screen.getByText('Registrar verminose')).toBeOnTheScreen();
    expect(screen.getByText('Registrado a partir de uma análise FAMACHApp')).toBeOnTheScreen();
    const scoreGroup = screen.getByLabelText('Grau FAMACHA');
    expect(within(scoreGroup).getByRole('tab', { name: '2' })).toBeSelected();

    await fireEvent.press(screen.getByRole('button', { name: 'Registrar' }));
    expect(saveSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Registrar verminose')).toBeOnTheScreen();
    expect(screen.queryByText('Editar verminose')).toBeNull();

    await act(async () => {
      finishAna2Save();
    });
    await waitFor(() => {
      expect(mockRouter.back).toHaveBeenCalledTimes(1);
    });
    await view2.unmount();

    // Nonexistent analysis -> empty manual form
    mockSearchParams = { id: 'a1', event: 'verminose', analysis: 'missing-ana' };
    await renderWithTempestProviders(<EventFormScreen />);
    expect(screen.getByText('Registrar verminose')).toBeOnTheScreen();
    expect(screen.queryByText('Registrado a partir de uma análise FAMACHApp')).toBeNull();
  });

  it('updates animal status to DEAD on movement Morte when switch is on, skips when off, and reuses movement id after animal save failure', async () => {
    const savedMovements: AnimalMovementRecord[] = [];
    const saveMovementSpy = jest
      .spyOn(useAnimalMovementStore.getState(), 'save')
      .mockImplementation(async (record) => {
        const idx = savedMovements.findIndex((m) => m.id === record.id);
        if (idx >= 0) savedMovements[idx] = record;
        else savedMovements.push(record);
        return record;
      });
    const saveAnimalSpy = jest
      .spyOn(useAnimalStore.getState(), 'save')
      .mockRejectedValueOnce(new Error('sqlite failed'))
      .mockImplementation(async (r) => r);

    mockSearchParams = { id: 'a1', event: 'movement' };
    const view1 = await renderWithTempestProviders(<EventFormScreen />);

    // Switch appears only after choosing a reason
    expect(screen.queryByRole('switch')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '42,5');
    await fireEvent.press(screen.getByLabelText('Motivo da saída'));
    await fireEvent.press(await screen.findByText('Morte'));

    const statusSwitch = screen.getByRole('switch', {
      name: 'Atualizar a situação do animal para Morto',
    });
    expect(statusSwitch).toBeOnTheScreen();

    // First attempt: movement saves, animal save fails -> error shown
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar' }));
    expect(
      await screen.findByText('Não foi possível salvar. Tente novamente.')
    ).toBeOnTheScreen();

    // Retry: saves with the SAME movement id, leaving only one movement
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar' }));
    await waitFor(() => {
      expect(mockRouter.back).toHaveBeenCalledTimes(1);
    });
    expect(saveMovementSpy).toHaveBeenCalledTimes(2);
    expect(savedMovements).toHaveLength(1);
    expect(savedMovements[0].id).toBe('new-event-uuid-1');
    expect(saveAnimalSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: 'a1', status: 'DEAD' })
    );
    await view1.unmount();

    // With switch toggled OFF -> does not touch the animal
    jest.clearAllMocks();
    const saveAnimalNoTouchSpy = jest
      .spyOn(useAnimalStore.getState(), 'save')
      .mockImplementation(async (r) => r);
    mockSearchParams = { id: 'a1', event: 'movement' };
    await renderWithTempestProviders(<EventFormScreen />);

    await fireEvent.changeText(screen.getByLabelText('Peso (kg)'), '40');
    await fireEvent.press(screen.getByLabelText('Motivo da saída'));
    await fireEvent.press(await screen.findByText('Morte'));
    await fireEvent.press(
      screen.getByRole('switch', { name: 'Atualizar a situação do animal para Morto' })
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Registrar' }));

    await waitFor(() => {
      expect(mockRouter.back).toHaveBeenCalledTimes(1);
    });
    expect(saveAnimalNoTouchSpy).not.toHaveBeenCalled();
  });

  it('shows deleted-animal message and does not save when animal is deleted while editing', async () => {
    const existing: ClinicalOccurrenceRecord = {
      id: 'c1',
      animalId: 'a1',
      disease: 'Verminose',
      eventDate: '2026-11-20',
      description: null,
      createdAt: 1,
      updatedAt: 1,
    };
    useClinicalOccurrenceStore.setState({ records: [existing], status: 'ready' });
    const saveSpy = jest
      .spyOn(useClinicalOccurrenceStore.getState(), 'save')
      .mockImplementation(async (r) => r);

    mockSearchParams = { id: 'a1', event: 'clinical', record: 'c1' };
    await renderWithTempestProviders(<EventFormScreen />);

    await act(async () => {
      useAnimalStore.setState({ records: [], status: 'ready' });
    });

    await fireEvent.changeText(screen.getByLabelText('Doença'), 'Pneumonia');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(
      await screen.findByText('Este animal foi excluído em outro aparelho.')
    ).toBeOnTheScreen();
    expect(saveSpy).not.toHaveBeenCalled();
  });

  it('renders vaccine target selector and empty-medicine helper text', async () => {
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
    const prop: PropertyRecord = {
      id: 'p1',
      name: 'Fazenda Boa',
      state: 'PE',
      city: null,
      isDefault: true,
      createdAt: 1,
      updatedAt: 1,
    };
    useHerdStore.setState({ records: [herd], status: 'ready' });
    usePropertyStore.setState({ records: [prop], status: 'ready' });

    mockSearchParams = { id: 'a1', event: 'vaccine' };
    await renderWithTempestProviders(<EventFormScreen />);

    expect(
      screen.getByText('Cadastre o medicamento na aba Medicamentos da Gestão.')
    ).toBeOnTheScreen();
    expect(screen.queryByLabelText('Rebanho')).toBeNull();
    expect(screen.queryByLabelText('Propriedade')).toBeNull();

    await pressSegment('Tipo de aplicação', 'Rebanho inteiro');
    expect(screen.getByLabelText('Rebanho')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Propriedade')).toBeNull();

    await pressSegment('Tipo de aplicação', 'Fazenda inteira');
    expect(screen.getByLabelText('Propriedade')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Rebanho')).toBeNull();
  });
});
