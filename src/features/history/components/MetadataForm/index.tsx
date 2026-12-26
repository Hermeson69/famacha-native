import { useCallback, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { Button, Input, ThemedText } from 'tempest-react-native-sdk/ui';

import { DETAIL_TEXTS } from '../../data';
import type { AnalysisPatch, AnalysisRecord, Species } from '../../types';
import { SpeciesCards } from '../SpeciesCards';
import { createStyles } from './styles.module';

const MAX_ANIMAL_ID_LENGTH = 50;

type MetadataFormProps = {
  record: AnalysisRecord;
  onSave: (patch: AnalysisPatch) => Promise<void>;
};

/**
 * Editable animal identification and species form for a stored analysis record.
 */
export function MetadataForm({ record, onSave }: MetadataFormProps) {
  const styles = useStyles(createStyles);

  const [animalId, setAnimalId] = useState(record.animalId);
  const [species, setSpecies] = useState<Species>(record.species);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const trimmedAnimalId = animalId.trim();
  const tooLong = animalId.length > MAX_ANIMAL_ID_LENGTH;
  const hasChanges =
    trimmedAnimalId !== record.animalId || species !== record.species;
  const canSave = hasChanges && !tooLong && !saving;

  const selectedSpecies = useMemo(() => new Set<Species>([species]), [species]);

  const handleSave = useCallback(async () => {
    if (!canSave || savingRef.current) return;
    const submittedAnimalId = animalId;
    const submittedTrimmed = submittedAnimalId.trim();
    const submittedSpecies = species;
    savingRef.current = true;
    setSaving(true);
    try {
      await onSave({ animalId: submittedTrimmed, species: submittedSpecies });
      setAnimalId((current) =>
        current === submittedAnimalId ? submittedTrimmed : current
      );
    } catch {
      // Parent handles feedback; keep user edits intact so they can retry.
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [animalId, canSave, onSave, species]);

  return (
    <View style={styles.container}>
      <Input
        label={DETAIL_TEXTS.animalIdLabel}
        value={animalId}
        onChangeText={setAnimalId}
        error={tooLong ? DETAIL_TEXTS.animalIdMaxError : undefined}
        returnKeyType="done"
      />

      <View style={styles.speciesBlock}>
        <ThemedText style={styles.speciesSectionLabel}>
          {DETAIL_TEXTS.speciesLabel}
        </ThemedText>
        <SpeciesCards selected={selectedSpecies} onToggle={setSpecies} />
      </View>

      <Button
        label={DETAIL_TEXTS.saveButtonLabel}
        variant="primary"
        size="md"
        fullWidth
        loading={saving}
        disabled={!canSave}
        onPress={() => void handleSave()}
      />
    </View>
  );
}
