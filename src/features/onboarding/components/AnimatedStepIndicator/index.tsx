import { Pressable, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  type SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';
import { useStyles, useTheme } from 'tempest-react-native-sdk';

import { createStyles, DOT_ACTIVE_WIDTH, DOT_SIZE } from './styles.module';

export type AnimatedStepIndicatorProps = {
  total: number;
  index: number;
  progress: SharedValue<number>;
  onSelect: (index: number) => void;
};

/**
 * Page dots driven by the scroll position: while swiping, the active pill
 * shrinks back into a dot as the next one stretches and takes the accent
 * colour, so the indicator reads as one pill travelling between pages.
 */
export function AnimatedStepIndicator({
  total,
  index,
  progress,
  onSelect,
}: AnimatedStepIndicatorProps) {
  const styles = useStyles(createStyles);

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`Passo ${index + 1} de ${total}`}
      accessibilityValue={{ min: 1, max: total, now: index + 1 }}
      style={styles.container}>
      {Array.from({ length: total }, (_, dotIndex) => (
        <Pressable
          key={dotIndex}
          accessibilityRole="button"
          accessibilityLabel={`Ir para o passo ${dotIndex + 1}`}
          accessibilityState={{ selected: dotIndex === index }}
          hitSlop={8}
          onPress={() => onSelect(dotIndex)}>
          <Dot index={dotIndex} progress={progress} />
        </Pressable>
      ))}
    </View>
  );
}

function Dot({ index, progress }: { index: number; progress: SharedValue<number> }) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const inactive = theme.colors.border;
  const active = theme.colors.accent;

  const animatedStyle = useAnimatedStyle(() => {
    const range = [index - 1, index, index + 1];
    return {
      width: interpolate(
        progress.get(),
        range,
        [DOT_SIZE, DOT_ACTIVE_WIDTH, DOT_SIZE],
        Extrapolation.CLAMP
      ),
      backgroundColor: interpolateColor(progress.get(), range, [inactive, active, inactive]),
    };
  });

  return <Animated.View style={[styles.dot, animatedStyle]} />;
}
