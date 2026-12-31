import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { BackHandler } from 'react-native';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';

import type { Account } from '@/core/auth';
import { SPECIE_SEED_IDS } from '../api';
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

jest.mock('expo-crypto', () => ({
  randomUUID: () => 'new-record-uuid',
}));

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  canGoBack: jest.fn<() => boolean>(),
};

let mockSearchParams: {
  kind?: string | string[];
  id?: string | string[];
  earring?: string | string[];
  species?: string | string[];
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
const {
  useAnimalStore,
  useBatchStore,
  useCatalogStore,
  useHerdStore,
  useMedicineStore,
  usePropertyStore,
} = jest.requireActual<typeof import('../stores')>('../stores');
const { RecordFormScreen } = jest.requireActual<typeof import('../screens/RecordFormScreen')>(
  '../screens/RecordFormScreen'
);

const ACCOUNT: Account = {
  id: 'u1',
  email: 'ana@fazenda.com',
  name: 'Ana',
  isAdmin: false,
};

const OTHER_ACCOUNT: Account = {
  id: 'u2',
  email: 'bruno@fazenda.com',
  name: 'Bruno',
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
  useCatalogStore.setState({
    species: [
      { id: SPECIE_SEED_IDS.ovino, code: 'ovino', name: 'Ovino' },
      { id: SPECIE_SEED_IDS.caprino, code: 'caprino', name: 'Caprino' },
    ],
    races: [
      { id: 'r-ov', specieId: SPECIE_SEED_IDS.ovino, name: 'Santa Inês' },
      { id: 'r-cap', specieId: SPECIE_SEED_IDS.caprino, name: 'Boer' },
    ],
  });
}

function pressHardwareBack(): boolean | null | undefined {
  const calls = jest.mocked(BackHandler.addEventListener).mock.calls;
  const handler = calls[calls.length - 1]?.[1] as (() => boolean | null | undefined) | undefined;
  return handler?.();
}

describe('RecordFormScreen', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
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

  it('shows not-found screen for unknown kind (including Object prototype names) and redirects signed-out users to /management', async () => {
    mockSearchParams = { kind: 'toString' };
    const { unmount } = await renderWithTempestProviders(<RecordFormScreen />);

    expect(screen.getByText('Cadastro não encontrado')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar para a Gestão' }));
    expect(mockRouter.replace).toHaveBeenCalledWith('/management');
    await unmount();

    jest.clearAllMocks();
    setAuthState(null);
    mockSearchParams = { kind: 'properties' };
    await renderWithTempestProviders(<RecordFormScreen />);
    await waitFor(() => {
      expect(mockRouter.replace).toHaveBeenCalledWith('/management');
    });
  });

  it('creates and edits a property, with accent-insensitive city suggestions up to 5', async () => {
    const saveSpy = jest
      .spyOn(usePropertyStore.getState(), 'save')
      .mockImplementation(async (record) => record);

    mockSearchParams = { kind: 'properties' };
    const { unmount } = await renderWithTempestProviders(<RecordFormScreen />);

    expect(screen.getByText('Nova propriedade')).toBeOnTheScreen();
    await fireEvent.changeText(
      screen.getByLabelText('Nome da propriedade'),
      '  Fazenda   São João  '
    );
    await fireEvent.press(screen.getByLabelText('UF'));
    await fireEvent.press(await screen.findByText('PE — Pernambuco'));

    await fireEvent.changeText(screen.getByLabelText('Cidade'), 'sao');
    const suggestions = await screen.findAllByTestId(/^city-suggestion:/);
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.length).toBeLessThanOrEqual(5);

    await fireEvent.changeText(screen.getByLabelText('Cidade'), 'petrolina');
    await fireEvent.press(await screen.findByTestId('city-suggestion:Petrolina'));
    expect(screen.getByDisplayValue('Petrolina')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('switch', { name: 'Propriedade padrão' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }));

    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'new-record-uuid',
          name: 'Fazenda São João',
          state: 'PE',
          city: 'Petrolina',
          isDefault: true,
        })
      );
    });
    expect(mockRouter.back).toHaveBeenCalled();
    await unmount();

    // Edit property
    jest.clearAllMocks();
    const existing: PropertyRecord = {
      id: 'p1',
      name: 'Fazenda Antiga',
      state: 'MS',
      city: 'Bonito',
      isDefault: false,
      createdAt: 10,
      updatedAt: 20,
    };
    usePropertyStore.setState({ records: [existing], status: 'ready' });
    mockSearchParams = { kind: 'properties', id: 'p1' };
    await renderWithTempestProviders(<RecordFormScreen />);

    expect(screen.getByText('Editar propriedade')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Nome da propriedade'), 'Fazenda Nova');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'p1',
          name: 'Fazenda Nova',
          state: 'MS',
          city: 'Bonito',
        })
      );
    });
  });

  it('creates and edits herds, batches, and medicines with proper keyboards', async () => {
    const prop: PropertyRecord = {
      id: 'p1',
      name: 'Fazenda 1',
      state: 'PE',
      city: null,
      isDefault: false,
      createdAt: 1,
      updatedAt: 1,
    };
    usePropertyStore.setState({ records: [prop], status: 'ready' });

    const saveHerdSpy = jest
      .spyOn(useHerdStore.getState(), 'save')
      .mockImplementation(async (r) => r);
    const saveBatchSpy = jest
      .spyOn(useBatchStore.getState(), 'save')
      .mockImplementation(async (r) => r);
    const saveMedSpy = jest
      .spyOn(useMedicineStore.getState(), 'save')
      .mockImplementation(async (r) => r);

    // Create herd
    mockSearchParams = { kind: 'herds' };
    let view = await renderWithTempestProviders(<RecordFormScreen />);
    await fireEvent.changeText(screen.getByLabelText('Nome do rebanho'), 'Rebanho Norte');
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }));
    await waitFor(() => {
      expect(saveHerdSpy).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Rebanho Norte' })
      );
    });
    await view.unmount();

    // Edit batch
    const batch: BatchRecord = {
      id: 'b1',
      name: 'Piquete 1',
      propertyId: 'p1',
      description: 'Original',
      createdAt: 1,
      updatedAt: 1,
    };
    useBatchStore.setState({ records: [batch], status: 'ready' });
    mockSearchParams = { kind: 'batches', id: 'b1' };
    view = await renderWithTempestProviders(<RecordFormScreen />);
    await fireEvent.changeText(screen.getByLabelText('Nome do lote/piquete'), 'Piquete 2');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => {
      expect(saveBatchSpy).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'b1', name: 'Piquete 2', propertyId: 'p1' })
      );
    });
    await view.unmount();

    // Create medicine (number-pad on carência)
    mockSearchParams = { kind: 'medicines' };
    view = await renderWithTempestProviders(<RecordFormScreen />);
    const graceInput = screen.getByLabelText('Período de carência (dias)');
    expect(graceInput.props.keyboardType).toBe('number-pad');
    await fireEvent.changeText(screen.getByLabelText('Nome comercial'), 'Ivomec');
    await fireEvent.press(screen.getByLabelText('Tipo'));
    await fireEvent.press(await screen.findByText('Vermífugo (anti-helmíntico)'));
    await fireEvent.changeText(graceInput, '28');
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }));
    await waitFor(() => {
      expect(saveMedSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          commercialName: 'Ivomec',
          medicineType: 'ANTHELMINTIC',
          graceOfDaysPeriod: 28,
        })
      );
    });
    await view.unmount();

    // Edit medicine
    const med: MedicineRecord = {
      id: 'm1',
      commercialName: 'Ivomec',
      activePrinciple: 'Ivermectina',
      medicineType: 'ANTHELMINTIC',
      graceOfDaysPeriod: 28,
      createdAt: 1,
      updatedAt: 1,
    };
    useMedicineStore.setState({ records: [med], status: 'ready' });
    mockSearchParams = { kind: 'medicines', id: 'm1' };
    await renderWithTempestProviders(<RecordFormScreen />);
    await fireEvent.changeText(screen.getByLabelText('Princípio ativo'), 'Abamectina');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => {
      expect(saveMedSpy).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'm1', activePrinciple: 'Abamectina' })
      );
    });
  });

  it('creates and edits animals, drops incompatible herd/batch/race on change, and keeps missing refs', async () => {
    const p1: PropertyRecord = {
      id: 'p1',
      name: 'Fazenda 1',
      state: 'PE',
      city: null,
      isDefault: false,
      createdAt: 1,
      updatedAt: 1,
    };
    const p2: PropertyRecord = {
      id: 'p2',
      name: 'Fazenda 2',
      state: 'MS',
      city: null,
      isDefault: false,
      createdAt: 1,
      updatedAt: 1,
    };
    const h1: HerdRecord = {
      id: 'h1',
      name: 'Rebanho P1',
      propertyId: 'p1',
      specieId: null,
      foodManagementType: null,
      productionObjective: null,
      createdAt: 1,
      updatedAt: 1,
    };
    const b1: BatchRecord = {
      id: 'b1',
      name: 'Lote P1',
      propertyId: 'p1',
      description: null,
      createdAt: 1,
      updatedAt: 1,
    };
    usePropertyStore.setState({ records: [p1, p2], status: 'ready' });
    useHerdStore.setState({ records: [h1], status: 'ready' });
    useBatchStore.setState({ records: [b1], status: 'ready' });

    const saveAnimalSpy = jest
      .spyOn(useAnimalStore.getState(), 'save')
      .mockImplementation(async (r) => r);

    // Create animal: check decimal-pad, species->race clearing, property->herd/batch clearing
    mockSearchParams = { kind: 'animals' };
    const { unmount } = await renderWithTempestProviders(<RecordFormScreen />);

    expect(screen.getByLabelText('Peso ao nascer (kg)').props.keyboardType).toBe('decimal-pad');
    expect(screen.getByLabelText('Peso atual (kg)').props.keyboardType).toBe('decimal-pad');

    // Choose Ovino + Santa Inês
    await fireEvent.press(screen.getByLabelText('Espécie'));
    await fireEvent.press(await screen.findByText('Ovino'));
    await fireEvent.press(screen.getByLabelText('Raça'));
    await fireEvent.press(await screen.findByText('Santa Inês'));

    // Change species to Caprino -> race cleared
    await fireEvent.press(screen.getByLabelText('Espécie'));
    await fireEvent.press(await screen.findByText('Caprino'));
    expect(screen.queryByText('Santa Inês')).toBeNull();

    // Choose Rebanho P1 -> adopts Fazenda 1; then switch property to Fazenda 2 -> clears Rebanho P1
    await fireEvent.press(screen.getByLabelText('Rebanho'));
    await fireEvent.press(await screen.findByText('Rebanho P1'));
    expect(screen.getByText('Fazenda 1')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Lote'));
    await fireEvent.press(await screen.findByText('Lote P1'));

    await fireEvent.press(screen.getByLabelText('Propriedade'));
    await fireEvent.press(await screen.findByText('Fazenda 2'));
    expect(screen.queryByText('Rebanho P1')).toBeNull();
    expect(screen.queryByText('Lote P1')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Brinco'), 'BR-100');
    await fireEvent.changeText(screen.getByLabelText('Peso atual (kg)'), '42,5');
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }));

    await waitFor(() => {
      expect(saveAnimalSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          specieId: SPECIE_SEED_IDS.caprino,
          raceId: null,
          propertyId: 'p2',
          herdId: null,
          batchId: null,
          earringIdentification: 'BR-100',
          weight: 42.5,
        })
      );
    });
    await unmount();

    // Edit animal with missing references: keeps them selected & displays "Não encontrado neste aparelho"
    jest.clearAllMocks();
    const animalWithMissing: AnimalRecord = {
      id: 'a-edit',
      specieId: 'missing-specie',
      raceId: 'missing-race',
      propertyId: 'missing-prop',
      herdId: 'missing-herd',
      batchId: 'missing-batch',
      fatherId: 'missing-father',
      motherId: 'missing-mother',
      name: 'Mimosa',
      createdAt: 1,
      updatedAt: 1,
    };
    useAnimalStore.setState({ records: [animalWithMissing], status: 'ready' });
    mockSearchParams = { kind: 'animals', id: 'a-edit' };

    await renderWithTempestProviders(<RecordFormScreen />);
    expect(screen.getAllByText('Não encontrado neste aparelho').length).toBeGreaterThanOrEqual(7);

    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Mimosa II');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      expect(saveAnimalSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'a-edit',
          name: 'Mimosa II',
          specieId: 'missing-specie',
          raceId: 'missing-race',
          propertyId: 'missing-prop',
          herdId: 'missing-herd',
          batchId: 'missing-batch',
          fatherId: 'missing-father',
          motherId: 'missing-mother',
        })
      );
    });
  });

  it('reveals validation errors only after first attempt, blocks double tap, and keeps draft on save error', async () => {
    mockSearchParams = { kind: 'medicines' };
    let resolveSave!: (value: MedicineRecord) => void;
    const saveSpy = jest
      .spyOn(useMedicineStore.getState(), 'save')
      .mockRejectedValueOnce(new Error('sqlite failed'))
      .mockImplementationOnce(
        () =>
          new Promise<MedicineRecord>((resolve) => {
            resolveSave = resolve;
          })
      );

    await renderWithTempestProviders(<RecordFormScreen />);

    // Errors hidden before first submit attempt
    expect(screen.queryByText('Informe o nome comercial')).toBeNull();
    expect(screen.queryByText('Escolha o tipo')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }));
    expect(screen.getByText('Informe o nome comercial')).toBeOnTheScreen();
    expect(screen.getByText('Escolha o tipo')).toBeOnTheScreen();
    expect(saveSpy).not.toHaveBeenCalled();

    // Fill valid data and fail first save -> keeps typed data and shows message
    await fireEvent.changeText(screen.getByLabelText('Nome comercial'), 'Vacina Aftosa');
    await fireEvent.press(screen.getByLabelText('Tipo'));
    await fireEvent.press(await screen.findByText('Vacina'));

    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }));
    expect(
      await screen.findByText('Não foi possível salvar. Tente novamente.')
    ).toBeOnTheScreen();
    expect(screen.getByDisplayValue('Vacina Aftosa')).toBeOnTheScreen();

    // Double tap on save only triggers once while in-flight
    const submitBtn = screen.getByRole('button', { name: 'Cadastrar' });
    await fireEvent.press(submitBtn);
    await fireEvent.press(submitBtn);
    expect(saveSpy).toHaveBeenCalledTimes(2); // 1 failed + 1 pending

    await act(async () => {
      resolveSave({
        id: 'new-record-uuid',
        commercialName: 'Vacina Aftosa',
        activePrinciple: null,
        medicineType: 'VACCINE',
        graceOfDaysPeriod: null,
        createdAt: 1,
        updatedAt: 1,
      });
    });

    await waitFor(() => {
      expect(mockRouter.back).toHaveBeenCalled();
    });
  });

  it('uses fresh store record as edit base to preserve synced fields, and aborts if deleted elsewhere', async () => {
    const initial: PropertyRecord = {
      id: 'p1',
      name: 'Fazenda Original',
      state: 'PE',
      city: 'Recife',
      isDefault: false,
      createdAt: 10,
      updatedAt: 20,
    };
    usePropertyStore.setState({ records: [initial], status: 'ready' });
    mockSearchParams = { kind: 'properties', id: 'p1' };

    const saveSpy = jest
      .spyOn(usePropertyStore.getState(), 'save')
      .mockImplementation(async (r) => r);

    const view1 = await renderWithTempestProviders(<RecordFormScreen />);

    // Sync updates iagroProducerId in store while form is open
    await act(async () => {
      usePropertyStore.setState({
        records: [{ ...initial, iagroProducerId: 'iagro-synced-99', ownerId: 'u1' }],
        status: 'ready',
      });
    });

    await fireEvent.changeText(screen.getByLabelText('Nome da propriedade'), 'Fazenda Editada');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'p1',
          name: 'Fazenda Editada',
          iagroProducerId: 'iagro-synced-99',
          ownerId: 'u1',
        })
      );
    });
    await view1.unmount();

    // Now test record deleted on another device while form is open
    jest.clearAllMocks();
    usePropertyStore.setState({ records: [initial], status: 'ready' });
    const view2 = await renderWithTempestProviders(<RecordFormScreen />);
    await act(async () => {
      usePropertyStore.setState({ records: [], status: 'ready' });
    });

    await fireEvent.changeText(screen.getByLabelText('Nome da propriedade'), 'Tentativa');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    expect(
      await screen.findByText('Este cadastro foi excluído em outro aparelho.')
    ).toBeOnTheScreen();
    expect(saveSpy).not.toHaveBeenCalled();
    await view2.unmount();
  });

  it('asks before discarding dirty changes on back/Android back, exits directly when clean, and never saves into a switched account', async () => {
    mockSearchParams = { kind: 'batches' };
    const saveSpy = jest
      .spyOn(useBatchStore.getState(), 'save')
      .mockImplementation(async (r) => r);

    await renderWithTempestProviders(<RecordFormScreen />);

    // Clean exit via AppBar back
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(screen.queryByText('Descartar alterações?')).toBeNull();
    expect(mockRouter.back).toHaveBeenCalledTimes(1);

    // Dirty exit via Android hardware back -> ask -> Continuar editando
    await fireEvent.changeText(screen.getByLabelText('Nome do lote/piquete'), 'Lote Novo');
    await act(async () => {
      expect(pressHardwareBack()).toBe(true);
    });
    expect(screen.getByText('Descartar alterações?')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Continuar editando' }));
    expect(screen.queryByText('Descartar alterações?')).toBeNull();
    expect(screen.getByDisplayValue('Lote Novo')).toBeOnTheScreen();

    // Dirty exit via AppBar back -> Descartar
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(screen.getByText('Descartar alterações?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Descartar' }));
    expect(mockRouter.back).toHaveBeenCalledTimes(2);

    // Account switch while form is open -> never saves to the new account
    await act(async () => {
      setAuthState(OTHER_ACCOUNT);
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }));
    expect(saveSpy).not.toHaveBeenCalled();
  });

  it('prefills earring and species when creating an animal from an analysis link', async () => {
    const saveSpy = jest
      .spyOn(useAnimalStore.getState(), 'save')
      .mockImplementation(async (r) => r);

    mockSearchParams = { kind: 'animals', earring: 'NOVO-7', species: 'caprino' };
    await renderWithTempestProviders(<RecordFormScreen />);

    expect(screen.getByDisplayValue('NOVO-7')).toBeOnTheScreen();
    expect(screen.getByText('Caprino')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar' }));
    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          earringIdentification: 'NOVO-7',
          specieId: SPECIE_SEED_IDS.caprino,
        })
      );
    });
  });
});
