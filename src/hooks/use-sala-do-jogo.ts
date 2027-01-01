import { useMemo } from 'react';

import { activeImpostorGameQuery } from '@/db/impostor-repository';
import { activeMatchesQuery } from '@/db/matches-repository';
import { activeTop5 } from '@/db/meu-top-5-repository';
import { activeSecretOrderQuery } from '@/db/ordem-secreta-repository';
import { phraseGameQuery } from '@/db/phrase-game-repository';
import { qseGameQuery } from '@/db/qse-repository';
import { activeMostLikely } from '@/db/quem-e-mais-provavel-repository';
import {
  impostorGames,
  matches,
  mostLikelyGames,
  phraseGames,
  qseGames,
  secretOrderRounds,
} from '@/db/schema';
import type { AppDatabase } from '@/db/types';
import { useDbQuery } from '@/db/use-db-query';
import { jogadoresVinculados, situacao } from '@/domain/online/lobby';
import { inRoom } from '@/domain/online/one-device';
import { SECRET_ORDER } from '@/domain/ordem-secreta';
import type { QsePhase } from '@/domain/quem-sou-eu';
import { MOST_LIKELY } from '@/domain/quem-e-mais-provavel';
import { useSalaHost } from '@/hooks/use-sala-host';

/** Jogos com prioridade na sala, aos quais os outros cedem (FRA-01.4). */
function jogoQueOcupa(db: AppDatabase, sessionId: number, codigo: string | null): string | null {
  if (codigo && activeMostLikely(db, sessionId)?.state.roomCode === codigo) return MOST_LIKELY;
  if (
    codigo !== null &&
    activeSecretOrderQuery(db, sessionId).get()?.state.online?.roomCode === codigo
  ) {
    return SECRET_ORDER;
  }
  if (inRoom(activeImpostorGameQuery(db, sessionId).get()?.state.config)) return 'Impostor';
  if (phraseGameQuery(db, sessionId).get()?.roomCode === codigo) return 'Adivinhe a frase';
  return activeTop5(db, sessionId) ? 'Meu top 5' : null;
}

/** FRA-01.4: a sala tem um jogo online por vez. Está com um dos que não cedem? */
export function useSalaOcupada(db: AppDatabase, sessionId: number | null, codigo: string | null) {
  return useDbQuery(
    () => sessionId !== null && jogoQueOcupa(db, sessionId, codigo) !== null,
    [impostorGames, matches, mostLikelyGames, phraseGames, secretOrderRounds],
    `${sessionId}:${codigo}`,
  );
}

/** Fase do Quem sou eu? que está na sala. Depois de `fim`, só a colocação continua nos aparelhos. */
function useFaseQse(db: AppDatabase, sessionId: number | null): QsePhase | null {
  return useDbQuery(
    () => {
      const qse = sessionId === null ? undefined : qseGameQuery(db, sessionId).get()?.state;
      return qse && inRoom(qse) ? qse.phase : null;
    },
    [qseGames],
    sessionId ?? '',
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
  const qse = useFaseQse(db, sessionId);
  return ocupada || (qse !== null && qse !== 'fim');
}

/**
 * FRA-01.4: nome do jogo em andamento na sala, ou `null`. Para o que cede a todos eles: Funções
 * secretas (RF-07.8) e as ferramentas. Jogo novo com versão online entra aqui.
 */
export function useOcupacaoDaSala(
  db: AppDatabase,
  sessionId: number | null,
  codigo: string | null,
) {
  const qse = useFaseQse(db, sessionId);
  const outro = useDbQuery(
    () => {
      if (sessionId === null) return null;
      const jogo = jogoQueOcupa(db, sessionId, codigo);
      if (jogo) return jogo;
      const partidas = activeMatchesQuery(db, sessionId).all();
      const proibida = partidas.find((row) => inRoom(row.state.proibida));
      if (proibida) return proibida.gameName ?? 'Palavra proibida';
      return partidas.some((row) => inRoom(row.state.stop)) ? 'Stop' : null;
    },
    [impostorGames, matches, mostLikelyGames, phraseGames, secretOrderRounds],
    `${sessionId}:${codigo}`,
  );
  return {
    jogo: outro ?? (qse !== null && qse !== 'fim' ? 'Quem sou eu?' : null),
    colocacao: qse === 'fim',
  };
}

export function useJogoNaSala(db: AppDatabase, sessionId: number | null, codigo: string | null) {
  return useOcupacaoDaSala(db, sessionId, codigo).jogo;
}

/** Como `useJogoNaSala`, mas a colocação final do Quem sou eu? também conta (RF-07.8). */
export function useSalaComJogoOuColocacao(
  db: AppDatabase,
  sessionId: number | null,
  codigo: string | null,
): boolean {
  const { jogo, colocacao } = useOcupacaoDaSala(db, sessionId, codigo);
  return jogo !== null || colocacao;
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
