import { useMemo } from 'react';
import { View } from 'react-native';
import { ThemeModeContext, useStyles, useThemeMode } from 'tempest-react-native-sdk';
import { DatePicker } from 'tempest-react-native-sdk/ui';

import { HISTORY_TEXTS } from '../../data';
import { createStyles } from './styles.module';

type PeriodFieldsProps = {
  dateStart: string | null;
  dateEnd: string | null;
  onChange: (next: { dateStart?: string | null; dateEnd?: string | null }) => void;
};

/**
 * "De" / "Até" date fields. The SDK `DatePicker` takes no style for its field,
 * dialog or day cells, so a scoped theme with larger radii rounds them here
 * without changing the rest of the app.
 */
export function PeriodFields({ dateStart, dateEnd, onChange }: PeriodFieldsProps) {
  const styles = useStyles(createStyles);
  const themeMode = useThemeMode();
  const roundedTheme = useMemo(() => {
    const { theme } = themeMode;
    const { radius } = theme;
    return {
      ...themeMode,
      theme: {
        ...theme,
        radius: { ...radius, sm: radius.full, md: radius.xl, lg: radius['2xl'] },
      },
    };
  }, [themeMode]);

  return (
    <ThemeModeContext.Provider value={roundedTheme}>
      <View style={styles.row}>
        <DatePicker
          label={HISTORY_TEXTS.filterSheet.fromLabel}
          value={dateStart ?? ''}
          max={dateEnd ?? undefined}
          onChange={(value) => onChange({ dateStart: value || null })}
          containerStyle={styles.field}
        />
        <DatePicker
          label={HISTORY_TEXTS.filterSheet.toLabel}
          value={dateEnd ?? ''}
          min={dateStart ?? undefined}
          onChange={(value) => onChange({ dateEnd: value || null })}
          containerStyle={styles.field}
        />
      </View>
    </ThemeModeContext.Provider>
  );
}
