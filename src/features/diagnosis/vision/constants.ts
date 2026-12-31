/** Limits of the FAMACHA pipeline (originally ported from the PWA `core/constants/pipeline.ts`). */
/** Input size of the current detector (320x320). */
export const MIN_SOURCE_SIDE = 320;
/** Below this largest side, analysis runs with a low-resolution warning. */
export const RELIABLE_SOURCE_SIDE = 640;
export const DETECT_MAX_SIDE = 1280;
export const MIN_LUMINANCE = 70;
export const DETECTION_MIN_CONFIDENCE = 0.5;
export const CROP_TARGET_WIDTH = 448;
export const JPEG_QUALITY = 0.92;
export const LOW_MEMORY_DEVICE_GB = 4;
