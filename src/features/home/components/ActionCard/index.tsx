import type { Icon } from '@solar-icons/react-native/lib/types';
import { Pressable, View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { createStyles } from './styles.module';

export type ActionCardProps = {
  icon: Icon;
  title: string;
  subtitle: string;
  onPress: () => void;
};

/** One of the two capture entry points of the home (Câmera / Galeria). */
export function ActionCard({ icon: IconComponent, title, subtitle, onPress }: ActionCardProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.iconCircle}>
        <IconComponent size={26} color={theme.colors.accent} />
      </View>
      <ThemedText style={styles.title}>{title}</ThemedText>
      <ThemedText style={styles.subtitle}>{subtitle}</ThemedText>
    </Pressable>
  );
}
