import { useCallback, useRef, useState } from 'react';
import { type FlatList, type LayoutChangeEvent, useWindowDimensions } from 'react-native';
import {
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { MAX_CONTENT_WIDTH } from '@/core/constants';

function clamp(index: number, total: number) {
  return Math.max(0, Math.min(index, total - 1));
}

/**
 * Paging state of the onboarding.
 *
 * `progress` is the scroll position in slides (0 → total - 1, fractional while
 * swiping) and lives on the UI thread, so the dots and the slides animate in
 * step with the finger instead of jumping when the page settles. `index` is
 * the settled page, for the buttons and the counter.
 */
export function useOnboardingPager<T>(total: number, onComplete: () => void) {
  const { width: windowWidth } = useWindowDimensions();
  const listRef = useRef<FlatList<T>>(null);
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [measuredWidth, setMeasuredWidth] = useState(0);

  const slideWidth =
    measuredWidth > 0 ? measuredWidth : Math.max(1, Math.min(windowWidth, MAX_CONTENT_WIDTH));

  const scrollX = useSharedValue(0);

  const progress = useDerivedValue(() => scrollX.get() / slideWidth, [slideWidth]);

  const onScroll = useAnimatedScrollHandler((event) => {
    scrollX.set(event.contentOffset.x);
  });

  // Settle the page index from the scroll itself: works for swipes, button
  // presses and on web, where `onMomentumScrollEnd` does not fire.
  useAnimatedReaction(
    () => Math.round(progress.get()),
    (current, previous) => {
      if (current !== previous) scheduleOnRN(setIndex, current);
    }
  );

  const safeIndex = clamp(index, total);
  const isFirst = safeIndex === 0;
  const isLast = safeIndex >= total - 1;

  const goTo = useCallback(
    (target: number) => {
      const next = clamp(target, total);
      setIndex(next);
      listRef.current?.scrollToOffset({ offset: next * slideWidth, animated: !reduceMotion });
    },
    [reduceMotion, slideWidth, total]
  );

  const next = useCallback(() => {
    if (isLast) onComplete();
    else goTo(safeIndex + 1);
  }, [goTo, isLast, onComplete, safeIndex]);

  const back = useCallback(() => {
    if (!isFirst) goTo(safeIndex - 1);
  }, [goTo, isFirst, safeIndex]);

  const onPagerLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const nextWidth = Math.round(event.nativeEvent.layout.width);
      if (nextWidth > 0 && nextWidth !== measuredWidth) {
        setMeasuredWidth(nextWidth);
        listRef.current?.scrollToOffset({ offset: safeIndex * nextWidth, animated: false });
      }
    },
    [measuredWidth, safeIndex]
  );

  return {
    listRef,
    progress,
    onScroll,
    onPagerLayout,
    slideWidth,
    index: safeIndex,
    isFirst,
    isLast,
    goTo,
    next,
    back,
  };
}
