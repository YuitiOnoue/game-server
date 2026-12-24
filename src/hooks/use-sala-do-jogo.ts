import { useMemo } from 'react';

import { activeImpostorGameQuery } from '@/db/impostor-repository';
import { activeTop5 } from '@/db/meu-top-5-repository';
import { phraseGameQuery } from '@/db/phrase-game-repository';
import { impostorGames, matches, phraseGames } from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { useDbQuery } from '@/db/use-db-query';
import { jogadoresVinculados, situacao } from '@/domain/online/lobby';
import { inRoom } from '@/domain/online/one-device';
import { useSalaHost } from '@/hooks/use-sala-host';

/** FRA-01.4: a sala tem um jogo online por vez; o Impostor, Adivinhe a frase e Meu top 5 ficam com ela. */
export function useSalaOcupada(db: AppDatabase, sessionId: number | null, codigo: string | null) {
  return useDbQuery(
    () =>
      sessionId !== null &&
      (inRoom(activeImpostorGameQuery(db, sessionId).get()?.state.config) ||
        phraseGameQuery(db, sessionId).get()?.roomCode === codigo ||
        !!activeTop5(db, sessionId)),
    [impostorGames, matches, phraseGames],
    `${sessionId}:${codigo}`,
  );
}

export type SalaDoJogo = {
  hostId: number;
  /** Jogadores com o aparelho conectado agora. Quem caiu volta a usar o celular do host. */
  conectados: number[];
  /** Jogadores com aparelho na sala, mesmo que tenha caído. */
  vinculados: number[];
};

/** Sala de um jogo que também roda no passa e repassa. `null` sem sala ou com ela ocupada. */
export function useSalaDoJogo(sessionId: number, ocupada: boolean): SalaDoJogo | null {
  const sala = useSalaHost();
  const aberta = sala.fase === 'aberta' && sala.sessionId === sessionId ? sala : null;
  const hostId = aberta?.hostId;
  const lobby = aberta?.lobby;
  return useMemo(
    () =>
      ocupada || hostId === undefined || !lobby
        ? null
        : {
            hostId,
            conectados: Object.values(lobby.ligacoes).filter(
              (id) => situacao(lobby, id) === 'conectado',
            ),
            vinculados: jogadoresVinculados(lobby),
          },
    [hostId, lobby, ocupada],
  );
}
