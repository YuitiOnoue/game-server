import { useEffect } from 'react';

import { activeMostLikely, receiveMostLikelyAction } from '@/db/quem-e-mais-provavel-repository';
import { mostLikelyGames } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { useDbQuery } from '@/db/use-db-query';
import { telaMostLikely } from '@/domain/online/quem-e-mais-provavel';
import type { MostLikelyGame } from '@/domain/quem-e-mais-provavel';
import { useSessionRoom } from '@/hooks/use-session-room';
import { useSalaHost } from '@/hooks/use-sala-host';
import { salaHost } from '@/utils/sala-host';

function gameOnRoom(db: AppDatabase, sessionId: number, id: number, game: MostLikelyGame) {
  return {
    telaDe: (player: number) => telaMostLikely(game, player),
    aoReceber: (player: number, data: unknown) => {
      const reply = receiveMostLikelyAction(db, sessionId, id, game.roomCode, player, data);
      if (reply) salaHost.responderJogador(sessionId, player, reply);
    },
  };
}

/** RF-14.9: a partida volta à mesma sala mesmo quando o host reabre o app no menu. */
export function useMostLikelyOnline(db: AppDatabase) {
  const room = useSalaHost();
  const sessionId = room.fase === 'aberta' ? room.sessionId : null;
  const row = useDbQuery(
    () => (sessionId === null ? undefined : activeMostLikely(db, sessionId)),
    [mostLikelyGames],
    sessionId ?? '',
  );
  const active =
    room.fase === 'aberta' && row?.state.roomCode === room.codigo && row.hostId === room.hostId
      ? row
      : undefined;
  useEffect(() => {
    if (sessionId !== null)
      salaHost.definirJogo(
        sessionId,
        active
          ? {
              ...gameOnRoom(db, sessionId, active.id, active.state),
              prioritario: true,
            }
          : null,
        'quem-e-mais-provavel',
      );
  }, [active, db, sessionId]);
}

/** QMP-05: placar e páginas do resumo enquanto o host está na tela de fim. */
export function useMostLikelyEndOnline(
  db: AppDatabase,
  sessionId: number,
  id: number,
  game: MostLikelyGame | null,
) {
  const room = useSessionRoom(sessionId);
  const open = room?.codigo === game?.roomCode;
  useEffect(() => {
    if (!open || !game) return;
    salaHost.definirJogo(
      sessionId,
      { ...gameOnRoom(db, sessionId, id, game), leitura: 'colocacao' },
      'quem-e-mais-provavel-fim',
    );
    return () => salaHost.definirJogo(sessionId, null, 'quem-e-mais-provavel-fim');
  }, [db, game, id, open, sessionId]);
}
