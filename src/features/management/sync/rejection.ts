import { type ApiError, isApiError } from 'tempest-react-native-sdk/http';

export const PHOTO_REJECTION_MESSAGE = 'A foto não foi aceita pelo servidor.';

/**
 * Returns true when the server permanently rejected a photo upload (`413` or `415`).
 */
export function isPhotoRejection(error: unknown): error is ApiError {
  return isApiError(error) && (error.status === 413 || error.status === 415);
}

/**
 * Returns true when the server permanently rejected a write (`422` or `404`),
 * meaning retrying the same payload will never succeed.
 */
export function isPermanentRejection(error: unknown): error is ApiError {
  return isApiError(error) && (error.status === 422 || error.status === 404);
}

/**
 * Returns true when a `DELETE` received `404` — the row is already absent on
 * the server, so the delete succeeded.
 */
export function isAlreadyGone(error: unknown): boolean {
  return isApiError(error) && error.status === 404;
}

/**
 * Formats a permanent rejection for `syncError`, prefixing the field name
 * when present (`"<field>: <message>"`).
 */
export function rejectionMessage(error: ApiError): string {
  if (error.fields) {
    const entries = Object.entries(error.fields).filter(
      ([, message]) => typeof message === 'string' && message.length > 0
    );
    if (entries.length > 0) {
      return entries.map(([field, message]) => `${field}: ${message}`).join('; ');
    }
  }
  return error.detail;
}
