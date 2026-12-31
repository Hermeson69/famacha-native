import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { Input } from 'tempest-react-native-sdk/ui';

import { SelectField } from '@/shared/components';

import {
  enumOptions,
  type FormErrors,
  MEDICINE_TYPE_LABELS,
  type MedicineDraft,
} from '../../rules';
import type { MedicineType } from '../../types';
import { FormFieldAnchor } from '../FormShell';
import { createStyles } from './styles.module';

export interface MedicineFormFieldsProps {
  draft: MedicineDraft;
  errors: FormErrors<keyof MedicineDraft>;
  disabled?: boolean;
  patch: (changes: Partial<MedicineDraft>) => void;
}

/** Form fields for creating or editing a medicine. */
export function MedicineFormFields({
  draft,
  errors,
  disabled,
  patch,
}: MedicineFormFieldsProps) {
  const styles = useStyles(createStyles);

  return (
    <View style={styles.group}>
      <FormFieldAnchor name="commercialName">
        <Input
          label="Nome comercial"
          required
          placeholder="Ex: Ivomec"
          value={draft.commercialName}
          onChangeText={(commercialName) => patch({ commercialName })}
          error={errors.commercialName}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="activePrinciple">
        <Input
          label="Princípio ativo"
          placeholder="Ex: Ivermectina"
          value={draft.activePrinciple}
          onChangeText={(activePrinciple) => patch({ activePrinciple })}
          error={errors.activePrinciple}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="medicineType">
        <SelectField
          label="Tipo"
          required
          value={draft.medicineType}
          options={enumOptions(MEDICINE_TYPE_LABELS, 'Selecione o tipo')}
          onChange={(medicineType) => patch({ medicineType: medicineType as MedicineType | '' })}
          error={errors.medicineType}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="graceOfDaysPeriod">
        <Input
          label="Período de carência (dias)"
          placeholder="Ex: 28"
          keyboardType="number-pad"
          value={draft.graceOfDaysPeriod}
          onChangeText={(graceOfDaysPeriod) => patch({ graceOfDaysPeriod })}
          error={errors.graceOfDaysPeriod}
          disabled={disabled}
        />
      </FormFieldAnchor>
    </View>
  );
}
