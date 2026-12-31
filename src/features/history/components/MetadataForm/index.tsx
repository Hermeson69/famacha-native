import { router } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { Button } from 'tempest-react-native-sdk/ui';

import { recordForm } from '@/core/constants';
import { AnimalLinkPanel } from '@/features/management/components/AnimalLinkPanel';
import { useAnimalLink } from '@/features/management/hooks/useAnimalLink';
import { earringKey } from '@/features/management/rules/animalLink';
import { useAppStore } from '@/shared/stores/appStore';

import { DETAIL_TEXTS } from '../../data';
import type { AnalysisPatch, AnalysisRecord, Species, VetScore } from '../../types';
import { AnimalFields, isAnimalIdTooLong } from '../AnimalFields';
import { FamachaScale } from '../FamachaScale';
import { createStyles } from './styles.module';

type MetadataFormProps = {
  record: AnalysisRecord;
  onSave: (patch: AnalysisPatch) => Promise<void>;
};

/**
 * Editable animal identification, species, and (for analysts) FAMACHA score form.
 */
export function MetadataForm({ record, onSave }: MetadataFormProps) {
  const styles = useStyles(createStyles);
  const userType = useAppStore((state) => state.userType);
  const isAnalyst = userType === 'analista';

  const [animalId, setAnimalId] = useState(record.animalId);
  const [species, setSpecies] = useState<Species>(record.species);
  const [vetScore, setVetScore] = useState<VetScore | null>(record.vetScore);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const storedLinkedId = record.linkedAnimalId ?? null;
  const initialLink = useMemo(
    () => ({ key: earringKey(record.animalId), animalId: storedLinkedId }),
    [record.animalId, storedLinkedId]
  );
  const animalLink = useAnimalLink({
    earring: animalId,
    species,
    initial: initialLink,
  });

  const trimmedAnimalId = animalId.trim();
  const tooLong = isAnimalIdTooLong(animalId);
  const linkChanged = animalLink.linkedAnimalId !== storedLinkedId;
  const hasChanges =
    trimmedAnimalId !== record.animalId ||
    species !== record.species ||
    linkChanged ||
    (isAnalyst && vetScore !== record.vetScore);
  const canSave = hasChanges && !tooLong && !saving;

  const handleSave = useCallback(async () => {
    if (!canSave || savingRef.current) return;
    const submittedAnimalId = animalId;
    const submittedTrimmed = submittedAnimalId.trim();
    const submittedSpecies = species;
    const linkPatch = linkChanged ? { linkedAnimalId: animalLink.linkedAnimalId } : {};
    const patch: AnalysisPatch = isAnalyst
      ? {
          animalId: submittedTrimmed,
          species: submittedSpecies,
          vetScore,
          ...linkPatch,
        }
      : { animalId: submittedTrimmed, species: submittedSpecies, ...linkPatch };
    savingRef.current = true;
    setSaving(true);
    try {
      await onSave(patch);
      setAnimalId((current) =>
        current === submittedAnimalId ? submittedTrimmed : current
      );
    } catch {
      // Parent handles feedback; keep user edits intact so they can retry.
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [
    animalId,
    animalLink.linkedAnimalId,
    canSave,
    isAnalyst,
    linkChanged,
    onSave,
    species,
    vetScore,
  ]);

  return (
    <View style={styles.container}>
      <AnimalFields
        animalId={animalId}
        species={species}
        onAnimalIdChange={setAnimalId}
        onSpeciesChange={setSpecies}
        afterAnimalId={
          <AnimalLinkPanel
            view={animalLink.view}
            species={species}
            onChoose={animalLink.choose}
            onSpeciesChange={setSpecies}
            onRegisterAnimal={(earring) =>
              router.push(recordForm('animals', undefined, { earring, species }))
            }
          />
        }
      />

      {isAnalyst ? <FamachaScale vetScore={vetScore} onChange={setVetScore} /> : null}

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
