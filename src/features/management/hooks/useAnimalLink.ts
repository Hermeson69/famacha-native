import { useCallback, useMemo, useState } from 'react';

import { useAuthStore } from '@/core/auth';
import type { Species } from '@/features/history/types';

import {
  type AnimalLinkView,
  animalLinkView,
  earringKey,
  type LinkChoice,
  linkedIdFor,
} from '../rules/animalLink';
import { useAnimalStore, useCatalogStore } from '../stores';

export interface UseAnimalLinkOptions {
  earring: string;
  species: Species;
  initial: LinkChoice | null;
}

export interface UseAnimalLinkResult {
  view: AnimalLinkView;
  linkedAnimalId: string | null;
  choose: (animalId: string | null) => void;
}

/**
 * Resolves the animal linked to an analysis by ear tag. When signed out or while
 * the animal store has not finished loading, stays `idle` and preserves only the
 * stored link for the matching ear tag.
 */
export function useAnimalLink({
  earring,
  species,
  initial,
}: UseAnimalLinkOptions): UseAnimalLinkResult {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const animals = useAnimalStore((state) => state.records);
  const animalsStatus = useAnimalStore((state) => state.status);
  const catalog = useCatalogStore((state) => state.species);

  const [choice, setChoice] = useState<LinkChoice | null>(initial);

  const choose = useCallback(
    (animalId: string | null) => {
      const key = earringKey(earring);
      if (!key) return;
      setChoice({ key, animalId });
    },
    [earring]
  );

  const canResolve = isAuthenticated && animalsStatus === 'ready';
  const key = earringKey(earring);

  const linkedAnimalId = useMemo(() => {
    if (!key) return null;
    if (!canResolve) {
      return choice && choice.key === key ? choice.animalId : null;
    }
    return linkedIdFor(animals, earring, choice);
  }, [animals, canResolve, choice, earring, key]);

  const view = useMemo<AnimalLinkView>(() => {
    if (!canResolve) return { kind: 'idle' };
    return animalLinkView({
      animals,
      catalog,
      earring,
      species,
      choice,
    });
  }, [animals, canResolve, catalog, choice, earring, species]);

  return { view, linkedAnimalId, choose };
}
