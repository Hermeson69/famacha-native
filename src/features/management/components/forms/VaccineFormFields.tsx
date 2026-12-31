import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import {
  DatePicker,
  Label,
  SegmentedControl,
  Textarea,
} from 'tempest-react-native-sdk/ui';

import { SelectField } from '@/shared/components';

import {
  type FormErrors,
  medicineOptions,
  recordOptions,
  todayIso,
  VACCINE_TARGET_LABELS,
  type VaccineDraft,
  withMissingOption,
} from '../../rules';
import type {
  HerdRecord,
  MedicineRecord,
  PropertyRecord,
  VaccineEventType,
} from '../../types';
import { FormFieldAnchor } from '../FormShell';
import { createStyles } from './styles.module';

export interface VaccineFormFieldsProps {
  draft: VaccineDraft;
  errors: FormErrors<'eventDate' | 'medicineId' | 'herdId' | 'propertyId' | 'description'>;
  medicines: readonly MedicineRecord[];
  herds: readonly HerdRecord[];
  properties: readonly PropertyRecord[];
  disabled?: boolean;
  patch: (changes: Partial<VaccineDraft>) => void;
}

/** Form fields for registering or editing a vaccination. */
export function VaccineFormFields({
  draft,
  errors,
  medicines,
  herds,
  properties,
  disabled,
  patch,
}: VaccineFormFieldsProps) {
  const styles = useStyles(createStyles);
  const today = todayIso();

  return (
    <View style={styles.group}>
      <View style={styles.fieldBlock}>
        <Label required disabled={disabled}>
          Tipo de aplicação
        </Label>
        <SegmentedControl
          options={VACCINE_TARGET_LABELS.map(({ value, label }) => ({ value, label }))}
          value={draft.eventType}
          onChange={(eventType) => patch({ eventType: eventType as VaccineEventType })}
          disabled={disabled}
          aria-label="Tipo de aplicação"
        />
      </View>

      {draft.eventType === 'ENTIRE_HERD' ? (
        <FormFieldAnchor name="herdId">
          <SelectField
            label="Rebanho"
            required
            value={draft.herdId}
            options={withMissingOption(
              recordOptions(herds, (herd) => herd.name, 'Selecione o rebanho'),
              draft.herdId
            )}
            onChange={(herdId) => patch({ herdId })}
            error={errors.herdId}
            disabled={disabled}
          />
        </FormFieldAnchor>
      ) : null}

      {draft.eventType === 'ENTIRE_FARM' ? (
        <FormFieldAnchor name="propertyId">
          <SelectField
            label="Propriedade"
            required
            value={draft.propertyId}
            options={withMissingOption(
              recordOptions(
                properties,
                (property) => property.name,
                'Selecione a propriedade'
              ),
              draft.propertyId
            )}
            onChange={(propertyId) => patch({ propertyId })}
            error={errors.propertyId}
            disabled={disabled}
          />
        </FormFieldAnchor>
      ) : null}

      <FormFieldAnchor name="eventDate">
        <DatePicker
          label="Data da vacinação *"
          value={draft.eventDate}
          max={today}
          onChange={(eventDate) => patch({ eventDate })}
          error={errors.eventDate}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="medicineId">
        <SelectField
          label="Medicamento utilizado"
          required
          value={draft.medicineId}
          options={withMissingOption(medicineOptions(medicines), draft.medicineId)}
          onChange={(medicineId) => patch({ medicineId })}
          error={errors.medicineId}
          helperText={
            medicines.length === 0
              ? 'Cadastre o medicamento na aba Medicamentos da Gestão.'
              : undefined
          }
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="description">
        <Textarea
          label="Observações"
          placeholder="Ex: Animal apresentou reação leve..."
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
