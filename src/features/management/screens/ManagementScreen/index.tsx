import { CaseIcon } from '@solar-icons/react-native/bold-duotone/case';
import { useTheme } from 'tempest-react-native-sdk';

import { MigrationPlaceholder } from '@/shared/components';

export function ManagementScreen() {
  const theme = useTheme();
  return (
    <MigrationPlaceholder
      icon={<CaseIcon size={48} color={theme.colors.accent} />}
      title="Gestão"
    />
  );
}
