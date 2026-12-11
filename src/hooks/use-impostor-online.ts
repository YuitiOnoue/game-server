import { useEffect } from 'react';

import { applyImpostorOnline } from '@/db/impostor-repository';
import type { AppDatabase } from '@/db/types';
import type { ImpostorGame } from '@/domain/impostor';
import { lerAcaoImpostor, telaImpostor } from '@/domain/online/impostor';
import type { PlayerId } from '@/domain/teams';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';

/**
 * Liga a partida de Impostor em andamento à sala online (IMP-10): cada aparelho conectado recebe
 * a própria tela e as respostas viram jogadas salvas no host. Fica no menu da sessão, que segue
 * montado embaixo das outras telas, para valer em qualquer tela da sessão.
 */
export function useImpostorOnline(
  db: AppDatabase,
  sessionId: number,
  game: { id: number; state: ImpostorGame } | null,
  nameOf: (id: PlayerId) => string,
) {
  const sala = useSalaHost();
  const aberta = sala.fase === 'aberta' && sala.sessionId === sessionId;

  useEffect(() => {
    if (!aberta || !game) {
      salaHost.definirJogo(sessionId, null);
      return;
    }
    const { id, state } = game;
    salaHost.definirJogo(sessionId, {
      telaDe: (jogador) => telaImpostor(state, jogador, nameOf),
      aoReceber: (jogador, dados) => {
        const acao = lerAcaoImpostor(dados);
        if (acao) applyImpostorOnline(db, id, jogador, acao);
      },
    });
  }, [aberta, db, game, nameOf, sessionId]);

  // Saindo da sessão, os aparelhos voltam para a espera.
  useEffect(() => () => salaHost.definirJogo(sessionId, null), [sessionId]);
}
