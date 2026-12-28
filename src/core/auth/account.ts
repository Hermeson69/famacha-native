import { InvalidAuthResponseError } from 'tempest-react-native-sdk/auth';

/** Signed-in FAMACHApp account returned by `GET /api/auth/me`. */
export type Account = {
  id: string;
  email: string;
  name: string | null;
  isAdmin: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validates and normalizes a `GET /api/auth/me` payload into an {@link Account}.
 *
 * @throws {InvalidAuthResponseError} When `id`, `email`, or `is_admin` is missing or malformed.
 */
export function parseAccount(data: unknown): Account {
  if (!isRecord(data)) {
    throw new InvalidAuthResponseError('Account payload must be an object.');
  }

  const { id, email, name, is_admin: isAdmin } = data;
  if (typeof id !== 'string' || id.trim().length === 0) {
    throw new InvalidAuthResponseError('Account payload is missing a valid id.');
  }
  if (typeof email !== 'string' || email.trim().length === 0) {
    throw new InvalidAuthResponseError('Account payload is missing a valid email.');
  }
  if (typeof isAdmin !== 'boolean') {
    throw new InvalidAuthResponseError('Account payload is missing a valid is_admin flag.');
  }

  return {
    id,
    email,
    name: typeof name === 'string' && name.trim().length > 0 ? name.trim() : null,
    isAdmin,
  };
}

/**
 * Returns the trimmed account display name, falling back to email or an empty
 * string when signed out.
 */
export function accountDisplayName(account: Account | null): string {
  if (!account) return '';
  const trimmedName = account.name?.trim();
  if (trimmedName) return trimmedName;
  return account.email;
}
