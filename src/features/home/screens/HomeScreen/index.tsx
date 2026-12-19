import { Home2Icon } from '@solar-icons/react-native/bold-duotone/home-2';
import { useTheme } from 'tempest-react-native-sdk';

import { MigrationPlaceholder } from '@/shared/components';

export function HomeScreen() {
  const theme = useTheme();
  return (
    <MigrationPlaceholder
      icon={<Home2Icon size={48} color={theme.colors.accent} />}
      title="Home"
    />
  );
}
