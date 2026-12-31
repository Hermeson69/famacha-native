import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { DatePicker, Input, Textarea } from 'tempest-react-native-sdk/ui';

import { type ClinicalDraft, type FormErrors, todayIso } from '../../rules';
import { FormFieldAnchor } from '../FormShell';
import { createStyles } from './styles.module';

export interface ClinicalFormFieldsProps {
  draft: ClinicalDraft;
  errors: FormErrors<keyof ClinicalDraft>;
  disabled?: boolean;
  patch: (changes: Partial<ClinicalDraft>) => void;
}

/** Form fields for registering or editing a clinical occurrence. */
export function ClinicalFormFields({
  draft,
  errors,
  disabled,
  patch,
}: ClinicalFormFieldsProps) {
  const styles = useStyles(createStyles);
  const today = todayIso();

  return (
    <View style={styles.group}>
      <FormFieldAnchor name="disease">
        <Input
          label="Doença"
          required
          placeholder="Ex: Verminose, Pneumonia, Mastite"
          value={draft.disease}
          onChangeText={(disease) => patch({ disease })}
          error={errors.disease}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="eventDate">
        <DatePicker
          label="Data da ocorrência *"
          value={draft.eventDate}
          max={today}
          onChange={(eventDate) => patch({ eventDate })}
          error={errors.eventDate}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="description">
        <Textarea
          label="Observações"
          placeholder="Descreva sintomas, tratamento realizado e outras observações..."
          rows={4}
          value={draft.description}
          onChangeText={(description) => patch({ description })}
          error={errors.description}
          disabled={disabled}
        />
      </FormFieldAnchor>
    </View>
  );
}
