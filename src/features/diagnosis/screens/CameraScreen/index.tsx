import { CameraOffIcon } from '@solar-icons/react-native/linear/camera-off';
import { CloseIcon } from '@solar-icons/react-native/linear/close';
import { FlashlightOffIcon } from '@solar-icons/react-native/linear/flashlight-off';
import { FlashlightOnIcon } from '@solar-icons/react-native/linear/flashlight-on';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStyles, useTheme } from 'tempest-react-native-sdk';
import {
  CameraCaptureError,
  CameraPreview,
  type CameraPreviewHandle,
} from 'tempest-react-native-sdk/camera';
import { PermissionPage, usePermissionStatus } from 'tempest-react-native-sdk/screens';
import { ErrorState, useToast } from 'tempest-react-native-sdk/ui';

import { routes } from '@/core/constants';
import { useIsAppActive } from '@/shared/hooks/useIsAppActive';
import { FIXED_COLORS } from '@/styles';

import { CAMERA_TEXTS } from '../../data';
import { putPhotoHandoff } from '../../photoHandoff';
import { createStyles, getCameraFrameSize, getCameraMaskLayout } from './styles.module';

const CAPTURE_QUALITY = 0.92;
const TOP_CONTROL_MARGIN = 16;
const CAPTURE_BOTTOM_MARGIN = 32;

/**
 * Full-screen rear camera screen for capturing ocular mucosa photos.
 *
 * Wraps the SDK `CameraPreview` inside `PermissionPage`, pauses the preview
 * when unfocused via `active`, guards against double-taps with a ref, maps
 * `CameraCaptureError` codes to feedback or retry state, and stores the
 * captured photo in memory before replacing to `/result`.
 *
 * The preview mounts only while the app is active: SDK 0.3.0 misses an
 * `AppState` change between its render and its subscription, so mounting it as
 * the permission dialog closes left it stuck on "Câmera pausada".
 */
