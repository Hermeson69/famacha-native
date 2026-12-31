import { StyleSheet } from 'react-native';
import { Select, type SelectProps } from 'tempest-react-native-sdk/ui';

const styles = StyleSheet.create({
  // Centers single-line value vertically inside the SDK field's flexWrap trigger.
  control: {
    alignContent: 'center',
  },
});

/**
 * Wrapper around the SDK {@link Select} that centers its single-line text
 * vertically while forwarding all props and preserving caller styles.
 */
export function SelectField({ style, ...props }: SelectProps) {
  return <Select {...props} style={[styles.control, style]} />;
}
