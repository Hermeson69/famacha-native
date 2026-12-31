import { Combobox, Input } from 'tempest-react-native-sdk/ui';

import { SelectField } from '@/shared/components';

import type { ManagementDataSnapshot } from '../../kinds';
import {
  type AnimalFormDraft,
  CATEGORY_LABELS,
  changeIdentity,
  EARRING_MAX_LENGTH,
  enumOptions,
  type FormErrors,
  GENDER_LABELS,
  racesFor,
  recordOptions,
  withMissingOption,
} from '../../rules';
import { FormFieldAnchor, FormSection } from '../FormShell';

export interface AnimalSectionProps {
  draft: AnimalFormDraft;
  errors: FormErrors<keyof AnimalFormDraft>;
  data: ManagementDataSnapshot;
  selfId?: string;
  disabled?: boolean;
  patch: (changes: Partial<AnimalFormDraft>) => void;
}

/** Tag, name, species (required), race, sex, and sex-filtered category. */
export function IdentityFields({
  draft,
  errors,
  data,
  disabled,
  patch,
}: AnimalSectionProps) {
  const categories = CATEGORY_LABELS.filter((item) => !draft.gender || item.gender === draft.gender);
  const races = racesFor(data.races, draft.specieId);

  return (
    <FormSection title="Identificação">
      <FormFieldAnchor name="earringIdentification">
        <Input
          label="Brinco"
          helperText={`Até ${EARRING_MAX_LENGTH} caracteres`}
          value={draft.earringIdentification}
          onChangeText={(earringIdentification) => patch({ earringIdentification })}
          error={errors.earringIdentification}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="name">
        <Input
          label="Nome"
          value={draft.name}
          onChangeText={(name) => patch({ name })}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="specieId">
        <SelectField
          label="Espécie"
          required
          value={draft.specieId}
          options={withMissingOption(
            recordOptions(data.species, (s) => s.name, 'Selecione a espécie'),
            draft.specieId
          )}
          onChange={(specieId) => patch(changeIdentity(draft, { specieId }, data.races))}
          error={errors.specieId}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="raceId">
        <Combobox
          label="Raça"
          value={draft.raceId}
          options={withMissingOption(
            recordOptions(
              races,
              (r) => r.name,
              races.length ? 'Não informada' : 'Nenhuma raça cadastrada'
            ),
            draft.raceId
          )}
          disabled={disabled || (races.length === 0 && !draft.raceId)}
          onChange={(raceId) => patch({ raceId })}
          error={errors.raceId}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="gender">
        <SelectField
          label="Sexo"
          value={draft.gender}
          options={enumOptions(GENDER_LABELS, 'Não informado')}
          onChange={(gender) => patch(changeIdentity(draft, { gender }, data.races))}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="category">
        <SelectField
          label="Categoria"
          value={draft.category}
          options={enumOptions(categories, 'Não informada')}
          onChange={(category) => patch({ category })}
          disabled={disabled}
        />
      </FormFieldAnchor>
    </FormSection>
  );
}
