import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';

import type { Account } from '@/core/auth';
import type { Species } from '@/features/history/types';
import { SPECIE_SEED_IDS } from '../api';
import type { AnimalRecord } from '../types';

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

const { useAuthStore } = jest.requireActual<typeof import('@/core/auth')>('@/core/auth');
const { useAnimalStore, useCatalogStore } = jest.requireActual<typeof import('../stores')>(
  '../stores'
);
const { useAnimalLink } = jest.requireActual<typeof import('../hooks/useAnimalLink')>(
  '../hooks/useAnimalLink'
);
const { AnimalLinkPanel } = jest.requireActual<typeof import('../components/AnimalLinkPanel')>(
  '../components/AnimalLinkPanel'
);

const ACCOUNT: Account = {
  id: 'u1',
  email: 'ana@fazenda.com',
  name: 'Ana',
  isAdmin: false,
};

const SHEEP: AnimalRecord = {
  id: 'a1',
  specieId: SPECIE_SEED_IDS.ovino,
  name: 'Mimosa',
  earringIdentification: 'BR-1',
  createdAt: 1,
  updatedAt: 1,
};

const GOAT: AnimalRecord = {
  id: 'a2',
  specieId: SPECIE_SEED_IDS.caprino,
  name: 'Estrela',
  earringIdentification: 'br-1',
  createdAt: 1,
  updatedAt: 1,
};

function Harness({
  earring,
  species = 'ovino',
  initial = null,
  onRegisterAnimal,
}: {
  earring: string;
  species?: Species;
  initial?: { key: string; animalId: string | null } | null;
  onRegisterAnimal?: (tag: string) => void;
}) {
  const link = useAnimalLink({ earring, species, initial });
  return (
    <AnimalLinkPanel
      view={link.view}
      species={species}
      onChoose={link.choose}
      onSpeciesChange={() => undefined}
      onRegisterAnimal={onRegisterAnimal}
    />
  );
}

describe('AnimalLinkPanel and useAnimalLink', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    useAuthStore.setState({ user: ACCOUNT, token: 'token-1' });
    useAnimalStore.setState({ records: [SHEEP], status: 'ready' });
    useCatalogStore.setState({
      species: [
        { id: SPECIE_SEED_IDS.ovino, code: 'ovino', name: 'Ovino' },
        { id: SPECIE_SEED_IDS.caprino, code: 'caprino', name: 'Caprino' },
      ],
      races: [],
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows linked animal, summary, Desfazer, and Ligar a <nome> after undoing', async () => {
    await renderWithTempestProviders(<Harness earring="br-1" />);

    expect(screen.getByText('Ligado a Mimosa')).toBeOnTheScreen();
    expect(screen.getByText('Brinco BR-1 · Ovino · FAMACHApp')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Desfazer' }));
    expect(screen.getByRole('button', { name: 'Ligar a Mimosa' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Ligar a Mimosa' }));
    expect(screen.getByText('Ligado a Mimosa')).toBeOnTheScreen();
  });

  it('shows species divergence message and action button when animal species differs', async () => {
    useAnimalStore.setState({ records: [GOAT], status: 'ready' });
    await renderWithTempestProviders(<Harness earring="BR-1" species="ovino" />);

    expect(
      screen.getByText(
        'O animal está cadastrado como Caprino, mas a análise está como Ovino.'
      )
    ).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: 'Usar Caprino na análise' })
    ).toBeOnTheScreen();
  });

  it('lists touchable candidates when multiple animals share the ear tag', async () => {
    useAnimalStore.setState({ records: [SHEEP, GOAT], status: 'ready' });
    await renderWithTempestProviders(<Harness earring="BR-1" />);

    expect(
      screen.getByText(
        'Mais de um animal tem este brinco. Escolha qual é o desta análise.'
      )
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Estrela'));
    expect(screen.getByText('Ligado a Estrela')).toBeOnTheScreen();
  });

  it('shows not-found message and Cadastrar este animal only when onRegisterAnimal is passed', async () => {
    const onRegister = jest.fn();
    const view1 = await renderWithTempestProviders(<Harness earring="ZZ-9" />);
    expect(screen.getByText('Nenhum animal com este brinco')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Cadastrar este animal' })).toBeNull();
    await view1.unmount();

    await renderWithTempestProviders(
      <Harness earring="ZZ-9" onRegisterAnimal={onRegister} />
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Cadastrar este animal' }));
    expect(onRegister).toHaveBeenCalledWith('ZZ-9');
  });

  it('shows linked-elsewhere notice with Desfazer and hides panel when signed out or loading', async () => {
    const view1 = await renderWithTempestProviders(
      <Harness earring="BR-1" initial={{ key: 'br-1', animalId: 'gone-id' }} />
    );
    expect(
      screen.getByText('O cadastro desse animal ainda não está neste aparelho.')
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Desfazer' }));
    expect(screen.getByRole('button', { name: 'Ligar a Mimosa' })).toBeOnTheScreen();
    await view1.unmount();

    useAuthStore.setState({ user: null, token: null });
    const view2 = await renderWithTempestProviders(<Harness earring="BR-1" />);
    expect(screen.queryByText(/Ligado|Ligar|Nenhum/)).toBeNull();
    await view2.unmount();

    useAuthStore.setState({ user: ACCOUNT, token: 'token-1' });
    useAnimalStore.setState({ records: [SHEEP], status: 'loading' });
    await renderWithTempestProviders(<Harness earring="BR-1" />);
    expect(screen.queryByText(/Ligado|Ligar|Nenhum/)).toBeNull();
  });
});
