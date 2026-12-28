import * as ImagePicker from 'expo-image-picker';
import { useCallback } from 'react';

/**
 * Opens the system gallery for one or more images, the native counterpart of
 * the PWA `GalleryPickerButton` (`<input type="file" accept="image/*" multiple>`).
 * The system photo picker needs no permission prompt.
 */
export function useGalleryPicker(onPick: (assets: ImagePicker.ImagePickerAsset[]) => void) {
  return useCallback(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 1,
    });
    if (!result.canceled && result.assets.length > 0) onPick(result.assets);
  }, [onPick]);
}
