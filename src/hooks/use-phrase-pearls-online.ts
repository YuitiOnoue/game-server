import { useEffect } from 'react';

import { fitPearlsView, type PearlsView } from '@/domain/online/adivinhe-a-frase';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';

const PEARLS_KEY = 'adivinhe-a-frase-perolas';

/**
 * FRA-05.1: enquanto o host está em "Pérolas da partida" depois de encerrar, os convidados
 * veem a mesma tela. Quando ele sai, voltam para "Aguardando o anfitrião". `null` não mostra nada.
 */
export function usePhrasePearlsOnline(sessionId: number, view: PearlsView | null) {
  const sala = useSalaHost();
  const open = sala.fase === 'aberta' && sala.sessionId === sessionId;
  const payload = view && JSON.stringify(fitPearlsView(view));

  useEffect(() => {
    if (!open || payload === null) return;
    const tela = JSON.parse(payload) as PearlsView;
    salaHost.definirJogo(
      sessionId,
      { prioritario: true, telaDe: () => tela, aoReceber: () => {} },
      PEARLS_KEY,
    );
    return () => salaHost.definirJogo(sessionId, null, PEARLS_KEY);
  }, [open, payload, sessionId]);
}
