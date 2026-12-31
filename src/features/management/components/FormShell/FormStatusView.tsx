import { CaseIcon } from '@solar-icons/react-native/bold-duotone/case';
import { View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { AppBar, EmptyState, ErrorState, Spinner } from 'tempest-react-native-sdk/ui';

import { MANAGEMENT_TEXTS } from '../../data';
import { createStyles } from './styles.module';

export type FormStatusViewProps =
  | {
      mode: 'loading';
      title: string;
      onBack: () => void;
    }
  | {
      mode: 'error';
      title: string;
      onBack: () => void;
      onRetry: () => void;
    }
  | {
      mode: 'missing';
      title: string;
      onBack: () => void;
      missingTitle: string;
      missingDescription: string;
      missingActionLabel: string;
      onMissingAction: () => void;
    };

/** Shared loading, read-error, and missing-record screen states for management forms. */
export function FormStatusView(props: FormStatusViewProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);

  return (
    <View style={styles.page}>
      <AppBar title={props.title} showBack onBack={props.onBack} />
      <View style={styles.stateWrap}>
        {props.mode === 'loading' ? (
          <Spinner size="lg" />
        ) : props.mode === 'error' ? (
          <ErrorState
            title={MANAGEMENT_TEXTS.readErrorTitle}
            retryLabel={MANAGEMENT_TEXTS.readErrorRetry}
            onRetry={props.onRetry}
          />
        ) : (
          <EmptyState
            icon={<CaseIcon size={40} color={theme.colors.textMuted} />}
            title={props.missingTitle}
            description={props.missingDescription}
            actionLabel={props.missingActionLabel}
            onAction={props.onMissingAction}
          />
        )}
      </View>
    </View>
  );
}
