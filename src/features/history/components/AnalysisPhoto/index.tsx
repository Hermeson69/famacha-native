import { Image, type ImageErrorEventData, type ImageProps } from 'expo-image';
import { useState, type ReactNode } from 'react';

type AnalysisPhotoProps = {
  uri: string | null;
  style: ImageProps['style'];
  fallback: ReactNode;
};

/**
 * Renders an analysis photo via `expo-image`, falling back to `fallback`
 * when the URI is null or fails to load.
 */
export function AnalysisPhoto({ uri, style, fallback }: AnalysisPhotoProps) {
  const [failedUri, setFailedUri] = useState<string | null>(null);

  if (!uri || failedUri === uri) {
    return <>{fallback}</>;
  }

  const handleError = (event: ImageErrorEventData) => {
    setFailedUri(uri);
    if (__DEV__) {
      console.warn(`Failed to load analysis photo "${uri}": ${event.error}`);
    }
  };

  return (
    <Image
      source={{ uri }}
      style={style}
      contentFit="cover"
      onError={handleError}
    />
  );
}
