import { Fragment, type ReactNode, useState } from 'react';
import { View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { Button } from 'tempest-react-native-sdk/ui';

import { createStyles } from './styles.module';

const DEFAULT_LIMIT = 5;

export interface ExpandableListProps<TItem> {
  items: readonly TItem[];
  keyExtractor: (item: TItem) => string;
  renderItem: (item: TItem) => ReactNode;
  limit?: number;
}

/**
 * Renders the first `limit` (default 5) items of a section and toggles the
 * rest with a discreet "Ver todas (N)" / "Ver menos" action.
 */
export function ExpandableList<TItem>({
  items,
  keyExtractor,
  renderItem,
  limit = DEFAULT_LIMIT,
}: ExpandableListProps<TItem>) {
  const styles = useStyles(createStyles);
  const [showAll, setShowAll] = useState(false);

  const visible = showAll ? items : items.slice(0, limit);
  const hasMore = items.length > limit;

  return (
    <View style={styles.list}>
      {visible.map((item) => (
        <Fragment key={keyExtractor(item)}>{renderItem(item)}</Fragment>
      ))}

      {hasMore ? (
        <Button
          variant="ghost"
          size="sm"
          label={showAll ? 'Ver menos' : `Ver todas (${items.length})`}
          accessibilityState={{ expanded: showAll }}
          onPress={() => setShowAll((current) => !current)}
          style={styles.moreButton}
        />
      ) : null}
    </View>
  );
}
