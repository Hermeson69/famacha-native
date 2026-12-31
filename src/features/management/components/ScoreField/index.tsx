import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import {
  ErrorText,
  Label,
  SegmentedControl,
  type SegmentedControlOption,
  ThemedText,
} from 'tempest-react-native-sdk/ui';

import { createStyles } from './styles.module';

const GRADES: readonly SegmentedControlOption<string>[] = ['1', '2', '3', '4', '5'].map(
  (value) => ({ value, label: value })
);

export interface ScoreFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  helperText?: string;
  required?: boolean;
  disabled?: boolean;
  /** Prepends an unset `"—"` segment (`""`), used by FAMACHA score. */
  allowEmpty?: boolean;
}

/** 1-5 grade selector built on {@link SegmentedControl} with label, helper, and error. */
export function ScoreField({
  label,
  value,
  onChange,
  error,
  helperText,
  required,
  disabled,
  allowEmpty = false,
}: ScoreFieldProps) {
  const styles = useStyles(createStyles);
  const options: SegmentedControlOption<string>[] = allowEmpty
    ? [{ value: '', label: '—' }, ...GRADES]
    : [...GRADES];

  return (
    <View style={styles.field}>
      <Label required={required} disabled={disabled}>
        {label}
      </Label>
      <SegmentedControl
        options={options}
        value={value}
        onChange={onChange}
        disabled={disabled}
        aria-label={label}
      />
      {error ? (
        <ErrorText>{error}</ErrorText>
      ) : helperText ? (
        <ThemedText style={styles.helper}>{helperText}</ThemedText>
      ) : null}
    </View>
  );
}
