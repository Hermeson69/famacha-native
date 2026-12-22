import { FilterIcon } from '@solar-icons/react-native/linear/filter';
import { Pressable, View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { BottomSheet } from 'tempest-react-native-sdk/animated';
import type { UseDraftFiltersResult } from 'tempest-react-native-sdk/hooks';
import { Button, DatePicker, Slider, ThemedText } from 'tempest-react-native-sdk/ui';

import { HISTORY_TEXTS } from '../../data';
import { type AdvancedFilter, emptyAdvancedFilter } from '../../filters';
import type { Species } from '../../types';
import { createStyles } from './styles.module';

type FilterSheetProps = {
  open: boolean;
  filters: UseDraftFiltersResult<AdvancedFilter>;
  onClose: () => void;
};

/**
 * Bottom sheet for advanced history filtering (period, species, min confidence).
 * Closing without applying discards draft changes; "Limpar" resets only the draft.
 */
export function FilterSheet({ open, filters, onClose }: FilterSheetProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { draft, set, apply, discard } = filters;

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

  const handleApply = () => {
    apply();
    onClose();
  };

  const pct = Math.round(draft.minConfidence * 100);

  return (
    <BottomSheet
      visible={open}
      title={HISTORY_TEXTS.filterSheet.title}
      onClose={handleClose}
      scrollable
      footer={
        <View style={styles.footer}>
          <Button
            label={HISTORY_TEXTS.filterSheet.clearLabel}
            variant="secondary"
            onPress={() => set(emptyAdvancedFilter())}
            style={styles.clearButton}
          />
          <Button
            label={HISTORY_TEXTS.filterSheet.applyLabel}
            variant="primary"
            leftIcon={<FilterIcon size={16} color={theme.colors.accentText} />}
            onPress={handleApply}
            style={styles.applyButton}
          />
        </View>
      }>
      <View style={styles.body}>
        <View style={styles.section}>
          <ThemedText style={styles.legend}>
            {HISTORY_TEXTS.filterSheet.periodLabel}
          </ThemedText>
          <View style={styles.dateRow}>
            <DatePicker
              label={HISTORY_TEXTS.filterSheet.fromLabel}
              value={draft.dateStart ?? ''}
              max={draft.dateEnd ?? undefined}
              onChange={(value) => set({ dateStart: value || null })}
              wrapperStyle={styles.dateField}
            />
            <DatePicker
              label={HISTORY_TEXTS.filterSheet.toLabel}
              value={draft.dateEnd ?? ''}
              min={draft.dateStart ?? undefined}
              onChange={(value) => set({ dateEnd: value || null })}
              wrapperStyle={styles.dateField}
            />
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={styles.legend}>
            {HISTORY_TEXTS.filterSheet.speciesLabel}
          </ThemedText>
          <View style={styles.speciesRow}>
            {HISTORY_TEXTS.speciesOptions.map((option) => {
              const active = draft.species.has(option.value);
              return (
                <Pressable
                  key={option.value}
                  accessibilityRole="button"
                  accessibilityLabel={option.label}
                  accessibilityState={{ selected: active }}
                  onPress={() => toggleSpecies(option.value)}
                  style={[styles.speciesPill, active && styles.speciesPillActive]}>
                  <ThemedText
                    style={[styles.speciesLabel, active && styles.speciesLabelActive]}>
                    {option.label}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.legendRow}>
            <ThemedText style={styles.legend}>
              {HISTORY_TEXTS.filterSheet.minConfidenceLabel}
            </ThemedText>
            <View style={styles.legendBadge}>
              <ThemedText style={styles.legendBadgeText}>{`${pct}%`}</ThemedText>
            </View>
          </View>
          <Slider
            aria-label={HISTORY_TEXTS.filterSheet.minConfidenceLabel}
            min={0}
            max={1}
            step={0.05}
            value={draft.minConfidence}
            onChange={(next) => set({ minConfidence: next })}
          />
          <View style={styles.sliderTicks}>
            <ThemedText style={styles.tickText}>0%</ThemedText>
            <ThemedText style={styles.tickText}>50%</ThemedText>
            <ThemedText style={styles.tickText}>100%</ThemedText>
          </View>
        </View>
      </View>
    </BottomSheet>
  );
}
