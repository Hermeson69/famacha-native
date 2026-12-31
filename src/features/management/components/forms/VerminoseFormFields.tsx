import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { DatePicker, Input, Switch, ThemedText } from 'tempest-react-native-sdk/ui';

import { type FormErrors, todayIso, type VerminoseDraft } from '../../rules';
import { FormFieldAnchor } from '../FormShell';
import { ScoreField } from '../ScoreField';
import { createStyles } from './styles.module';

export interface VerminoseFormFieldsProps {
  draft: VerminoseDraft;
  errors: FormErrors<'eventDate' | 'famachaScore' | 'opgExam'>;
  disabled?: boolean;
  patch: (changes: Partial<VerminoseDraft>) => void;
}

/** Form fields for registering or editing a verminose event. */
export function VerminoseFormFields({
  draft,
  errors,
  disabled,
  patch,
}: VerminoseFormFieldsProps) {
  const styles = useStyles(createStyles);
  const today = todayIso();

  return (
    <View style={styles.group}>
      {draft.eventType === 'FAMACHAPP' ? (
        <ThemedText style={styles.originNote}>
          Registrado a partir de uma análise FAMACHApp
        </ThemedText>
      ) : null}

      <FormFieldAnchor name="eventDate">
        <DatePicker
          label="Data do exame *"
          value={draft.eventDate}
          max={today}
          onChange={(eventDate) => patch({ eventDate })}
          error={errors.eventDate}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="famachaScore">
        <ScoreField
          label="Grau FAMACHA"
          value={draft.famachaScore}
          onChange={(famachaScore) => patch({ famachaScore })}
          error={errors.famachaScore}
          allowEmpty
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="opgExam">
        <Input
          label="OPG (ovos por grama)"
          keyboardType="number-pad"
          placeholder="Ex: 150"
          value={draft.opgExam}
          onChangeText={(opgExam) => patch({ opgExam })}
          error={errors.opgExam}
          helperText="Informe o grau FAMACHA, o OPG ou os dois."
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="hairsStanding">
        <Switch
          label="Presença de pelos arrepiados"
          checked={draft.hairsStanding}
          onChange={(hairsStanding) => patch({ hairsStanding })}
          disabled={disabled}
        />
      </FormFieldAnchor>
    </View>
  );
}
