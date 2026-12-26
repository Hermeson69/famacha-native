import { Redirect } from 'expo-router';

import { routes } from '@/core/constants';
import { VisionLabScreen } from '@/features/diagnosis';

export { RouteErrorBoundary as ErrorBoundary } from '@/shared/components';

/** Only in development: the screen exists to test the vision engine on a phone. */
export default function VisionLabRoute() {
  return __DEV__ ? <VisionLabScreen /> : <Redirect href={routes.home} />;
}
