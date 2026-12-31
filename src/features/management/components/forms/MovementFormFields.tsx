import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { DatePicker, Input, Switch, Textarea } from 'tempest-react-native-sdk/ui';

import { SelectField } from '@/shared/components';

import {
  enumOptions,
  formatIsoDate,
  formatKg,
  type FormErrors,
  MOVEMENT_REASON_LABELS,
  type MovementDraft,
  movementStatusLabel,
  todayIso,
} from '../../rules';
import type { MovementReason, WeightDevelopmentEventRecord } from '../../types';
import { FormFieldAnchor } from '../FormShell';
import { createStyles } from './styles.module';

export interface MovementFormFieldsProps {
  draft: MovementDraft;
  errors: FormErrors<keyof MovementDraft>;
  lastWeighing: WeightDevelopmentEventRecord | null;
  disabled?: boolean;
  patch: (changes: Partial<MovementDraft>) => void;
}

/** Form fields for registering or editing an animal movement exit. */
export function MovementFormFields({
  draft,
  errors,
  lastWeighing,
  disabled,
  patch,
}: MovementFormFieldsProps) {
  const styles = useStyles(createStyles);
  const today = todayIso();

  return (
    <View style={styles.group}>
      <FormFieldAnchor name="eventDate">
        <DatePicker
          label="Data da movimentação *"
          value={draft.eventDate}
          max={today}
          onChange={(eventDate) => patch({ eventDate })}
          error={errors.eventDate}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="weight">
        <Input
          label="Peso (kg)"
          required
          keyboardType="decimal-pad"
          placeholder="Ex: 45,5"
          value={draft.weight}
          onChangeText={(weight) => patch({ weight })}
          error={errors.weight}
          helperText={
            lastWeighing
              ? `Última pesagem: ${formatKg(lastWeighing.weightKg)} em ${formatIsoDate(lastWeighing.eventDate)}`
              : 'Pesagem no momento da saída'
          }
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="reason">
        <SelectField
          label="Motivo da saída"
          required
          value={draft.reason}
          options={enumOptions(MOVEMENT_REASON_LABELS, 'Selecione o motivo')}
          onChange={(reason) => patch({ reason: reason as MovementReason | '' })}
          error={errors.reason}
          disabled={disabled}
        />
      </FormFieldAnchor>

      {draft.reason ? (
        <FormFieldAnchor name="updateStatus">
          <Switch
            label={`Atualizar a situação do animal para ${movementStatusLabel(draft.reason)}`}
            checked={draft.updateStatus}
            onChange={(updateStatus) => patch({ updateStatus })}
            disabled={disabled}
          />
        </FormFieldAnchor>
      ) : null}

      <FormFieldAnchor name="description">
        <Textarea
          label="Observações"
          placeholder="Digite observações relevantes..."
          rows={3}
          value={draft.description}
          onChangeText={(description) => patch({ description })}
          error={errors.description}
          disabled={disabled}
        />
      </FormFieldAnchor>
    </View>
  );
}
