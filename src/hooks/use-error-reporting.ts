import { useSyncExternalStore } from 'react';

import { isErrorReportingEnabled, subscribeErrorReporting } from '@/utils/error-reporter';

/** O envio automático de erros está ligado neste aparelho? (RNF-13) */
export function useErrorReportingEnabled(): boolean {
  return useSyncExternalStore(subscribeErrorReporting, isErrorReportingEnabled, () => true);
}
