import { Pressable, View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { Button, ThemedText } from 'tempest-react-native-sdk/ui';

import { speciesLabel } from '@/features/history/format';
import type { Species } from '@/features/history/types';

import { MANAGEMENT_TEXTS } from '../../data';
import { type AnimalLinkView, animalSummary } from '../../rules/animalLink';
import { animalLabel } from '../../rules/names';
import { useCatalogStore } from '../../stores';
import { createStyles } from './styles.module';

export interface AnimalLinkPanelProps {
  view: AnimalLinkView;
  species: Species;
  onChoose: (animalId: string | null) => void;
  onSpeciesChange: (species: Species) => void;
  /** Provided only for already-saved analyses to open the prefilled animal form. */
  onRegisterAnimal?: (earring: string) => void;
}

/**
 * Sober, plain-text animal-link panel rendered below the ear-tag input on
 * new and saved analysis forms.
 */
export function AnimalLinkPanel({
  view,
  species,
  onChoose,
  onSpeciesChange,
  onRegisterAnimal,
}: AnimalLinkPanelProps) {
  const styles = useStyles(createStyles);
  const catalog = useCatalogStore((state) => state.species);

  if (view.kind === 'idle') return null;

  if (view.kind === 'linked') {
    const divergent = view.divergentSpecies;
    return (
      <View style={styles.container}>
        <View style={styles.row}>
          <View style={styles.info}>
            <ThemedText style={styles.title}>
              {MANAGEMENT_TEXTS.animalLink.linkedTo(animalLabel(view.animal))}
            </ThemedText>
            <ThemedText style={styles.summary}>
              {animalSummary(view.animal, catalog)}
            </ThemedText>
          </View>
          <Button
            variant="ghost"
            size="sm"
            label={MANAGEMENT_TEXTS.animalLink.unlinkLabel}
            onPress={() => onChoose(null)}
            style={styles.actionButton}
          />
        </View>

        {divergent ? (
          <View style={styles.container}>
            <ThemedText style={styles.warningText}>
              {MANAGEMENT_TEXTS.animalLink.divergentSpecies(
                speciesLabel(divergent),
                speciesLabel(species)
              )}
            </ThemedText>
            <Button
              variant="ghost"
              size="sm"
              label={MANAGEMENT_TEXTS.animalLink.useSpecies(speciesLabel(divergent))}
              onPress={() => onSpeciesChange(divergent)}
              style={styles.actionButton}
            />
          </View>
        ) : null}
      </View>
    );
  }

  if (view.kind === 'linked-elsewhere') {
    return (
      <View style={styles.row}>
        <ThemedText style={[styles.summary, styles.info]}>
          {MANAGEMENT_TEXTS.animalLink.linkedElsewhere}
        </ThemedText>
        <Button
          variant="ghost"
          size="sm"
          label={MANAGEMENT_TEXTS.animalLink.unlinkLabel}
          onPress={() => onChoose(null)}
          style={styles.actionButton}
        />
      </View>
    );
  }

  if (view.kind === 'unlinked') {
    if (view.candidates.length === 1) {
      const [candidate] = view.candidates;
      return (
        <View style={styles.row}>
          <ThemedText style={[styles.summary, styles.info]}>
            {animalSummary(candidate, catalog)}
          </ThemedText>
          <Button
            variant="ghost"
            size="sm"
            label={MANAGEMENT_TEXTS.animalLink.linkTo(animalLabel(candidate))}
            onPress={() => onChoose(candidate.id)}
            style={styles.actionButton}
          />
        </View>
      );
    }

    return (
      <View style={styles.container}>
        <ThemedText style={styles.title}>
          {MANAGEMENT_TEXTS.animalLink.multiplePrompt}
        </ThemedText>
        <View style={styles.candidates}>
          {view.candidates.map((candidate) => {
            const name = animalLabel(candidate);
            const summary = animalSummary(candidate, catalog);
            return (
              <Pressable
                key={candidate.id}
                accessibilityRole="button"
                accessibilityLabel={`${name}. ${summary}`}
                onPress={() => onChoose(candidate.id)}
                style={({ pressed }) => [
                  styles.candidateRow,
                  pressed && styles.candidatePressed,
                ]}>
                <ThemedText style={styles.title}>{name}</ThemedText>
                <ThemedText style={styles.summary}>{summary}</ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <ThemedText style={[styles.summary, styles.info]}>
        {MANAGEMENT_TEXTS.animalLink.notFound}
      </ThemedText>
      {onRegisterAnimal ? (
        <Button
          variant="ghost"
          size="sm"
          label={MANAGEMENT_TEXTS.animalLink.registerAnimal}
          onPress={() => onRegisterAnimal(view.earring)}
          style={styles.actionButton}
        />
      ) : null}
    </View>
  );
}
