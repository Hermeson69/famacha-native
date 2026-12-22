import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FIXED_COLORS } from '@/styles';

const CONTROL_BUTTON_SIZE = 40;
const CAPTURE_BUTTON_SIZE = 76;
const CAPTURE_INNER_SIZE = 60;
const FRAME_MAX_SIZE = 360;
const FRAME_RATIO = 0.7;

/** Computes the central square viewfinder side length from the viewport size. */
export function getCameraFrameSize(width: number, height: number): number {
  return Math.min(width * FRAME_RATIO, height * FRAME_RATIO, FRAME_MAX_SIZE);
}

/** Styles for the full-screen camera viewfinder, overlays and controls. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: FIXED_COLORS.scrim,
    },
    cameraContainer: {
      flex: 1,
      backgroundColor: FIXED_COLORS.scrim,
    },
    camera: {
      ...StyleSheet.absoluteFill,
    },
    maskOverlay: {
      ...StyleSheet.absoluteFill,
    },
    maskRow: {
      flexDirection: 'row',
    },
    maskScrim: {
      flex: 1,
      backgroundColor: FIXED_COLORS.scrim,
      opacity: 0.55,
    },
    frame: {
      borderWidth: 3,
      borderRadius: 24,
      borderColor: FIXED_COLORS.onBrand,
    },
    topControl: {
      position: 'absolute',
      width: CONTROL_BUTTON_SIZE,
      height: CONTROL_BUTTON_SIZE,
      borderRadius: CONTROL_BUTTON_SIZE / 2,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 10,
    },
    controlBackdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: FIXED_COLORS.scrim,
      opacity: 0.55,
    },
    controlPressed: {
      opacity: 0.75,
    },
    torchActive: {
      borderWidth: 1.5,
      borderColor: FIXED_COLORS.onBrand,
    },
    captureWrapper: {
      position: 'absolute',
      left: 0,
      right: 0,
      alignItems: 'center',
    },
    captureButton: {
      width: CAPTURE_BUTTON_SIZE,
      height: CAPTURE_BUTTON_SIZE,
      borderRadius: CAPTURE_BUTTON_SIZE / 2,
      borderWidth: 4,
      borderColor: FIXED_COLORS.onBrand,
      alignItems: 'center',
      justifyContent: 'center',
    },
    captureButtonDisabled: {
      opacity: 0.45,
    },
    captureButtonPressed: {
      transform: [{ scale: 0.94 }],
    },
    captureInner: {
      width: CAPTURE_INNER_SIZE,
      height: CAPTURE_INNER_SIZE,
      borderRadius: CAPTURE_INNER_SIZE / 2,
      backgroundColor: FIXED_COLORS.onBrand,
    },
    mountErrorContainer: {
      flex: 1,
      backgroundColor: theme.colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
    },
  });
}
