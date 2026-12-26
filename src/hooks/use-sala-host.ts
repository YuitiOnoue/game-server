import { useSyncExternalStore } from 'react';

import { salaHost, type EstadoSalaHost } from '@/utils/sala-host';

/** Estado da sala online do host (RF-14), atualizado a cada mudança. */
export function useSalaHost(): EstadoSalaHost {
  return useSyncExternalStore(salaHost.subscribe, salaHost.getSnapshot, salaHost.getSnapshot);
}

/** Código da sala aberta desta sessão. `null` sem ela ou com a sala de outra sessão. */
export function useCodigoDaSala(sessionId: number): string | null {
  const sala = useSalaHost();
  return sala.fase === 'aberta' && sala.sessionId === sessionId ? sala.codigo : null;
}
