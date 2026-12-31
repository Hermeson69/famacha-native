import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { DatePicker, Input, ThemedText } from 'tempest-react-native-sdk/ui';

import { SelectField } from '@/shared/components';

import {
  type FormErrors,
  MEASURE_PERIOD_LABELS,
  todayIso,
  type WeightDraft,
  type WeightField,
} from '../../rules';
import type { MeasurePeriod } from '../../types';
import { FormFieldAnchor } from '../FormShell';
import { ScoreField } from '../ScoreField';
import { createStyles } from './styles.module';

export interface WeightFormFieldsProps {
  draft: WeightDraft;
  errors: FormErrors<WeightField>;
  disabled?: boolean;
  patch: (changes: Partial<WeightDraft>) => void;
}

/** Form fields for registering or editing a weighing ("desenvolvimento ponderal"). */
export function WeightFormFields({
  draft,
  errors,
  disabled,
  patch,
}: WeightFormFieldsProps) {
  const styles = useStyles(createStyles);
  const today = todayIso();

  return (
    <View style={styles.group}>
      {draft.eventType === 'PRED_PESO' ? (
        <ThemedText style={styles.originNote}>Peso estimado pelo PredPeso</ThemedText>
      ) : null}

      <FormFieldAnchor name="eventDate">
        <DatePicker
          label="Data da medição *"
          value={draft.eventDate}
          max={today}
          onChange={(eventDate) => patch({ eventDate })}
          error={errors.eventDate}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="measurePeriod">
        <SelectField
          label="Período de mensuração"
          required
          value={draft.measurePeriod}
          options={MEASURE_PERIOD_LABELS.map(({ value, label }) => ({ value, label }))}
          onChange={(measurePeriod) =>
            patch({ measurePeriod: measurePeriod as MeasurePeriod })
          }
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="weightKg">
        <Input
          label="Peso (kg)"
          required
          keyboardType="decimal-pad"
          placeholder="Ex: 15,5"
          value={draft.weightKg}
          onChangeText={(weightKg) => patch({ weightKg })}
          error={errors.weightKg}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="ecc">
        <ScoreField
          label="Escore de condição corporal (ECC)"
          required
          value={draft.ecc}
          onChange={(ecc) => patch({ ecc })}
          error={errors.ecc}
          helperText="Escala de 1 a 5"
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="conformation">
        <ScoreField
          label="Conformação (C)"
          required
          value={draft.conformation}
          onChange={(conformation) => patch({ conformation })}
          error={errors.conformation}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="precocity">
        <ScoreField
          label="Precocidade (P)"
          required
          value={draft.precocity}
          onChange={(precocity) => patch({ precocity })}
          error={errors.precocity}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="musculature">
        <ScoreField
          label="Musculatura (M)"
          required
          value={draft.musculature}
          onChange={(musculature) => patch({ musculature })}
          error={errors.musculature}
          disabled={disabled}
        />
      </FormFieldAnchor>
    </View>
  );
}
