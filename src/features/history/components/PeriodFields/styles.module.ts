import { StyleSheet } from 'react-native';

/** Two equal-width date fields side by side. */
export function createStyles() {
  return StyleSheet.create({
    row: {
      flexDirection: 'row',
      gap: 10,
    },
    field: {
      flex: 1,
      minWidth: 0,
    },
  });
}
