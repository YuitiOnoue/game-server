import { useEffect, useSyncExternalStore } from 'react';

import {
  activeImpostorGameQuery,
  applyImpostorOnline,
  finishedImpostorGamesQuery,
} from '@/db/impostor-repository';
import { impostorGames, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import type { AppDatabase } from '@/db/types';
import { useDbQuery } from '@/db/use-db-query';
import { impostorStandings, type ImpostorGame } from '@/domain/impostor';
import { lerAcaoImpostor, telaImpostor, timerDaRodada } from '@/domain/online/impostor';
import { doMomento } from '@/domain/online/jogada';
import { inRoom } from '@/domain/online/one-device';
import type { PlayerId } from '@/domain/teams';
import { useLatest } from '@/hooks/use-app-lifecycle';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';
import { timerImpostor, votacaoImpostor } from '@/utils/timer-impostor';

/** A partida em andamento, se não for da Partida offline (RF-14.16). */
function roomGame(db: AppDatabase, sessionId: number) {
  const game = activeImpostorGameQuery(db, sessionId).get();
  return game && inRoom(game.state.config) ? game : null;
}

/**
 * Liga a partida de Impostor em andamento à sala online (IMP-10): cada aparelho conectado recebe
 * a própria tela e as respostas viram jogadas salvas no host. Fica na raiz do app para valer em
 * qualquer tela, inclusive quando o host recarrega no meio da partida (RF-14.9).
 */
export function useImpostorOnline(db: AppDatabase) {
  const sala = useSalaHost();
  const sessionId = sala.fase === 'aberta' ? sala.sessionId : null;
  const game = useDbQuery(
    () => (sessionId === null ? null : roomGame(db, sessionId)),
    [impostorGames],
    sessionId ?? '',
  );
  const players = useDbQuery(
    () => (sessionId === null ? [] : sessionPlayersQuery(db, sessionId).all()),
    [playersTable],
    sessionId ?? '',
  );
  const finished = useDbQuery(
    () =>
      sessionId === null
        ? []
        : finishedImpostorGamesQuery(db, sessionId)
            .all()
            .map((row) => row.state),
    [impostorGames],
    sessionId ?? '',
  );
  useEffect(() => {
    if (sessionId === null) return;
    const names = Object.fromEntries(players.map((player) => [player.id, player.name]));
    const scores = impostorStandings(finished, names).map(({ playerId, name, points }) => ({
      key: String(playerId),
      name,
      points,
    }));
    salaHost.definirJogo(
      sessionId,
      scores.length > 0
        ? {
            leitura: 'placar',
            telaDe: (jogador) => ({ tela: 'impostor-placar', scores, nome: names[jogador] }),
          }
        : null,
      PLACAR,
    );
  }, [finished, players, sessionId]);
  useEffect(() => {
    if (sessionId !== null) return () => salaHost.definirJogo(sessionId, null, PLACAR);
  }, [sessionId]);

  const timer = useSyncExternalStore(
    timerImpostor.subscribe,
    timerImpostor.getSnapshot,
    timerImpostor.getSnapshot,
  );
  // IMP-10.6: só o timer da rodada atual desta partida.
  const estadoTimer =
    game && timer?.gameId === game.id && timer.round === game.state.round ? timer.estado : null;
  const votacao = useSyncExternalStore(
    votacaoImpostor.subscribe,
    votacaoImpostor.getSnapshot,
    votacaoImpostor.getSnapshot,
  );
  const votando = !!game && votacao?.gameId === game.id && votacao.round === game.state.round;

  useEffect(() => {
    if (sessionId === null) return;
    if (!game) {
      salaHost.definirJogo(sessionId, null);
      return;
    }
    const { id, state } = game;
    const momento = `${id}:${state.round}`;
    const nameOf = (playerId: PlayerId) =>
      players.find((p) => p.id === playerId)?.name ?? state.names?.[playerId] ?? 'Jogador removido';
    salaHost.definirJogo(sessionId, {
      telaDe: (jogador) => {
        const timer = timerDaRodada(state, estadoTimer, Date.now());
        const tela = telaImpostor(state, jogador, nameOf, timer, votando);
        return tela && { ...tela, momento };
      },
      aoReceber: (jogador, dados) => {
        const acao = doMomento(dados, momento) ? lerAcaoImpostor(dados) : null;
        if (acao) applyImpostorOnline(db, id, jogador, acao);
      },
    });
  }, [db, estadoTimer, game, players, sessionId, votando]);
}

const RESULTADO = 'impostor-resultado';
const PLACAR = 'placar-impostor';

/**
 * IMP-10.7: resultado nos aparelhos enquanto o host está na tela dele. A partida terminada não
 * está mais em andamento, por isso quem liga o resultado à sala é a tela da partida.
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
    if (!aberta || !state || !inRoom(state.config)) return;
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
