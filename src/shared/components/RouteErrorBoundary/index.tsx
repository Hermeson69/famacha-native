import { type ErrorBoundaryProps, router } from 'expo-router';
import { ErrorPage } from 'tempest-react-native-sdk/screens';

import { routes } from '@/core/constants';

/**
 * Shared route-level error boundary for Expo Router screens.
 * Shows technical error details only in `__DEV__`.
 */
export function RouteErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <ErrorPage
      error={error}
      onRetry={() => {
        void retry();
      }}
      onGoHome={() => router.replace(routes.home)}
      showDetails={__DEV__}
    />
  );
}
