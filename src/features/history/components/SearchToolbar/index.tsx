import { MagnifierIcon } from '@solar-icons/react-native/linear/magnifier';
import { Tuning2Icon } from '@solar-icons/react-native/linear/tuning-2';
import { Pressable, TextInput, View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { HISTORY_TEXTS } from '../../data';
import { createStyles } from './styles.module';

type SearchToolbarProps = {
  query: string;
  onQueryChange: (next: string) => void;
  onOpenFilters: () => void;
  activeFilters?: number;
};

/**
 * Search field and advanced-filter trigger with an active-count badge.
 */
export function SearchToolbar({
  query,
  onQueryChange,
  onOpenFilters,
  activeFilters = 0,
}: SearchToolbarProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <View style={styles.toolbar}>
      <View style={styles.searchInputWrap}>
        <MagnifierIcon size={16} color={theme.colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={onQueryChange}
          placeholder={HISTORY_TEXTS.searchPlaceholder}
          placeholderTextColor={theme.colors.textMuted}
          accessibilityLabel={HISTORY_TEXTS.searchLabel}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.input}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={HISTORY_TEXTS.filterButtonLabel}
        hitSlop={4}
        onPress={onOpenFilters}
        style={({ pressed }) => [
          styles.filterButton,
          pressed && styles.filterButtonPressed,
        ]}>
        <Tuning2Icon size={18} color={theme.colors.text} />
        {activeFilters > 0 ? (
          <View style={styles.badge}>
            <ThemedText style={styles.badgeText}>{activeFilters}</ThemedText>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}