export function CameraScreen() {
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isFocused = useIsFocused();
  const isAppActive = useIsAppActive();
  const { status, canAskAgain } = usePermissionStatus('camera');

  const cameraRef = useRef<CameraPreviewHandle | null>(null);
  const capturingRef = useRef(false);
  const captureSeqRef = useRef(0);
  const mountedRef = useRef(true);
  const focusedRef = useRef(isFocused);
  const closedRef = useRef(false);

  const [prevFocused, setPrevFocused] = useState(isFocused);
  const [isCapturing, setIsCapturing] = useState(false);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [mountError, setMountError] = useState(false);
  const [cameraKey, setCameraKey] = useState(0);

  if (isFocused !== prevFocused) {
    setPrevFocused(isFocused);
    if (!isFocused) {
      setIsCapturing(false);
    }
  }

  const isBlocked = status === 'denied' && !canAskAgain;
  const frameSize = getCameraFrameSize(width, height);
  const maskLayout = getCameraMaskLayout(width, height, frameSize);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      captureSeqRef.current += 1;
    };
  }, []);

  useEffect(() => {
    focusedRef.current = isFocused;
    if (isFocused) {
      closedRef.current = false;
      return;
    }
    capturingRef.current = false;
    captureSeqRef.current += 1;
  }, [isFocused]);

  const handleClose = useCallback(() => {
    closedRef.current = true;
    capturingRef.current = false;
    captureSeqRef.current += 1;
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace(routes.home);
  }, []);

  const handleToggleTorch = useCallback(() => {
    setTorchEnabled((prev) => !prev);
  }, []);

  const handleRetryMount = useCallback(() => {
    setMountError(false);
    setCameraKey((prev) => prev + 1);
  }, []);

  const handleCapture = useCallback(async () => {
    if (capturingRef.current || !cameraRef.current) {
      return;
    }

    capturingRef.current = true;
    setIsCapturing(true);
    const captureSeq = ++captureSeqRef.current;
    const isCaptureActive = () =>
      mountedRef.current &&
      focusedRef.current &&
      !closedRef.current &&
      captureSeqRef.current === captureSeq;

    try {
      const photo = await cameraRef.current.takePicture({ quality: CAPTURE_QUALITY });
      if (!isCaptureActive()) {
        return;
      }
      if (!photo?.uri) {
        throw new Error('Captured photo is missing URI');
      }

      putPhotoHandoff({
        source: 'camera',
        photos: [{ uri: photo.uri, width: photo.width, height: photo.height }],
      });
      router.replace(routes.result);
    } catch (error) {
      if (!isCaptureActive()) {
        return;
      }
      capturingRef.current = false;
      setIsCapturing(false);
      if (error instanceof CameraCaptureError) {
        if (error.code === 'not-ready') {
          toast.info(CAMERA_TEXTS.notReady);
          return;
        }
        if (error.code === 'unavailable') {
          setMountError(true);
          return;
        }
      }
      toast.error(CAMERA_TEXTS.captureError);
    }
  }, [toast]);

  const mountErrorView = (
    <View style={styles.mountErrorContainer}>
      <ErrorState
        icon={<CameraOffIcon size={32} color={theme.colors.danger} />}
        title={CAMERA_TEXTS.mountErrorTitle}
        description={CAMERA_TEXTS.mountErrorDescription}
        retryLabel={CAMERA_TEXTS.retryLabel}
        onRetry={handleRetryMount}
      />
    </View>
  );

  return (
    <View style={styles.page}>
      <PermissionPage
        permission="camera"
        rationale={isBlocked ? undefined : CAMERA_TEXTS.permissionRationale}>
        {mountError ? (
          mountErrorView
        ) : !isAppActive ? null : (
          <CameraPreview
            key={cameraKey}
            ref={cameraRef}
            active={isFocused}
            facing="back"
            enableTorch={torchEnabled}
            fallback={mountErrorView}
            style={styles.camera}
            overlay={
              <>
                <View pointerEvents="none" style={styles.maskOverlay}>
                  <View
                    pointerEvents="none"
                    style={[
                      styles.maskScrim,
                      {
                        width: maskLayout.side,
                        height: maskLayout.side,
                        borderWidth: maskLayout.borderWidth,
                        borderRadius: maskLayout.radius,
                      },
                    ]}
                  />
                  <View style={[styles.frame, { width: frameSize, height: frameSize }]} />
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    torchEnabled ? CAMERA_TEXTS.torchOffLabel : CAMERA_TEXTS.torchOnLabel
                  }
                  hitSlop={4}
                  onPress={handleToggleTorch}
                  style={({ pressed }) => [
                    styles.topControl,
                    {
                      top: insets.top + TOP_CONTROL_MARGIN,
                      right: insets.right + TOP_CONTROL_MARGIN,
                    },
                    torchEnabled && styles.torchActive,
                    pressed && styles.controlPressed,
                  ]}>
                  <View pointerEvents="none" style={styles.controlBackdrop} />
                  {torchEnabled ? (
                    <FlashlightOnIcon size={20} color={FIXED_COLORS.onBrand} />
                  ) : (
                    <FlashlightOffIcon size={20} color={FIXED_COLORS.onBrand} />
                  )}
                </Pressable>

                <View
                  style={[
                    styles.captureWrapper,
                    { bottom: insets.bottom + CAPTURE_BOTTOM_MARGIN },
                  ]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={CAMERA_TEXTS.captureLabel}
                    disabled={isCapturing}
                    onPress={() => {
                      void handleCapture();
                    }}
                    style={({ pressed }) => [
                      styles.captureButton,
                      isCapturing && styles.captureButtonDisabled,
                      pressed && !isCapturing && styles.captureButtonPressed,
                    ]}>
                    <View style={styles.captureInner} />
                  </Pressable>
                </View>
              </>
            }
          />
        )}
      </PermissionPage>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={CAMERA_TEXTS.closeLabel}
        hitSlop={4}
        onPress={handleClose}
        style={({ pressed }) => [
          styles.topControl,
          {
            top: insets.top + TOP_CONTROL_MARGIN,
            left: insets.left + TOP_CONTROL_MARGIN,
          },
          pressed && styles.controlPressed,
        ]}>
        <View pointerEvents="none" style={styles.controlBackdrop} />
        <CloseIcon size={20} color={FIXED_COLORS.onBrand} />
      </Pressable>
    </View>
  );
}
