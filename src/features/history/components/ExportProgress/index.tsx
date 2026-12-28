import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { Progress } from 'tempest-react-native-sdk/ui';

import { HISTORY_TEXTS } from '../../data';
import { createStyles } from './styles.module';

type ExportProgressProps = {
  progress: number;
};

/**
 * Determinate progress bar displayed below the history AppBar while building the export archive.
 */
export function ExportProgress({ progress }: ExportProgressProps) {
  const styles = useStyles(createStyles);

  return (
    <View style={styles.container}>
      <Progress
        value={progress}
        label={HISTORY_TEXTS.exportProgressLabel}
        showLabel
      />
    </View>
  );
}
