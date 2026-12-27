import { useEffect } from 'react';
import { useToast } from 'tempest-react-native-sdk/ui';

import { onSessionExpired } from '@/core/auth';

const SESSION_EXPIRED_MESSAGE = 'Sua sessão expirou. Entre novamente para continuar.';

/**
 * Listens for involuntary session expiry at the app root and announces it once
 * via an info toast.
 */
export function SessionExpiredNotice() {
  const toast = useToast();

  useEffect(() => {
    return onSessionExpired(() => {
      toast.info(SESSION_EXPIRED_MESSAGE);
    });
  }, [toast]);

  return null;
}
