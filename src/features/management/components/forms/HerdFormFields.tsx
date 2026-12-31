import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { Combobox, Input } from 'tempest-react-native-sdk/ui';

import { SelectField } from '@/shared/components';

import {
  enumOptions,
  FOOD_MANAGEMENT_LABELS,
  type FormErrors,
  type HerdDraft,
  PRODUCTION_OBJECTIVE_LABELS,
  recordOptions,
  withMissingOption,
} from '../../rules';
import type { PropertyRecord, SpecieRecord } from '../../types';
import { FormFieldAnchor } from '../FormShell';
import { createStyles } from './styles.module';

export interface HerdFormFieldsProps {
  draft: HerdDraft;
  errors: FormErrors<keyof HerdDraft>;
  properties: readonly PropertyRecord[];
  species: readonly SpecieRecord[];
  disabled?: boolean;
  patch: (changes: Partial<HerdDraft>) => void;
}

/** Form fields for creating or editing a herd. */
export function HerdFormFields({
  draft,
  errors,
  properties,
  species,
  disabled,
  patch,
}: HerdFormFieldsProps) {
  const styles = useStyles(createStyles);

  return (
    <View style={styles.group}>
      <FormFieldAnchor name="name">
        <Input
          label="Nome do rebanho"
          required
          placeholder="Ex: Rebanho Norte"
          value={draft.name}
          onChangeText={(name) => patch({ name })}
          error={errors.name}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="propertyId">
        <Combobox
          label="Propriedade"
          value={draft.propertyId}
          options={withMissingOption(
            recordOptions(properties, (p) => p.name, 'Nenhuma'),
            draft.propertyId
          )}
          onChange={(propertyId) => patch({ propertyId })}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="specieId">
        <SelectField
          label="Espécie"
          value={draft.specieId}
          options={withMissingOption(
            recordOptions(species, (s) => s.name, 'Não informada'),
            draft.specieId
          )}
          onChange={(specieId) => patch({ specieId })}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="foodManagementType">
        <SelectField
          label="Tipo de manejo alimentar"
          value={draft.foodManagementType}
          options={enumOptions(FOOD_MANAGEMENT_LABELS, 'Não informado')}
          onChange={(foodManagementType) => patch({ foodManagementType })}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="productionObjective">
        <SelectField
          label="Finalidade da produção"
          value={draft.productionObjective}
          options={enumOptions(PRODUCTION_OBJECTIVE_LABELS, 'Não informada')}
          onChange={(productionObjective) => patch({ productionObjective })}
          disabled={disabled}
        />
      </FormFieldAnchor>
    </View>
  );
}
