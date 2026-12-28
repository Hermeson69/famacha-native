import { CameraIcon } from '@solar-icons/react-native/linear/camera';
import { FlaskIcon } from '@solar-icons/react-native/linear/flask';
import { GalleryIcon } from '@solar-icons/react-native/linear/gallery';
import { QuestionCircleIcon } from '@solar-icons/react-native/linear/question-circle';
import type { ImagePickerAsset } from 'expo-image-picker';
import { router } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useStyles, useTheme, useUserPreferences } from 'tempest-react-native-sdk';
import { AppBar, ThemedText } from 'tempest-react-native-sdk/ui';

import { routes } from '@/core/constants';
import { putPhotoHandoff } from '@/features/diagnosis';
import { useGalleryPicker } from '@/shared/hooks/useGalleryPicker';

import { ActionCard } from '../../components/ActionCard';
import { HOME_TEXTS } from '../../data';
import { createStyles, DESKTOP_MIN_WIDTH } from './styles.module';

/**
 * App home, ported 1:1 from the PWA `HomePage`: centred app bar with the help
 * action, the hero (demo pill, title, AI badge, copy) and the two capture
 * cards.
 *
 * - Ajuda reopens the onboarding, which replaced the PWA's `/info`.
 * - Câmera navigates to `/camera`.
 * - Galeria opens the system picker (multiple images) and pushes `/result`.
 */
export function HomeScreen() {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { resetOnboarding } = useUserPreferences();
  const { width } = useWindowDimensions();
  const isDesktop = width >= DESKTOP_MIN_WIDTH;

  const onGalleryPick = useCallback((assets: ImagePickerAsset[]) => {
    putPhotoHandoff({
      source: 'gallery',
      photos: assets.map(({ uri, width: photoWidth, height: photoHeight }) => ({
        uri,
        width: photoWidth,
        height: photoHeight,
      })),
    });
    router.push(routes.result);
  }, []);
  const openGallery = useGalleryPicker(onGalleryPick);

  return (
    <View style={styles.page}>
      <AppBar
        title={HOME_TEXTS.appBarTitle}
        centered
        actions={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={HOME_TEXTS.helpLabel}
            hitSlop={4}
            onPress={() => {
              void resetOnboarding();
            }}
            style={({ pressed }) => [styles.helpButton, pressed && styles.helpButtonPressed]}>
            <QuestionCircleIcon size={22} color={theme.colors.text} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={[styles.column, isDesktop && styles.columnDesktop]}>
          <View style={[styles.hero, isDesktop && styles.heroDesktop]}>
            <View style={styles.demoPill}>
              <FlaskIcon size={14} color={styles.demoPillText.color} />
              <ThemedText style={styles.demoPillText}>{HOME_TEXTS.demoPill}</ThemedText>
            </View>
            <ThemedText accessibilityRole="header" style={styles.heroTitle}>
              {HOME_TEXTS.heroTitle}
            </ThemedText>
            <View style={styles.heroBadge}>
              <ThemedText style={styles.heroBadgeText}>{HOME_TEXTS.heroBadge}</ThemedText>
            </View>
            <ThemedText style={styles.heroCopy}>{HOME_TEXTS.heroCopy}</ThemedText>
          </View>

          <View style={styles.actions}>
            <ActionCard
              icon={CameraIcon}
              title={HOME_TEXTS.camera.title}
              subtitle={HOME_TEXTS.camera.subtitle}
              onPress={() => router.push(routes.camera)}
            />
            <ActionCard
              icon={GalleryIcon}
              title={HOME_TEXTS.gallery.title}
              subtitle={HOME_TEXTS.gallery.subtitle}
              onPress={() => {
                void openGallery();
              }}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
