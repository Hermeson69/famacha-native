import { FilterIcon } from '@solar-icons/react-native/linear/filter';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { BottomSheet } from 'tempest-react-native-sdk/animated';
import type { UseDraftFiltersResult } from 'tempest-react-native-sdk/hooks';
import { Button, ThemedText } from 'tempest-react-native-sdk/ui';

import { MANAGEMENT_TEXTS } from '../../data';
import { createStyles } from './styles.module';

export interface FilterSheetProps<TFilters extends { query: string }> {
  open: boolean;
  title: string;
  filters: UseDraftFiltersResult<TFilters>;
  empty: TFilters;
  renderFields: (draft: TFilters, set: (patch: Partial<TFilters>) => void) => ReactNode;
  onClose: () => void;
}

/**
 * Bottom sheet holding the active kind's facet filters with draft/apply/clear/reset
 * lifecycle matching History's FilterSheet.
 */
export function FilterSheet<TFilters extends { query: string }>({
  open,
  title,
  filters,
  empty,
  renderFields,
  onClose,
}: FilterSheetProps<TFilters>) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { draft, set, apply, clear, discard } = filters;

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
      title={title}
      onClose={handleClose}
      scrollable
      headerRight={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={MANAGEMENT_TEXTS.filterSheet.resetLabel}
          hitSlop={6}
          onPress={() => set(empty)}
          style={({ pressed }) => [styles.resetButton, pressed && styles.resetPressed]}>
          <ThemedText style={styles.resetLabel}>
            {MANAGEMENT_TEXTS.filterSheet.resetLabel}
          </ThemedText>
        </Pressable>
      }
      footer={
        <View style={styles.footer}>
          <Button
            label={MANAGEMENT_TEXTS.filterSheet.clearLabel}
            variant="ghost"
            onPress={handleClear}
            style={styles.clearButton}
          />
          <Button
            label={MANAGEMENT_TEXTS.filterSheet.applyLabel}
            variant="primary"
            leftIcon={<FilterIcon size={16} color={theme.colors.primaryOnSolid} />}
            onPress={handleApply}
            style={styles.applyButton}
          />
        </View>
      }>
      <View style={styles.body}>{renderFields(draft, (patch) => set(patch))}</View>
    </BottomSheet>
  );
}
