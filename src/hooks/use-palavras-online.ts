import { useEffect, useRef } from 'react';

import type { TelaImpostor } from '@/domain/online/impostor';
import { jogadoresConectados } from '@/domain/online/lobby';
import type { PlayerId } from '@/domain/teams';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';

const SEM_CONECTADOS: PlayerId[] = [];

/**
 * Liga a tela que pede palavras do Impostor à sala online (IMP-10.2, IMP-10.3): cada aparelho
 * conectado recebe `telaDe(jogador)` e o que ele manda chega em `aoReceber`. As funções podem
 * mudar a cada render; a sala sempre usa a mais nova. Devolve quem está conectado agora (vazio
 * sem sala aberta para a sessão).
 */
export function usePalavrasOnline(
  sessionId: number,
  telaDe: (jogador: PlayerId) => TelaImpostor | null,
  aoReceber: (jogador: PlayerId, dados: unknown) => void,
) {
  const sala = useSalaHost();
  const aberta = sala.fase === 'aberta' && sala.sessionId === sessionId;
  const conectados = aberta ? jogadoresConectados(sala.lobby) : SEM_CONECTADOS;
  const atual = useRef({ telaDe, aoReceber });
  useEffect(() => {
    atual.current = { telaDe, aoReceber };
  });
  // Só manda de novo quando alguma tela muda (digitar no host não gasta mensagens da sala).
  const telas = JSON.stringify(conectados.map(telaDe));

  useEffect(() => {
    if (!aberta) return;
    salaHost.definirJogo(
      sessionId,
      {
        telaDe: (jogador) => atual.current.telaDe(jogador),
        aoReceber: (jogador, dados) => atual.current.aoReceber(jogador, dados),
      },
      'palavras',
    );
  }, [aberta, sessionId, telas]);

  useEffect(() => () => salaHost.definirJogo(sessionId, null, 'palavras'), [sessionId]);

  return { conectados, hostId: aberta ? sala.hostId : undefined };
}
