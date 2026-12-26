import { InvalidAuthResponseError } from 'tempest-react-native-sdk/auth';
import { isApiError } from 'tempest-react-native-sdk/http';

const LOGIN_ERROR_MESSAGES = {
  invalidCredentials: 'E-mail ou senha incorretos. Confira os dados e tente novamente.',
  forbidden: 'Esta conta não pode entrar no momento. Fale com o administrador.',
  invalidEmail: 'E-mail inválido. Verifique o endereço informado.',
  rateLimited: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
  networkOrTimeout: 'Não foi possível conectar ao servidor. Verifique sua conexão.',
  serverUnavailable: 'Servidor indisponível no momento. Tente novamente em instantes.',
  unsupportedVerification:
    'Esta conta exige uma verificação que o app ainda não oferece. Fale com o administrador.',
  fallback: 'Não foi possível entrar. Tente novamente.',
} as const;

function isNetworkOrTimeoutError(error: unknown): boolean {
  if (error instanceof TypeError) return true;
  if (error instanceof Error && error.name === 'TimeoutError') return true;
  return (
    typeof error === 'object' &&
    error !== null &&
    'isNetworkError' in error &&
    error.isNetworkError === true
  );
}

/**
 * Maps any error thrown during login into a user-facing PT-BR message.
 */
export function describeLoginError(error: unknown): string {
  if (error instanceof InvalidAuthResponseError) {
    return LOGIN_ERROR_MESSAGES.unsupportedVerification;
  }
  if (isNetworkOrTimeoutError(error)) {
    return LOGIN_ERROR_MESSAGES.networkOrTimeout;
  }
  if (isApiError(error)) {
    if (error.status === 0) return LOGIN_ERROR_MESSAGES.networkOrTimeout;
    if (error.status === 400 || error.status === 401) {
      return LOGIN_ERROR_MESSAGES.invalidCredentials;
    }
    if (error.status === 403) return LOGIN_ERROR_MESSAGES.forbidden;
    if (error.status === 422) return LOGIN_ERROR_MESSAGES.invalidEmail;
    if (error.status === 429) return LOGIN_ERROR_MESSAGES.rateLimited;
    if (error.status >= 500) return LOGIN_ERROR_MESSAGES.serverUnavailable;
  }
  return LOGIN_ERROR_MESSAGES.fallback;
}
