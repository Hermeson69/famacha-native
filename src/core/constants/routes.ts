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

/** Builds the typed route for creating or editing a management record. */
export function recordForm(kind: string, id?: string): Href {
  const path = `/management/${encodeURIComponent(kind)}`;
  return (id ? `${path}?id=${encodeURIComponent(id)}` : path) as Href;
}
