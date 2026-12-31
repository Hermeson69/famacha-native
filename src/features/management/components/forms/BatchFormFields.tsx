import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { Combobox, Input, Textarea } from 'tempest-react-native-sdk/ui';

import {
  type BatchDraft,
  type FormErrors,
  recordOptions,
  withMissingOption,
} from '../../rules';
import type { PropertyRecord } from '../../types';
import { FormFieldAnchor } from '../FormShell';
import { createStyles } from './styles.module';

export interface BatchFormFieldsProps {
  draft: BatchDraft;
  errors: FormErrors<keyof BatchDraft>;
  properties: readonly PropertyRecord[];
  disabled?: boolean;
  patch: (changes: Partial<BatchDraft>) => void;
}

/** Form fields for creating or editing a batch ("lote/piquete"). */
export function BatchFormFields({
  draft,
  errors,
  properties,
  disabled,
  patch,
}: BatchFormFieldsProps) {
  const styles = useStyles(createStyles);

  return (
    <View style={styles.group}>
      <FormFieldAnchor name="name">
        <Input
          label="Nome do lote/piquete"
          required
          placeholder="Ex: Piquete Maternidade"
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

      <FormFieldAnchor name="description">
        <Textarea
          label="Descrição (opcional)"
          placeholder="Descreva a finalidade ou características deste lote/piquete"
          rows={3}
          value={draft.description}
          onChangeText={(description) => patch({ description })}
          disabled={disabled}
        />
      </FormFieldAnchor>
    </View>
  );
}
