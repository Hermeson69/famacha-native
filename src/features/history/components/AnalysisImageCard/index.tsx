import { GalleryIcon } from '@solar-icons/react-native/linear/gallery';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { ThemedText } from 'tempest-react-native-sdk/ui';

import { DETAIL_TEXTS } from '../../data';
import { createStyles } from './styles.module';

type ImageView = 'original' | 'crop';

const IMAGE_VIEW_OPTIONS: readonly { value: ImageView; label: string }[] = [
  { value: 'original', label: DETAIL_TEXTS.originalLabel },
  { value: 'crop', label: DETAIL_TEXTS.cropLabel },
];

type AnalysisImageCardProps = {
  originalUri: string | null;
  cropUri: string | null;
};

/** Photo of an analysis, with a toggle between the original and the mucosa crop. */
export function AnalysisImageCard({ originalUri, cropUri }: AnalysisImageCardProps) {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const [view, setView] = useState<ImageView>('original');
  const activeImageUri = view === 'original' ? originalUri : cropUri;

  return (
    <View style={styles.card}>
      <View style={styles.imageWrap}>
        {activeImageUri ? (
          <Image
            source={{ uri: activeImageUri }}
            style={styles.image}
            contentFit="cover"
          />
        ) : (
          <View style={styles.imagePlaceholder}>
            <GalleryIcon size={32} color={theme.colors.textMuted} />
            <ThemedText style={styles.imagePlaceholderText}>
              {DETAIL_TEXTS.noImageLabel}
            </ThemedText>
          </View>
        )}
      </View>

      <View style={styles.imageToolbar}>
        <ThemedText style={styles.imageLabel}>
          {DETAIL_TEXTS.imageViewLabel}
        </ThemedText>
        <View
          accessibilityRole="tablist"
          accessibilityLabel={DETAIL_TEXTS.imageViewLabel}
          style={styles.toggleTrack}>
          {IMAGE_VIEW_OPTIONS.map((option) => {
            const active = option.value === view;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="tab"
                accessibilityLabel={option.label}
                accessibilityState={{ selected: active }}
                onPress={() => setView(option.value)}
                style={[
                  styles.toggleOption,
                  active && styles.toggleOptionActive,
                ]}>
                <ThemedText
                  style={[
                    styles.toggleLabel,
                    active && styles.toggleLabelActive,
                  ]}>
                  {option.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}
