import { useState } from 'react';
import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { Button, Card, DescriptionList } from 'tempest-react-native-sdk/ui';

import { type OverviewData, overviewItems, visibleItems } from '../../rules';
import type { AnimalRecord } from '../../types';
import { createStyles } from './styles.module';

export interface AnimalOverviewProps {
  animal: AnimalRecord;
  data: OverviewData;
}

/**
 * Displays the animal's registration fields, showing only informed or always-visible
 * entries by default with an expandable toggle for the full list.
 */
export function AnimalOverview({ animal, data }: AnimalOverviewProps) {
  const styles = useStyles(createStyles);
  const [showAll, setShowAll] = useState(false);

  const items = overviewItems(animal, data);
  const visible = visibleItems(items, showAll);
  const hidden = items.length - visibleItems(items, false).length;

  return (
    <Card title="Dados do animal" variant="outlined">
      <View style={styles.body}>
        <DescriptionList
          items={visible.map(({ term, value }) => ({ term, description: value || '—' }))}
        />
        {hidden > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            label={showAll ? 'Mostrar só os campos preenchidos' : 'Mostrar todos os campos'}
            accessibilityState={{ expanded: showAll }}
            onPress={() => setShowAll((current) => !current)}
            style={styles.toggle}
          />
        ) : null}
      </View>
    </Card>
  );
}
