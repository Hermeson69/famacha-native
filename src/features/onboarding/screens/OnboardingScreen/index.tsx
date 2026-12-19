import { useCallback, useMemo } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useStyles, useUserPreferences } from 'tempest-react-native-sdk';
import { ScreenLayout } from 'tempest-react-native-sdk/layouts';
import { OnboardingSlide, type OnboardingStep } from 'tempest-react-native-sdk/screens';
import { Button, ThemedText } from 'tempest-react-native-sdk/ui';

import { AnimatedStepIndicator } from '../../components/AnimatedStepIndicator';
import { StepIllustration } from '../../components/StepIllustration';
import { TipsIllustration } from '../../components/TipsIllustration';
import { ONBOARDING_LABELS, ONBOARDING_SLIDES, TIPS_SLIDE } from '../../data';
import { useOnboardingPager } from '../../hooks/useOnboardingPager';
import { createStyles } from './styles.module';

type Slide = OnboardingStep;

const SLIDES: Slide[] = [
  ...ONBOARDING_SLIDES.map(({ id, badge, title, description, icon, tone, number }) => ({
    id,
    badge,
    title,
    description,
    illustration: <StepIllustration icon={icon} tone={tone} number={number} />,
  })),
  { ...TIPS_SLIDE, illustration: <TipsIllustration /> },
];

/**
 * First-launch onboarding, replacing the PWA's `/info` page.
 *
 * Same layout and slides as the SDK `OnboardingScreen`; only the page dots
 * are custom (see `AnimatedStepIndicator`), driven by the scroll position so
 * the active pill travels between pages with the swipe. Finishing or skipping calls
 * `completeOnboarding`; the `Stack.Protected` guard in the root layout then
 * swaps this screen for the tabs.
 */
export function OnboardingScreen() {
  const styles = useStyles(createStyles);
  const { completeOnboarding } = useUserPreferences();

  const finish = useCallback(() => {
    void completeOnboarding();
  }, [completeOnboarding]);

  const {
    listRef,
    progress,
    onScroll,
    onPagerLayout,
    slideWidth,
    index: currentIndex,
    isFirst,
    isLast,
    goTo,
    next,
    back,
  } = useOnboardingPager<Slide>(SLIDES.length, finish);

  const getItemLayout = useMemo(
    () => (_: ArrayLike<Slide> | null | undefined, index: number) => ({
      length: slideWidth,
      offset: slideWidth * index,
      index,
    }),
    [slideWidth]
  );

  return (
    <ScreenLayout scrollable={false} padded={false} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <ThemedText type="caption" themeColor="textMuted">
          {`${currentIndex + 1} / ${SLIDES.length}`}
        </ThemedText>
        {!isLast ? (
          <Button label={ONBOARDING_LABELS.skip} variant="ghost" size="sm" onPress={finish} />
        ) : null}
      </View>

      <View style={styles.pager} onLayout={onPagerLayout}>
        <Animated.FlatList
          ref={listRef}
          data={SLIDES}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={styles.listContent}
          getItemLayout={getItemLayout}
          renderItem={({ item, index }) => (
            <OnboardingSlide step={item} width={slideWidth} isActive={index === currentIndex} />
          )}
        />
      </View>

      <View style={styles.footer}>
        <AnimatedStepIndicator
          total={SLIDES.length}
          index={currentIndex}
          progress={progress}
          onSelect={goTo}
        />
        <View style={styles.actions}>
          {!isFirst ? (
            <Button
              label={ONBOARDING_LABELS.back}
              variant="secondary"
              size="lg"
              onPress={back}
              style={styles.backAction}
            />
          ) : null}
          <Button
            label={isLast ? ONBOARDING_LABELS.finish : ONBOARDING_LABELS.next}
            variant="primary"
            size="lg"
            onPress={next}
            style={styles.primaryAction}
          />
        </View>
      </View>
    </ScreenLayout>
  );
}
