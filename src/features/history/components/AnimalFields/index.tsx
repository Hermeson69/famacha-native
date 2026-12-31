import { type ReactNode, useMemo } from 'react';
import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { Input, ThemedText } from 'tempest-react-native-sdk/ui';

import { DETAIL_TEXTS } from '../../data';
import type { Species } from '../../types';
import { SpeciesCards } from '../SpeciesCards';
import { createStyles } from './styles.module';

const MAX_ANIMAL_ID_LENGTH = 50;

export function isAnimalIdTooLong(animalId: string): boolean {
  return animalId.length > MAX_ANIMAL_ID_LENGTH;
}

type AnimalFieldsProps = {
  animalId: string;
  species: Species;
  onAnimalIdChange: (animalId: string) => void;
  onSpeciesChange: (species: Species) => void;
  afterAnimalId?: ReactNode;
};

/** Animal identification and species inputs, shared by a new and a stored analysis. */
export function AnimalFields({
  animalId,
  species,
  onAnimalIdChange,
  onSpeciesChange,
  afterAnimalId,
}: AnimalFieldsProps) {
  const styles = useStyles(createStyles);
  const selectedSpecies = useMemo(() => new Set<Species>([species]), [species]);

  return (
    <View style={styles.container}>
      <Input
        label={DETAIL_TEXTS.animalIdLabel}
        value={animalId}
        onChangeText={onAnimalIdChange}
        error={isAnimalIdTooLong(animalId) ? DETAIL_TEXTS.animalIdMaxError : undefined}
        returnKeyType="done"
      />

      {afterAnimalId}

      <View style={styles.speciesBlock}>
        <ThemedText style={styles.speciesSectionLabel}>{DETAIL_TEXTS.speciesLabel}</ThemedText>
        <SpeciesCards selected={selectedSpecies} onToggle={onSpeciesChange} />
      </View>
    </View>
  );
}
