import Constants from 'expo-constants';
import { Platform } from 'react-native';

export const APP_NAME = 'FAMACHApp';
export const APP_VERSION = Constants.expoConfig?.version ?? '';
export const MAX_CONTENT_WIDTH = 800;
/** Room the floating pill tab bar of the SDK `AppTabs` takes over the content. */
export const BOTTOM_TAB_INSET = Platform.select({ ios: 88, android: 96, default: 0 });
