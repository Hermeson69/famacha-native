import { Combobox } from 'tempest-react-native-sdk/ui';

import {
  changeGroup,
  changeProperty,
  groupsFor,
  recordOptions,
  withMissingOption,
} from '../../rules';
import { FormFieldAnchor, FormSection } from '../FormShell';
import type { AnimalSectionProps } from './IdentityFields';

/** Property, herd, and batch placement fields with mutual consistency rules. */
export function PlacementFields({
  draft,
  errors,
  data,
  disabled,
  patch,
}: AnimalSectionProps) {
  const herds = groupsFor(data.herds, draft.propertyId);
  const batches = groupsFor(data.batches, draft.propertyId);

  return (
    <FormSection title="Localização">
      <FormFieldAnchor name="propertyId">
        <Combobox
          label="Propriedade"
          value={draft.propertyId}
          options={withMissingOption(
            recordOptions(data.properties, (p) => p.name, 'Nenhuma'),
            draft.propertyId
          )}
          onChange={(propertyId) => patch(changeProperty(draft, propertyId, data))}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="herdId">
        <Combobox
          label="Rebanho"
          value={draft.herdId}
          options={withMissingOption(
            recordOptions(herds, (h) => h.name, 'Nenhum'),
            draft.herdId
          )}
          onChange={(herdId) => patch(changeGroup(draft, 'herdId', herdId, data))}
          error={errors.herdId}
          disabled={disabled}
        />
      </FormFieldAnchor>

      <FormFieldAnchor name="batchId">
        <Combobox
          label="Lote"
          value={draft.batchId}
          options={withMissingOption(
            recordOptions(batches, (b) => b.name, 'Nenhum'),
            draft.batchId
          )}
          onChange={(batchId) => patch(changeGroup(draft, 'batchId', batchId, data))}
          error={errors.batchId}
          disabled={disabled}
        />
      </FormFieldAnchor>
    </FormSection>
  );
}
