import { Combobox, DatePicker, Input } from 'tempest-react-native-sdk/ui';

import { SelectField } from '@/shared/components';

import {
  animalLabel,
  CHILDBIRTH_LABELS,
  enumOptions,
  GENETIC_LABELS,
  OBJECTIVE_LABELS,
  ORIGIN_LABELS,
  recordOptions,
  STATUS_LABELS,
  todayIso,
  withMissingOption,
} from '../../rules';
import { FormFieldAnchor, FormSection } from '../FormShell';
import type { AnimalSectionProps } from './IdentityFields';

/** Zootechnical data: objective, status, origin, birth/weaning, weights, genetics, and parents. */
export function LifeFields({
  draft,
  errors,
  data,
  selfId,
  disabled,
  patch,
}: AnimalSectionProps) {
  const others = data.animals.filter((a) => a.id !== selfId && a.specieId === draft.specieId);
  const fathers = others.filter((a) => a.gender !== 'FEMALE');
  const mothers = others.filter((a) => a.gender !== 'MALE');

  return (
    <FormSection title="Dados zootécnicos">
      <FormFieldAnchor name="objective">
        <SelectField
          label="Finalidade"
          value={draft.objective}
          options={enumOptions(OBJECTIVE_LABELS, 'Não informado')}
          onChange={(objective) => patch({ objective })}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="status">
        <SelectField
          label="Situação"
          value={draft.status}
          options={enumOptions(STATUS_LABELS, 'Não informado')}
          onChange={(status) => patch({ status })}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="statusDescription">
        <Input
          label="Descrição da situação"
          value={draft.statusDescription}
          onChangeText={(statusDescription) => patch({ statusDescription })}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="origin">
        <SelectField
          label="Origem"
          value={draft.origin}
          options={enumOptions(ORIGIN_LABELS, 'Não informado')}
          onChange={(origin) => patch({ origin })}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="birthDate">
        <DatePicker
          label="Data de nascimento"
          value={draft.birthDate}
          max={todayIso()}
          onChange={(birthDate) => patch({ birthDate })}
          error={errors.birthDate}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="birthWeaning">
        <DatePicker
          label="Data de desmame"
          value={draft.birthWeaning}
          onChange={(birthWeaning) => patch({ birthWeaning })}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="birthWeight">
        <Input
          label="Peso ao nascer (kg)"
          keyboardType="decimal-pad"
          value={draft.birthWeight}
          onChangeText={(birthWeight) => patch({ birthWeight })}
          error={errors.birthWeight}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="weight">
        <Input
          label="Peso atual (kg)"
          keyboardType="decimal-pad"
          value={draft.weight}
          onChangeText={(weight) => patch({ weight })}
          error={errors.weight}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="childbirthType">
        <SelectField
          label="Tipo de parto"
          value={draft.childbirthType}
          options={enumOptions(CHILDBIRTH_LABELS, 'Não informado')}
          onChange={(childbirthType) => patch({ childbirthType })}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="geneticComposition">
        <SelectField
          label="Composição genética"
          value={draft.geneticComposition}
          options={enumOptions(GENETIC_LABELS, 'Não informado')}
          onChange={(geneticComposition) => patch({ geneticComposition })}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="fatherId">
        <Combobox
          label="Pai"
          value={draft.fatherId}
          options={withMissingOption(
            recordOptions(fathers, animalLabel, 'Não informado'),
            draft.fatherId
          )}
          onChange={(fatherId) => patch({ fatherId })}
          error={errors.fatherId}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="motherId">
        <Combobox
          label="Mãe"
          value={draft.motherId}
          options={withMissingOption(
            recordOptions(mothers, animalLabel, 'Não informada'),
            draft.motherId
          )}
          onChange={(motherId) => patch({ motherId })}
          error={errors.motherId}
          disabled={disabled}
        />
      </FormFieldAnchor>
    </FormSection>
  );
}
