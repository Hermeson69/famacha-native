import { StyleSheet } from 'react-native';
import type { AppTheme } from 'tempest-react-native-sdk';

import { FIXED_COLORS } from '@/styles';

const CONTROL_BUTTON_SIZE = 40;
const CAPTURE_BUTTON_SIZE = 76;
const CAPTURE_INNER_SIZE = 60;
const FRAME_MAX_SIZE = 360;
const FRAME_RATIO = 0.7;
const FRAME_BORDER_WIDTH = 3;
const FRAME_BORDER_RADIUS = 24;
const MASK_UNDERLAP_PX = 1;

function withAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Computes the central square viewfinder side length from the viewport size. */
export function getCameraFrameSize(width: number, height: number): number {
  return Math.min(width * FRAME_RATIO, height * FRAME_RATIO, FRAME_MAX_SIZE);
}

/** Computes the single rounded-cutout mask dimensions aligned under the frame border. */
export function getCameraMaskLayout(width: number, height: number, frameSize: number) {
  const borderWidth = Math.max(width, height);
  const side = frameSize - MASK_UNDERLAP_PX * 2 + borderWidth * 2;
  const radius = borderWidth + FRAME_BORDER_RADIUS - MASK_UNDERLAP_PX;
  return { borderWidth, side, radius };
}

/** Styles for the full-screen camera viewfinder, overlays and controls. */
export function createStyles(theme: AppTheme) {
  return StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: FIXED_COLORS.scrim,
    },
    camera: {
      flex: 1,
      width: '100%',
      borderWidth: 0,
      borderRadius: 0,
      backgroundColor: FIXED_COLORS.scrim,
    },
    maskOverlay: {
      ...StyleSheet.absoluteFill,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    maskScrim: {
      position: 'absolute',
      backgroundColor: 'transparent',
      borderColor: FIXED_COLORS.scrim,
      opacity: 0.55,
    },
    frame: {
      borderWidth: FRAME_BORDER_WIDTH,
      borderRadius: FRAME_BORDER_RADIUS,
      borderColor: theme.colors.accent,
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
      backgroundColor: withAlpha(FIXED_COLORS.onBrand, 0.95),
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: FIXED_COLORS.scrim,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.45,
      shadowRadius: 24,
      elevation: 8,
    },
    captureButtonDisabled: {
      backgroundColor: withAlpha(FIXED_COLORS.onBrand, 0.4),
    },
    captureButtonPressed: {
      transform: [{ scale: 0.94 }],
    },
    captureInner: {
      width: CAPTURE_INNER_SIZE,
      height: CAPTURE_INNER_SIZE,
      borderRadius: CAPTURE_INNER_SIZE / 2,
      backgroundColor: FIXED_COLORS.onBrand,
      borderWidth: 4,
      borderColor: FIXED_COLORS.scrim,
    },
    mountErrorContainer: {
      flex: 1,
      width: '100%',
      backgroundColor: theme.colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 24,
    },
  });
}
