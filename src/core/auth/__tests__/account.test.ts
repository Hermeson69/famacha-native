import { describe, expect, it } from '@jest/globals';
import { InvalidAuthResponseError } from 'tempest-react-native-sdk/auth';

import { accountDisplayName, parseAccount, type Account } from '../account';

describe('parseAccount', () => {
  it('parses a valid profile payload into Account', () => {
    const account = parseAccount({
      id: 'user-1',
      email: 'ana@fazenda.com',
      name: 'Ana Maria',
      is_admin: true,
      is_active: true,
    });

    expect(account).toEqual({
      id: 'user-1',
      email: 'ana@fazenda.com',
      name: 'Ana Maria',
      isAdmin: true,
    });
  });

  it('normalizes missing or null name to null', () => {
    const omitted = parseAccount({
      id: 'user-2',
      email: 'joao@fazenda.com',
      is_admin: false,
    });
    const nulled = parseAccount({
      id: 'user-3',
      email: 'maria@fazenda.com',
      name: null,
      is_admin: false,
    });

    expect(omitted).toEqual({
      id: 'user-2',
      email: 'joao@fazenda.com',
      name: null,
      isAdmin: false,
    });
    expect(nulled).toEqual({
      id: 'user-3',
      email: 'maria@fazenda.com',
      name: null,
      isAdmin: false,
    });
  });

  it.each([
    ['null', null],
    ['primitive', 'ana'],
    ['array', []],
    ['missing id', { email: 'a@b.com', is_admin: false }],
    ['empty id', { id: '   ', email: 'a@b.com', is_admin: false }],
    ['missing email', { id: '1', is_admin: false }],
    ['empty email', { id: '1', email: '', is_admin: false }],
    ['missing is_admin', { id: '1', email: 'a@b.com' }],
    ['non-boolean is_admin', { id: '1', email: 'a@b.com', is_admin: 'false' }],
  ])('throws InvalidAuthResponseError for malformed payload (%s)', (_label, payload) => {
    expect(() => parseAccount(payload)).toThrow(InvalidAuthResponseError);
  });
});

describe('accountDisplayName', () => {
  it('returns trimmed name when present', () => {
    const account: Account = {
      id: '1',
      email: 'ana@fazenda.com',
      name: '  Ana Maria  ',
      isAdmin: false,
    };

    expect(accountDisplayName(account)).toBe('Ana Maria');
  });

  it('falls back to email when name is null or blank', () => {
    expect(
      accountDisplayName({
        id: '1',
        email: 'ana@fazenda.com',
        name: null,
        isAdmin: false,
      })
    ).toBe('ana@fazenda.com');

    expect(
      accountDisplayName({
        id: '1',
        email: 'ana@fazenda.com',
        name: '   ',
        isAdmin: false,
      })
    ).toBe('ana@fazenda.com');
  });

  it('returns empty string when account is null', () => {
    expect(accountDisplayName(null)).toBe('');
  });
});
