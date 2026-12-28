import { describe, expect, it } from '@jest/globals';
import { InvalidAuthResponseError } from 'tempest-react-native-sdk/auth';
import { TempestApiError } from 'tempest-react-native-sdk/http';

import { describeLoginError } from '../errors';

describe('describeLoginError', () => {
  it.each([
    [
      'HTTP 400',
      new TempestApiError({ status: 400, detail: 'Bad request' }),
      'E-mail ou senha incorretos. Confira os dados e tente novamente.',
    ],
    [
      'HTTP 401',
      new TempestApiError({ status: 401, detail: 'Unauthorized' }),
      'E-mail ou senha incorretos. Confira os dados e tente novamente.',
    ],
    [
      'HTTP 403',
      new TempestApiError({ status: 403, detail: 'Forbidden' }),
      'Esta conta não pode entrar no momento. Fale com o administrador.',
    ],
    [
      'HTTP 422',
      new TempestApiError({ status: 422, detail: 'Unprocessable entity' }),
      'E-mail inválido. Verifique o endereço informado.',
    ],
    [
      'HTTP 429',
      new TempestApiError({ status: 429, detail: 'Too many requests' }),
      'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
    ],
    [
      'HTTP status 0 (timeout)',
      new TempestApiError({ status: 0, detail: 'Timeout' }),
      'Não foi possível conectar ao servidor. Verifique sua conexão.',
    ],
    [
      'TypeError (network error)',
      new TypeError('Network request failed'),
      'Não foi possível conectar ao servidor. Verifique sua conexão.',
    ],
    [
      'HTTP 500',
      new TempestApiError({ status: 500, detail: 'Internal server error' }),
      'Servidor indisponível no momento. Tente novamente em instantes.',
    ],
    [
      'HTTP 503',
      new TempestApiError({ status: 503, detail: 'Service unavailable' }),
      'Servidor indisponível no momento. Tente novamente em instantes.',
    ],
    [
      'InvalidAuthResponseError (missing tokens / MFA)',
      new InvalidAuthResponseError('Missing access_token'),
      'Esta conta exige uma verificação que o app ainda não oferece. Fale com o administrador.',
    ],
    [
      'other API error (e.g. 418)',
      new TempestApiError({ status: 418, detail: 'Teapot' }),
      'Não foi possível entrar. Tente novamente.',
    ],
    [
      'generic Error',
      new Error('Unexpected failure'),
      'Não foi possível entrar. Tente novamente.',
    ],
    [
      'unknown non-Error value',
      'something went wrong',
      'Não foi possível entrar. Tente novamente.',
    ],
  ])('maps %s to expected PT-BR message', (_label, error, expected) => {
    expect(describeLoginError(error)).toBe(expected);
  });
});
