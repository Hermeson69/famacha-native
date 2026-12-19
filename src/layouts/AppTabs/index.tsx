import { CaseIcon } from '@solar-icons/react-native/bold/case';
import { HistoryIcon } from '@solar-icons/react-native/bold/history';
import { Home2Icon } from '@solar-icons/react-native/bold/home-2';
import { UserIcon } from '@solar-icons/react-native/bold/user';
import type { Icon } from '@solar-icons/react-native/lib/types';
import { useTheme } from 'tempest-react-native-sdk';
import { AppTabs as TempestAppTabs, type AppTabItem } from 'tempest-react-native-sdk/layouts';

import { APP_NAME, routes } from '@/core/constants';

type TabIconProps = {
  icon: Icon;
  color: string;
  size: number;
  focused: boolean;
};

/**
 * The SDK paints the active icon with the text colour; FAMACHApp marks it
 * with the brand primary (theme `accent`, the green in light and dark).
 */
function TabIcon({ icon: IconComponent, color, size, focused }: TabIconProps) {
  const theme = useTheme();
  return <IconComponent size={size} color={focused ? theme.colors.accent : color} />;
}

/**
 * The four main tabs of the PWA (`NavBar/data.ts`), in the same order:
 * Home, Histórico, Gestão, Perfil. Native renders the SDK floating pill bar;
 * web renders the SDK top header with the brand.
 */
const TABS: AppTabItem[] = [
  {
    name: 'index',
    href: routes.home,
    label: 'Home',
    renderIcon: (props) => <TabIcon icon={Home2Icon} {...props} />,
  },
  {
    name: 'history',
    href: routes.history,
    label: 'Histórico',
    renderIcon: (props) => <TabIcon icon={HistoryIcon} {...props} />,
  },
  {
    name: 'management',
    href: routes.management,
    label: 'Gestão',
    renderIcon: (props) => <TabIcon icon={CaseIcon} {...props} />,
  },
  {
    name: 'profile',
    href: routes.profile,
    label: 'Perfil',
    renderIcon: (props) => <TabIcon icon={UserIcon} {...props} />,
  },
];

export function AppTabs() {
  return <TempestAppTabs tabs={TABS} brandName={APP_NAME} />;
}
