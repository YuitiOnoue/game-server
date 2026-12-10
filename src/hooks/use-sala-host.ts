import { useSyncExternalStore } from 'react';

import { salaHost, type EstadoSalaHost } from '@/utils/sala-host';

/** Estado da sala online do host (RF-14), atualizado a cada mudança. */
export function useSalaHost(): EstadoSalaHost {
  return useSyncExternalStore(salaHost.subscribe, salaHost.getSnapshot, salaHost.getSnapshot);
}
