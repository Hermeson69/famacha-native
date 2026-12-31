import { describe, expect, it } from '@jest/globals';

import type { AnimalRecord, SpecieRecord } from '../../types';
import {
  animalLinkView,
  animalSummary,
  earringKey,
  isSpeciesDivergent,
  linkedIdFor,
  resolveAnimalMatch,
  speciesOfAnimal,
} from '../index';

const OVINO_ID = 'f8a3cb9d-9b58-4ad3-8d67-242bd659f02f';
const CAPRINO_ID = '32d08186-ac3b-4774-97ac-2fe9f93cdb5c';

const CATALOG: readonly SpecieRecord[] = [
  { id: OVINO_ID, code: 'ovino', name: 'Ovino' },
  { id: CAPRINO_ID, code: 'caprino', name: 'Caprino' },
];

function makeAnimal(overrides: Partial<AnimalRecord> = {}): AnimalRecord {
  return {
    id: 'a1',
    specieId: OVINO_ID,
    earringIdentification: 'AB-12',
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

describe('earringKey, resolveAnimalMatch, speciesOfAnimal, animalSummary', () => {
  it('normalizes ear tags case-insensitively and ignores extra whitespace', () => {
    expect(earringKey('  ab-12  ')).toBe('ab-12');
    expect(earringKey('AB   12')).toBe('ab 12');
    expect(earringKey('   ')).toBe('');
  });

  it('resolves empty, none, single, and multiple matches across case and spacing', () => {
    const a1 = makeAnimal({ id: 'a1', earringIdentification: 'AB-12' });
    const a2 = makeAnimal({ id: 'a2', earringIdentification: 'ab-12', specieId: CAPRINO_ID });
    const noTag = makeAnimal({ id: 'a3', earringIdentification: null });

    expect(resolveAnimalMatch([a1], '  ')).toEqual({ kind: 'empty' });
    expect(resolveAnimalMatch([a1, noTag], ' novo  7 ')).toEqual({
      kind: 'none',
      earring: 'novo 7',
    });
    expect(resolveAnimalMatch([a1], 'ab-12 ')).toEqual({ kind: 'single', animal: a1 });
    expect(resolveAnimalMatch([a1, a2], 'ab-12 ')).toEqual({
      kind: 'multiple',
      candidates: [a1, a2],
    });
  });

  it('reads species from catalog or seeded fallback ids and detects divergence', () => {
    const goat = makeAnimal({ id: 'g1', specieId: CAPRINO_ID });
    const bovine = makeAnimal({ id: 'b1', specieId: 'bovino' });

    expect(speciesOfAnimal(goat, CATALOG)).toBe('caprino');
    expect(speciesOfAnimal(goat, [])).toBe('caprino');
    expect(speciesOfAnimal(bovine, [])).toBeNull();

    expect(isSpeciesDivergent(goat, 'ovino', CATALOG)).toBe(true);
    expect(isSpeciesDivergent(goat, 'caprino', CATALOG)).toBe(false);
    expect(isSpeciesDivergent(bovine, 'ovino', CATALOG)).toBe(false);
  });

  it('formats animalSummary with earring, species, and origin', () => {
    expect(animalSummary(makeAnimal({ earringIdentification: 'BR-5', iagroId: 'x' }), CATALOG)).toBe(
      'Brinco BR-5 · Ovino · IAGRO'
    );
    expect(animalSummary(makeAnimal({ earringIdentification: null, iagroId: null }), CATALOG)).toBe(
      'Ovino · FAMACHApp'
    );
  });
});

describe('linkedIdFor and animalLinkView', () => {
  const sheep = makeAnimal({ id: 'a1', earringIdentification: 'AB-12', specieId: OVINO_ID });
  const goatSameTag = makeAnimal({
    id: 'a2',
    earringIdentification: 'ab-12',
    specieId: CAPRINO_ID,
  });

  it('matches earring "ab-12 " to animal "AB-12" automatically when unique', () => {
    expect(linkedIdFor([sheep], 'ab-12 ', null)).toBe('a1');
    expect(
      animalLinkView({
        animals: [sheep],
        catalog: CATALOG,
        earring: 'ab-12 ',
        species: 'ovino',
        choice: null,
      })
    ).toEqual({
      kind: 'linked',
      animal: sheep,
      divergentSpecies: null,
    });
  });

  it('returns unlinked with both candidates and null id when two animals share the earring', () => {
    expect(linkedIdFor([sheep, goatSameTag], 'ab-12 ', null)).toBeNull();
    expect(
      animalLinkView({
        animals: [sheep, goatSameTag],
        catalog: CATALOG,
        earring: 'ab-12 ',
        species: 'ovino',
        choice: null,
      })
    ).toEqual({
      kind: 'unlinked',
      candidates: [sheep, goatSameTag],
    });
  });

  it('does not auto-relink when choice for the current earring is explicitly null', () => {
    const choice = { key: 'ab-12', animalId: null };
    expect(linkedIdFor([sheep], 'ab-12 ', choice)).toBeNull();
    expect(
      animalLinkView({
        animals: [sheep],
        catalog: CATALOG,
        earring: 'ab-12 ',
        species: 'ovino',
        choice,
      })
    ).toEqual({
      kind: 'unlinked',
      candidates: [sheep],
    });
  });

  it('ignores a choice made for a different earring', () => {
    const choiceForOtherTag = { key: 'xy-99', animalId: null };
    expect(linkedIdFor([sheep], 'ab-12 ', choiceForOtherTag)).toBe('a1');
    expect(
      animalLinkView({
        animals: [sheep],
        catalog: CATALOG,
        earring: 'ab-12 ',
        species: 'ovino',
        choice: choiceForOtherTag,
      })
    ).toEqual({
      kind: 'linked',
      animal: sheep,
      divergentSpecies: null,
    });
  });

  it('returns linked-elsewhere when choice points to an animal id not on this device', () => {
    const choice = { key: 'ab-12', animalId: 'missing-animal' };
    expect(linkedIdFor([sheep], 'ab-12 ', choice)).toBe('missing-animal');
    expect(
      animalLinkView({
        animals: [sheep],
        catalog: CATALOG,
        earring: 'ab-12 ',
        species: 'ovino',
        choice,
      })
    ).toEqual({ kind: 'linked-elsewhere' });
  });

  it('reports divergentSpecies when linked animal species differs from analysis species', () => {
    const choice = { key: 'ab-12', animalId: 'a2' };
    expect(
      animalLinkView({
        animals: [sheep, goatSameTag],
        catalog: CATALOG,
        earring: 'ab-12 ',
        species: 'ovino',
        choice,
      })
    ).toEqual({
      kind: 'linked',
      animal: goatSameTag,
      divergentSpecies: 'caprino',
    });
  });

  it('returns idle for blank earring and not-found when no animal matches', () => {
    expect(linkedIdFor([sheep], '   ', { key: 'ab-12', animalId: 'a1' })).toBeNull();
    expect(
      animalLinkView({
        animals: [sheep],
        catalog: CATALOG,
        earring: '   ',
        species: 'ovino',
        choice: null,
      })
    ).toEqual({ kind: 'idle' });
    expect(
      animalLinkView({
        animals: [sheep],
        catalog: CATALOG,
        earring: ' ZZ-9 ',
        species: 'ovino',
        choice: null,
      })
    ).toEqual({ kind: 'not-found', earring: 'ZZ-9' });
  });
});
