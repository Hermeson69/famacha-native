import { HistoryIcon } from '@solar-icons/react-native/bold-duotone/history';
import { useTheme } from 'tempest-react-native-sdk';

import { MigrationPlaceholder } from '@/shared/components';

export function HistoryScreen() {
  const theme = useTheme();
  return (
    <MigrationPlaceholder
      icon={<HistoryIcon size={48} color={theme.colors.accent} />}
      title="Histórico"
    />
  );
}
