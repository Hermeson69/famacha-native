import { type ComponentRef, useCallback, useEffect, useRef } from 'react';
import { type LayoutChangeEvent, Pressable, ScrollView, View } from 'react-native';
import { useStyles } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { MANAGEMENT_KINDS, type ManagementKind } from '../../kinds';
import { createStyles } from './styles.module';

export interface KindTabsProps {
  active: ManagementKind;
  counts: Readonly<Record<ManagementKind, number>>;
  onChange: (kind: ManagementKind) => void;
}

/**
 * Horizontal selector for the five management resources with item counts,
 * scrolling the selected tab into view whenever it changes or mounts.
 */
export function KindTabs({ active, counts, onChange }: KindTabsProps) {
  const styles = useStyles(createStyles);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const viewportWidthRef = useRef(0);
  const layoutsRef = useRef<Partial<Record<ManagementKind, { x: number; width: number }>>>({});

  const revealActive = useCallback((kind: ManagementKind) => {
    const layout = layoutsRef.current[kind];
    const viewport = viewportWidthRef.current;
    if (!layout || viewport <= 0) return;

    const targetX = Math.max(0, layout.x - (viewport - layout.width) / 2);
    scrollRef.current?.scrollTo({ x: targetX, animated: true });
  }, []);

  useEffect(() => {
    revealActive(active);
  }, [active, revealActive]);

  const handleListLayout = useCallback(
    (event: LayoutChangeEvent) => {
      viewportWidthRef.current = event.nativeEvent.layout.width;
      revealActive(active);
    },
    [active, revealActive]
  );

  const handleTabLayout = useCallback(
    (kind: ManagementKind) => (event: LayoutChangeEvent) => {
      const { x, width } = event.nativeEvent.layout;
      layoutsRef.current[kind] = { x, width };
      if (kind === active) {
        revealActive(kind);
      }
    },
    [active, revealActive]
  );

  return (
    <View style={styles.wrapper}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        onLayout={handleListLayout}
        contentContainerStyle={styles.tablist}>
        {MANAGEMENT_KINDS.map((kind) => {
          const selected = kind.id === active;
          const count = counts[kind.id];
          const accessibilityLabel = `${kind.label} (${count})`;

          return (
            <Pressable
              key={kind.id}
              accessibilityRole="tab"
              accessibilityLabel={accessibilityLabel}
              accessibilityState={{ selected }}
              onLayout={handleTabLayout(kind.id)}
              onPress={() => onChange(kind.id)}
              style={({ pressed }) => [
                styles.tab,
                selected && styles.tabSelected,
                pressed && !selected && styles.tabPressed,
              ]}>
              <ThemedText style={[styles.label, selected && styles.labelSelected]}>
                {kind.label}
              </ThemedText>
              <View style={[styles.countPill, selected && styles.countPillSelected]}>
                <ThemedText style={[styles.countText, selected && styles.countTextSelected]}>
                  {String(count)}
                </ThemedText>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
