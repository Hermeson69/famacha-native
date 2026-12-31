import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { Input, Switch } from 'tempest-react-native-sdk/ui';

import { SelectField } from '@/shared/components';

import { type FormErrors, type PropertyDraft, UF_OPTIONS } from '../../rules';
import { CityField } from '../CityField';
import { FormFieldAnchor } from '../FormShell';
import { createStyles } from './styles.module';

export interface PropertyFormFieldsProps {
  draft: PropertyDraft;
  errors: FormErrors<keyof PropertyDraft>;
  disabled?: boolean;
  patch: (changes: Partial<PropertyDraft>) => void;
}

/** Form fields for creating or editing a rural property. */
export function PropertyFormFields({
  draft,
  errors,
  disabled,
  patch,
}: PropertyFormFieldsProps) {
  const styles = useStyles(createStyles);

  return (
    <View style={styles.group}>
      <FormFieldAnchor name="name">
        <Input
          label="Nome da propriedade"
          required
          placeholder="Ex: Fazenda São João"
          value={draft.name}
          onChangeText={(name) => patch({ name })}
          error={errors.name}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="state">
        <SelectField
          label="UF"
          value={draft.state}
          options={[{ value: '', label: 'Não informada' }, ...UF_OPTIONS]}
          onChange={(state) => patch({ state })}
          error={errors.state}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="city">
        <CityField
          value={draft.city}
          stateUf={draft.state}
          onChangeText={(city) => patch({ city })}
          error={errors.city}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="isDefault">
        <Switch
          label="Propriedade padrão"
          checked={draft.isDefault}
          onChange={(isDefault) => patch({ isDefault })}
          disabled={disabled}
        />
      </FormFieldAnchor>
    </View>
  );
}
