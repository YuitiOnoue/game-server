import { useCallback, useEffect } from 'react';

import { activeMatchesQuery } from '@/db/matches-repository';
import { applyTop5Action, expireTop5Turn } from '@/db/meu-top-5-repository';
import { matches, players as playersTable } from '@/db/schema';
import { sessionPlayersQuery } from '@/db/sessions-repository';
import type { AppDatabase } from '@/db/types';
import { useDbQuery } from '@/db/use-db-query';
import type { MatchState } from '@/domain/match';
import { top5ExpiryDelay } from '@/domain/meu-top-5';
import { readTop5Message, top5View, type Top5PersonOf } from '@/domain/online/meu-top-5';
import { usePlayerColorSlots } from '@/hooks/use-player-colors';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';

const GAME_KEY = 'meu-top-5';
const END_KEY = 'meu-top-5-fim';
/** Nenhuma sessão com sala aberta. */
const NO_SESSION = -1;

/** Nome e cor de quem joga, inclusive de quem já saiu da sessão. */
export function useTop5PersonOf(
  db: AppDatabase,
  sessionId: number,
  state: MatchState | undefined,
): Top5PersonOf {
  const players = useDbQuery(
    () => sessionPlayersQuery(db, sessionId).all(),
    [playersTable],
    sessionId,
  );
  const slots = usePlayerColorSlots(sessionId);
  const departed = state?.departed;
  return useCallback(
    (id) => ({
      nome: players.find((p) => p.id === id)?.name ?? departed?.[id] ?? 'Jogador removido',
      ...(slots[id] === undefined ? {} : { cor: slots[id] }),
    }),
    [departed, players, slots],
  );
}

/** TOP-03.4: revela a ordem quando o tempo da vez acaba. */
export function useTop5Expiry(db: AppDatabase, matchId: number, state: MatchState | undefined) {
  const game = state?.status === 'playing' ? state.top5 : undefined;
  // Sem a ordem de quem tem a vez, o fim do tempo não revela nada: espera-se por ela.
  const endsAt = game?.phase.kind === 'guessing' && game.phase.ranking ? game.phase.endsAt : null;
  const turn = game?.turn ?? 0;
  const sala = useSalaHost();
  // Sem conexão, os palpites não têm como chegar: a contagem recomeça quando ela volta.
  const semConexao = sala.fase === 'aberta' && sala.conexao !== 'conectada';
  useEffect(() => {
    if (endsAt === null || semConexao) return;
    let waited = false;
    let timer: ReturnType<typeof setTimeout>;
    const wait = (ms: number) => {
      timer = setTimeout(() => {
        const rest = top5ExpiryDelay(endsAt, Date.now(), waited);
        if (rest === 0) return expireTop5Turn(db, matchId, turn);
        if (Date.now() >= endsAt) waited = true;
        wait(rest);
      }, ms);
    };
    wait(Math.max(0, endsAt - Date.now()));
    return () => clearTimeout(timer);
  }, [db, endsAt, matchId, semConexao, turn]);
}

/** RF-14.9 e TOP-01.4: liga a partida em andamento à sala, em qualquer tela do host. */
export function useTop5Online(db: AppDatabase) {
  const sala = useSalaHost();
  const sessionId = sala.fase === 'aberta' ? sala.sessionId : NO_SESSION;
  const active = useDbQuery(
    () =>
      activeMatchesQuery(db, sessionId)
        .all()
        .find((row) => row.state.top5) ?? null,
    [matches],
    sessionId,
  );
  const personOf = useTop5PersonOf(db, sessionId, active?.state);
  useTop5Expiry(db, active?.id ?? 0, active?.state);

  useEffect(() => {
    if (sessionId === NO_SESSION) return;
    salaHost.definirJogo(
      sessionId,
      active && {
        prioritario: true,
        telaDe: (playerId) => top5View(active.id, active.state, playerId, personOf, Date.now()),
        aoReceber: (playerId, data) => {
          const message = readTop5Message(data);
          if (message?.matchId === active.id) {
            applyTop5Action(db, active.id, playerId, message.turn, message.action);
          }
        },
      },
      GAME_KEY,
    );
  }, [active, db, personOf, sessionId]);
}

/** TOP-05.1: a colocação final nos aparelhos enquanto o host está na tela dela. */
export function useTop5EndOnline(
  sessionId: number,
  matchId: number,
  state: MatchState,
  personOf: Top5PersonOf,
) {
  const sala = useSalaHost();
  const open = sala.fase === 'aberta' && sala.sessionId === sessionId;
  useEffect(() => {
    if (!open) return;
    salaHost.definirJogo(
      sessionId,
      {
        prioritario: true,
        telaDe: (playerId) => top5View(matchId, state, playerId, personOf, 0),
        aoReceber: () => {},
      },
      END_KEY,
    );
    return () => salaHost.definirJogo(sessionId, null, END_KEY);
  }, [matchId, open, personOf, sessionId, state]);
}
