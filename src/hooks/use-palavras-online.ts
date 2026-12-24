import { useEffect, useRef, useState } from 'react';

import type { TelaImpostor } from '@/domain/online/impostor';
import { doMomento } from '@/domain/online/jogada';
import { jogadoresVinculados } from '@/domain/online/lobby';
import type { TelaPalavrasEscrever } from '@/domain/online/palavras';
import type { TelaProibidaEscrever } from '@/domain/online/palavra-proibida';
import type { PlayerId } from '@/domain/teams';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';

const SEM_VINCULOS: PlayerId[] = [];

/**
 * Liga a tela que pede palavras (IMP-10.2, IMP-10.3, PRO-06.7, RF-08.12) à sala online: cada aparelho
 * conectado recebe `telaDe(jogador)` e o que ele manda chega em `aoReceber`. As funções podem
 * mudar a cada render; a sala sempre usa a mais nova. Devolve quem tem aparelho vinculado (vazio
 * sem sala aberta para a sessão).
 */
export function usePalavrasOnline(
  sessionId: number,
  telaDe: (jogador: PlayerId) => TelaImpostor | TelaPalavrasEscrever | TelaProibidaEscrever | null,
  aoReceber: (jogador: PlayerId, dados: unknown) => void,
  opcoes: {
    /** Falso na Partida offline (RF-14.16) ou com a sala em outro jogo (FRA-01.4): todos escrevem neste celular. */
    usarSala?: boolean;
    /** Passa na frente da partida que pediu as palavras (PRO-01.8). */
    prioritario?: boolean;
  } = {},
) {
  const { usarSala = true, prioritario = false } = opcoes;
  const sala = useSalaHost();
  const aberta = usarSala && sala.fase === 'aberta' && sala.sessionId === sessionId;
  const vinculados = aberta ? jogadoresVinculados(sala.lobby) : SEM_VINCULOS;
  // Cada vez que a tela abre é um pedido novo: uma palavra atrasada não vale para outra partida.
  const [momento] = useState(() => `palavras:${Date.now()}`);
  const atual = useRef({ telaDe, aoReceber });
  useEffect(() => {
    atual.current = { telaDe, aoReceber };
  });
  // Só manda de novo quando alguma tela muda (digitar no host não gasta mensagens da sala).
  const telas = JSON.stringify(vinculados.map(telaDe));

  useEffect(() => {
    if (!aberta) return;
    salaHost.definirJogo(
      sessionId,
      {
        prioritario,
        telaDe: (jogador) => {
          const tela = atual.current.telaDe(jogador);
          return tela && { ...tela, momento };
        },
        aoReceber: (jogador, dados) => {
          if (doMomento(dados, momento)) atual.current.aoReceber(jogador, dados);
        },
      },
      'palavras',
    );
  }, [aberta, momento, prioritario, sessionId, telas]);

  useEffect(() => () => salaHost.definirJogo(sessionId, null, 'palavras'), [sessionId]);

  return { vinculados, hostId: aberta ? sala.hostId : undefined };
}
