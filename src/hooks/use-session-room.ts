import { useSalaHost } from '@/hooks/use-sala-host';

/** Sala online aberta por este aparelho para a sessão, ou `null`. */
export function useSessionRoom(sessionId: number) {
  const sala = useSalaHost();
  return sala.fase === 'aberta' && sala.sessionId === sessionId ? sala : null;
}
