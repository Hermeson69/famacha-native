import type { ReactNode } from 'react';
import { useStyles } from 'tempest-react-native-sdk';
import { ScreenLayout } from 'tempest-react-native-sdk/layouts';
import { EmptyState } from 'tempest-react-native-sdk/ui';

import { createStyles } from './styles.module';

export type MigrationPlaceholderProps = {
  icon?: ReactNode;
  title: string;
  description?: string;
};

/** Temporary body of a tab whose PWA page has not been migrated yet. */
export function MigrationPlaceholder({
  icon,
  title,
  description = 'Esta tela ainda está sendo migrada do PWA.',
}: MigrationPlaceholderProps) {
  const styles = useStyles(createStyles);

  return (
    <ScreenLayout contentContainerStyle={styles.content}>
      <EmptyState icon={icon} title={title} description={description} />
    </ScreenLayout>
  );
}
