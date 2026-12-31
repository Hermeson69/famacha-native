import { MagnifierIcon } from '@solar-icons/react-native/linear/magnifier';
import { Tuning2Icon } from '@solar-icons/react-native/linear/tuning-2';
import { Pressable, TextInput, View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { MANAGEMENT_TEXTS } from '../../data';
import { createStyles } from './styles.module';

export interface ListToolbarProps {
  query: string;
  onQueryChange: (next: string) => void;
  searchPlaceholder: string;
  onOpenFilters: () => void;
  activeFilters?: number;
}

/** Search input and filter-sheet trigger with an active-filter count badge. */
export function ListToolbar({
  query,
  onQueryChange,
  searchPlaceholder,
  onOpenFilters,
  activeFilters = 0,
}: ListToolbarProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const filterAccessibilityLabel =
    activeFilters > 0
      ? MANAGEMENT_TEXTS.filterButtonActiveLabel(activeFilters)
      : MANAGEMENT_TEXTS.filterButtonLabel;

  return (
    <View style={styles.toolbar}>
      <View style={styles.searchInputWrap}>
        <MagnifierIcon size={16} color={theme.colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={onQueryChange}
          placeholder={searchPlaceholder}
          placeholderTextColor={theme.colors.textMuted}
          accessibilityLabel={searchPlaceholder}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={filterAccessibilityLabel}
        onPress={onOpenFilters}
        style={({ pressed }) => [
          styles.filterButton,
          activeFilters > 0 && styles.filterButtonActive,
          pressed && styles.filterButtonPressed,
        ]}>
        <Tuning2Icon
          size={18}
          color={activeFilters > 0 ? theme.colors.accent : theme.colors.text}
        />
        {activeFilters > 0 ? (
          <View style={styles.badge}>
            <ThemedText style={styles.badgeText}>{String(activeFilters)}</ThemedText>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}
