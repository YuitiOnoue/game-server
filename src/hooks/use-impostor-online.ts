import { useEffect, useSyncExternalStore } from 'react';

import { applyImpostorOnline } from '@/db/impostor-repository';
import type { AppDatabase } from '@/db/types';
import type { ImpostorGame } from '@/domain/impostor';
import { lerAcaoImpostor, telaImpostor, timerDaRodada } from '@/domain/online/impostor';
import type { PlayerId } from '@/domain/teams';
import { useLatest } from '@/hooks/use-app-lifecycle';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';
import { timerImpostor } from '@/utils/timer-impostor';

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
  const timer = useSyncExternalStore(
    timerImpostor.subscribe,
    timerImpostor.getSnapshot,
    timerImpostor.getSnapshot,
  );
  // IMP-10.6: só o timer da rodada atual desta partida.
  const estadoTimer =
    game && timer?.gameId === game.id && timer.round === game.state.round ? timer.estado : null;

  useEffect(() => {
    if (!aberta || !game) {
      salaHost.definirJogo(sessionId, null);
      return;
    }
    const { id, state } = game;
    salaHost.definirJogo(sessionId, {
      telaDe: (jogador) =>
        telaImpostor(state, jogador, nameOf, timerDaRodada(state, estadoTimer, Date.now())),
      aoReceber: (jogador, dados) => {
        const acao = lerAcaoImpostor(dados);
        if (acao) applyImpostorOnline(db, id, jogador, acao);
      },
    });
  }, [aberta, db, estadoTimer, game, nameOf, sessionId]);

  // Saindo da sessão, os aparelhos voltam para a espera.
  useEffect(() => () => salaHost.definirJogo(sessionId, null), [sessionId]);
}

const RESULTADO = 'impostor-resultado';

/**
 * IMP-10.7: resultado nos aparelhos enquanto o host está na tela dele. A partida terminada sai do
 * menu da sessão, por isso quem liga o resultado à sala é a tela da partida.
 */
export function useResultadoImpostorOnline(
  sessionId: number,
  state: ImpostorGame | null,
  nameOf: (id: PlayerId) => string,
) {
  const sala = useSalaHost();
  const aberta = sala.fase === 'aberta' && sala.sessionId === sessionId;
  const nomes = useLatest(nameOf);

  useEffect(() => {
    if (!aberta || !state) return;
    salaHost.definirJogo(
      sessionId,
      {
        telaDe: (jogador) => telaImpostor(state, jogador, (id) => nomes.current(id)),
        aoReceber: () => {},
      },
      RESULTADO,
    );
    return () => salaHost.definirJogo(sessionId, null, RESULTADO);
  }, [aberta, nomes, sessionId, state]);
}
