import { GalleryIcon } from '@solar-icons/react-native/linear/gallery';
import { Image } from 'expo-image';
import type { ImagePickerAsset } from 'expo-image-picker';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import { AppBar, Button, EmptyState, ThemedText, useToast } from 'tempest-react-native-sdk/ui';

import { routes } from '@/core/constants';
import { useGalleryPicker } from '@/shared/hooks/useGalleryPicker';

import { RESULT_TEXTS } from '../../data';
import {
  clearPhotoHandoff,
  peekPhotoHandoff,
  type Photo,
  type PhotoHandoff,
  putPhotoHandoff,
} from '../../photoHandoff';
import { createStyles } from './styles.module';

const FOOTER_HORIZONTAL_PADDING = 20;
const FOOTER_BOTTOM_MIN_PADDING = 16;

/**
 * Photo preview screen for both camera captures and gallery selections.
 *
 * Reads the pending in-memory handoff once on mount, clears it on unmount,
 * and allows retaking from the same origin or proceeding to analysis.
 */
export function ResultScreen() {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();

  const [handoff, setHandoff] = useState<PhotoHandoff | null>(() => peekPhotoHandoff());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [pagerWidth, setPagerWidth] = useState(windowWidth);
  const listRef = useRef<FlatList<Photo>>(null);

  useEffect(() => {
    return () => {
      clearPhotoHandoff();
    };
  }, []);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace(routes.home);
  }, []);

  const handleGalleryPick = useCallback((assets: ImagePickerAsset[]) => {
    const nextPhotos: Photo[] = assets.map(({ uri, width, height }) => ({
      uri,
      width,
      height,
    }));
    const nextHandoff: PhotoHandoff = { source: 'gallery', photos: nextPhotos };
    putPhotoHandoff(nextHandoff);
    setHandoff(nextHandoff);
    setCurrentIndex(0);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, []);

  const openGallery = useGalleryPicker(handleGalleryPick);

  const handleRetake = useCallback(() => {
    if (handoff?.source === 'camera') {
      router.replace(routes.camera);
      return;
    }
    void openGallery();
  }, [handoff?.source, openGallery]);

  const handleUsePhotos = useCallback(() => {
    toast.info(RESULT_TEXTS.analysisPending);
  }, [toast]);

  const handlePagerLayout = useCallback((event: LayoutChangeEvent) => {
    const measuredWidth = event.nativeEvent.layout.width;
    if (measuredWidth > 0) {
      setPagerWidth(measuredWidth);
    }
  }, []);

  const photos = handoff?.photos ?? [];

  const handleMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (pagerWidth <= 0 || photos.length === 0) return;
      const nextIndex = Math.round(event.nativeEvent.contentOffset.x / pagerWidth);
      const clamped = Math.max(0, Math.min(nextIndex, photos.length - 1));
      setCurrentIndex(clamped);
    },
    [pagerWidth, photos.length]
  );

  const getItemLayout = useMemo(
    () => (_: ArrayLike<Photo> | null | undefined, index: number) => ({
      length: pagerWidth,
      offset: pagerWidth * index,
      index,
    }),
    [pagerWidth]
  );

  return (
    <View style={styles.page}>
      <AppBar title={RESULT_TEXTS.appBarTitle} showBack onBack={handleBack} />

      {photos.length === 0 ? (
        <View style={styles.emptyContainer}>
          <EmptyState
            icon={<GalleryIcon size={32} color={theme.colors.accent} />}
            title={RESULT_TEXTS.emptyTitle}
            actionLabel={RESULT_TEXTS.emptyActionLabel}
            onAction={() => router.replace(routes.home)}
          />
        </View>
      ) : (
        <>
          <View style={styles.pager} onLayout={handlePagerLayout}>
            <FlatList
              ref={listRef}
              data={photos}
              keyExtractor={(item, index) => `${item.uri}-${index}`}
              horizontal
              pagingEnabled
              bounces={false}
              showsHorizontalScrollIndicator={false}
              getItemLayout={getItemLayout}
              onMomentumScrollEnd={handleMomentumScrollEnd}
              renderItem={({ item }) => (
                <View style={[styles.slide, { width: pagerWidth }]}>
                  <Image
                    source={{ uri: item.uri }}
                    style={styles.photo}
                    contentFit="contain"
                  />
                </View>
              )}
            />

            {photos.length > 1 ? (
              <View style={styles.counterWrapper}>
                <ThemedText style={styles.counterText}>
                  {RESULT_TEXTS.counter(currentIndex + 1, photos.length)}
                </ThemedText>
              </View>
            ) : null}
          </View>

          <View
            style={[
              styles.footer,
              {
                paddingBottom: Math.max(insets.bottom, FOOTER_BOTTOM_MIN_PADDING),
                paddingLeft: Math.max(insets.left, FOOTER_HORIZONTAL_PADDING),
                paddingRight: Math.max(insets.right, FOOTER_HORIZONTAL_PADDING),
              },
            ]}>
            <Button
              label={RESULT_TEXTS.retakeLabel}
              variant="secondary"
              size="lg"
              onPress={handleRetake}
              style={styles.actionButton}
            />
            <Button
              label={RESULT_TEXTS.confirmLabel(photos.length)}
              variant="primary"
              size="lg"
              onPress={handleUsePhotos}
              style={styles.actionButton}
            />
          </View>
        </>
      )}
    </View>
  );
}
