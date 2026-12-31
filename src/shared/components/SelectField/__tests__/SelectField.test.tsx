import { describe, expect, it } from '@jest/globals';
import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { renderWithTempestProviders } from 'tempest-react-native-sdk/testing';

import { SelectField } from '../index';

describe('SelectField', () => {
  it('centers single-line text vertically with alignContent and preserves custom style', async () => {
    await renderWithTempestProviders(
      <SelectField
        label="UF"
        value="PE"
        options={[{ value: 'PE', label: 'PE — Pernambuco' }]}
        style={{ minWidth: 120 }}
      />
    );

    const control = screen.getByRole('combobox', { name: 'UF' });
    const flattened = StyleSheet.flatten(control.props.style);
    expect(flattened).toMatchObject({
      alignContent: 'center',
      minWidth: 120,
    });
  });
});
