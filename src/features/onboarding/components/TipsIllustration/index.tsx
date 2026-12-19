import { View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { Card, ThemedText } from 'tempest-react-native-sdk/ui';

import { TIPS } from '../../data';
import { createStyles } from './styles.module';

/** The PWA "Dicas Importantes" card, shown as the last onboarding slide. */
export function TipsIllustration() {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <Card variant="outlined" padding="lg" style={styles.card}>
      {TIPS.map(({ icon: IconComponent, text }) => (
        <View key={text} style={styles.item}>
          <View style={styles.iconBox}>
            <IconComponent size={20} color={theme.colors.accent} />
          </View>
          <ThemedText type="small" style={styles.text}>
            {text}
          </ThemedText>
        </View>
      ))}
    </Card>
  );
}
