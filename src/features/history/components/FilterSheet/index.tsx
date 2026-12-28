import { CheckCircleIcon } from '@solar-icons/react-native/linear/check-circle';
import { ClipboardCheckIcon } from '@solar-icons/react-native/linear/clipboard-check';
import { FilterIcon } from '@solar-icons/react-native/linear/filter';
import { ShieldCheckIcon } from '@solar-icons/react-native/linear/shield-check';
import { ShieldWarningIcon } from '@solar-icons/react-native/linear/shield-warning';
import { Pressable, View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { BottomSheet } from 'tempest-react-native-sdk/animated';
import type { UseDraftFiltersResult } from 'tempest-react-native-sdk/hooks';
import { Button, ThemedText } from 'tempest-react-native-sdk/ui';

import { HISTORY_TEXTS } from '../../data';
import {
  type AdvancedFilter,
  emptyAdvancedFilter,
  type ValidationFilter,
} from '../../filters';
import type { FamachaRecommendation, Species } from '../../types';
import { PeriodFields } from '../PeriodFields';
import { SpeciesCards } from '../SpeciesCards';
import { createStyles } from './styles.module';

type FilterSheetProps = {
  open: boolean;
  filters: UseDraftFiltersResult<AdvancedFilter>;
  onClose: () => void;
};

function RecommendationIcon({
  value,
  color,
}: {
  value: FamachaRecommendation | ValidationFilter;
  color: string;
}) {
  switch (value) {
    case 'validados':
      return <ClipboardCheckIcon size={16} color={color} />;
    case 'vermifugar':
      return <ShieldWarningIcon size={16} color={color} />;
    case 'nao_vermifugar':
      return <CheckCircleIcon size={16} color={color} />;
    case 'pendentes':
      return <ShieldCheckIcon size={16} color={color} />;
  }
}

/**
 * Bottom sheet for advanced history filtering (period, recommendation
 * groups, and animal species). Closing without applying discards draft edits;
 * "Limpar" removes the applied filters and closes, "Redefinir" only empties the draft.
 */
export function FilterSheet({ open, filters, onClose }: FilterSheetProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { draft, set, apply, clear, discard } = filters;

  const toggleRecommendation = (value: FamachaRecommendation) => {
    const next = new Set(draft.recommendations);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    set({ recommendations: next });
  };

  const toggleValidation = (value: ValidationFilter) => {
    const next = new Set(draft.validationStatuses);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    set({ validationStatuses: next });
  };

  const toggleSpecies = (species: Species) => {
    const next = new Set(draft.species);
    if (next.has(species)) next.delete(species);
    else next.add(species);
    set({ species: next });
  };

  const handleClose = () => {
    discard();
    onClose();
  };

  const handleClear = () => {
    clear();
    onClose();
  };

  const handleApply = () => {
    apply();
    onClose();
  };

  return (
    <BottomSheet
      open={open}
      title={HISTORY_TEXTS.filterSheet.title}
      onClose={handleClose}
      scrollable
      headerRight={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={HISTORY_TEXTS.filterSheet.resetLabel}
          hitSlop={6}
          onPress={() => set(emptyAdvancedFilter())}
          style={({ pressed }) => [pressed && styles.resetPressed]}>
          <ThemedText style={styles.resetLabel}>
            {HISTORY_TEXTS.filterSheet.resetLabel}
          </ThemedText>
        </Pressable>
      }
      footer={
        <View style={styles.footer}>
          <Button
            label={HISTORY_TEXTS.filterSheet.clearLabel}
            variant="ghost"
            onPress={handleClear}
            style={styles.clearButton}
          />
          <Button
            label={HISTORY_TEXTS.filterSheet.applyLabel}
            variant="primary"
            leftIcon={<FilterIcon size={16} color={theme.colors.primaryOnSolid} />}
            onPress={handleApply}
            style={styles.applyButton}
          />
        </View>
      }>
      <View style={styles.body}>
        <View style={[styles.section, styles.sectionFirst, styles.sectionDivider]}>
          <ThemedText style={styles.legend}>
            {HISTORY_TEXTS.filterSheet.periodLabel}
          </ThemedText>
          <PeriodFields
            dateStart={draft.dateStart}
            dateEnd={draft.dateEnd}
            onChange={set}
          />
        </View>

        <View style={[styles.section, styles.sectionDivider]}>
          <ThemedText style={styles.legend}>
            {HISTORY_TEXTS.filterSheet.recommendationLabel}
          </ThemedText>
          <View style={styles.pillsGrid}>
            {HISTORY_TEXTS.recommendationOptions.map((option) => {
              const active =
                option.kind === 'recommendation'
                  ? draft.recommendations.has(option.value)
                  : draft.validationStatuses.has(option.value);
              const iconColor = active ? theme.colors.accent : theme.colors.text;

              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    if (option.kind === 'recommendation') {
                      toggleRecommendation(option.value);
                    } else {
                      toggleValidation(option.value);
                    }
                  }}
                  style={[styles.recPill, active && styles.recPillActive]}>
                  <RecommendationIcon value={option.value} color={iconColor} />
                  <ThemedText style={[styles.recLabel, active && styles.recLabelActive]}>
                    {option.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.legend}>
            {HISTORY_TEXTS.filterSheet.speciesLabel}
          </ThemedText>
          <SpeciesCards selected={draft.species} onToggle={toggleSpecies} />
        </View>
      </View>
    </BottomSheet>
  );
}
