import type { Href } from 'expo-router';

/**
 * Route paths, the native counterpart of the PWA's `routes.ts`. Use these
 * instead of raw strings in `router.push` / `<Link href>`.
 */
export const routes = {
  home: '/',
  history: '/history',
  management: '/management',
  profile: '/profile',
  onboarding: '/onboarding',
  login: '/login',
  camera: '/camera',
  result: '/result',
  visionLab: '/vision-lab',
} as const satisfies Record<string, Href>;

/** Builds the typed route for a saved analysis detail page. */
export function resultDetail(id: string): Href {
  return `/result/${encodeURIComponent(id)}` as const;
}

/** Identifier of the five animal-event form screens. */
export type EventKind = 'verminose' | 'weight' | 'clinical' | 'vaccine' | 'movement';

/** Builds the typed route for creating or editing a management record. */
export function recordForm(
  kind: string,
  id?: string,
  prefill?: { earring?: string; species?: string }
): Href {
  const path = `/management/${encodeURIComponent(kind)}`;
  const search = new URLSearchParams();
  if (id) search.set('id', id);
  if (prefill?.earring) search.set('earring', prefill.earring);
  if (prefill?.species) search.set('species', prefill.species);
  const query = search.toString();
  return (query ? `${path}?${query}` : path) as Href;
}

/** Builds the typed route for an animal's detail sheet. */
export function animalSheet(id: string): Href {
  return `/management/animal/${encodeURIComponent(id)}` as Href;
}

/** Builds the typed route for creating or editing an animal event. */
export function eventForm(
  animalId: string,
  event: EventKind,
  params?: { record?: string; analysis?: string }
): Href {
  const path = `/management/animal/${encodeURIComponent(animalId)}/${encodeURIComponent(event)}`;
  const search = new URLSearchParams();
  if (params?.record) search.set('record', params.record);
  if (params?.analysis) search.set('analysis', params.analysis);
  const query = search.toString();
  return (query ? `${path}?${query}` : path) as Href;
}
