import { useMemo } from 'react';

import { activeImpostorGameQuery } from '@/db/impostor-repository';
import { activeMatchesQuery } from '@/db/matches-repository';
import { activeTop5 } from '@/db/meu-top-5-repository';
import { activeSecretOrderQuery } from '@/db/ordem-secreta-repository';
import { phraseGameQuery } from '@/db/phrase-game-repository';
import { qseGameQuery } from '@/db/qse-repository';
import { impostorGames, matches, phraseGames, qseGames, secretOrderRounds } from '@/db/schema';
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
        !!activeTop5(db, sessionId) ||
        (codigo !== null &&
          activeSecretOrderQuery(db, sessionId).get()?.state.online?.roomCode === codigo)),
    [impostorGames, matches, phraseGames, secretOrderRounds],
    `${sessionId}:${codigo}`,
  );
}

/**
 * FRA-01.4: a sala está ocupada ou tem um Quem sou eu? em andamento? Para o Stop e a Palavra
 * proibida, que cedem também a ele.
 */
export function useSalaOcupadaOuQse(
  db: AppDatabase,
  sessionId: number | null,
  codigo: string | null,
): boolean {
  const ocupada = useSalaOcupada(db, sessionId, codigo);
  const quemSouEu = useDbQuery(
    () => {
      const qse = sessionId === null ? undefined : qseGameQuery(db, sessionId).get();
      return !!qse && inRoom(qse.state) && qse.state.phase !== 'fim';
    },
    [qseGames],
    sessionId ?? '',
  );
  return ocupada || quemSouEu;
}

/**
 * FRA-01.4: há algum jogo na sala? Para o que cede a todos eles: Funções secretas (RF-07.8) e a
 * ferramenta Palavras (RF-08.12).
 */
export function useSalaComJogo(
  db: AppDatabase,
  sessionId: number | null,
  codigo: string | null,
): boolean {
  const ocupada = useSalaOcupada(db, sessionId, codigo);
  const quemSouEu = useDbQuery(
    () => sessionId !== null && inRoom(qseGameQuery(db, sessionId).get()?.state),
    [qseGames],
    sessionId ?? '',
  );
  const partida = useDbQuery(
    () =>
      sessionId !== null &&
      activeMatchesQuery(db, sessionId)
        .all()
        .some((row) => inRoom(row.state.proibida) || inRoom(row.state.stop)),
    [matches],
    sessionId ?? '',
  );
  return ocupada || quemSouEu || partida;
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
