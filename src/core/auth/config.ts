// Expo inlines EXPO_PUBLIC_* variables only when accessed with the literal dot expression.
const rawApiUrl = process.env.EXPO_PUBLIC_FAMACHA_API_URL;

/** Base URL of the `famacha-api`, with trailing slashes stripped; empty when unconfigured. */
export const FAMACHA_API_URL: string =
  typeof rawApiUrl === 'string' ? rawApiUrl.trim().replace(/\/+$/, '') : '';

/** Whether `EXPO_PUBLIC_FAMACHA_API_URL` is configured for authentication requests. */
export const isApiConfigured: boolean = FAMACHA_API_URL.length > 0;
