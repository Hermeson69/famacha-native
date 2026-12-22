import { Pressable, ScrollView, View } from 'react-native';
import { type AppTheme, useStyles, useTheme } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { SOFT_COLORS } from '@/styles';

import { FILTER_OPTIONS, type FilterTone, type FilterValue } from '../../filters';
import { createStyles } from './styles.module';

type FilterPillsProps = {
  value: FilterValue;
  onChange: (next: FilterValue) => void;
};

function toneColors(theme: AppTheme, tone: FilterTone): { dot: string; soft: string } {
  const soft = SOFT_COLORS[theme.mode];
  switch (tone) {
    case 'danger':
      return { dot: theme.colors.danger, soft: soft.vermifugar };
    case 'success':
      return { dot: theme.colors.success, soft: soft.naoVermifugar };
    case 'info':
      return { dot: theme.colors.info, soft: soft.info };
    case 'warning':
      return { dot: theme.colors.warning, soft: soft.accent };
    case 'neutral':
      return { dot: theme.colors.textMuted, soft: theme.colors.surfaceSubtle };
  }
}

/**
 * Horizontal scrollable quick-filter chips above the history list.
 */
export function FilterPills({ value, onChange }: FilterPillsProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}>
      {FILTER_OPTIONS.map((option) => {
        const active = option.value === value;
        const colors = toneColors(theme, option.tone);
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option.value)}
            style={[
              styles.pill,
              active && { backgroundColor: colors.soft, borderColor: colors.dot },
            ]}>
            <View style={[styles.dot, { backgroundColor: colors.dot }]} />
            <ThemedText style={[styles.label, active && styles.labelActive]}>
              {option.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
