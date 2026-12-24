import type { RankingEntry } from '../domain/ranking';
import { sessionExternalResultsQuery, toExternalResult } from './external-results-repository';
import { sessionMatchesQuery } from './matches-repository';
import { sessionQseResultsQuery } from './qse-repository';
import type { AppDatabase as Database } from './types';

/**
 * Partidas do app, resultados de jogos fora do app e de Quem sou eu? da sessão, que alimentam
 * o modo ranqueado (RF-02.3, RF-02.10, RF-05.4, QSE-05.4). O Impostor fica de fora.
 */
export function sessionRankingEntries(db: Database, sessionId: number): RankingEntry[] {
  const fromMatches: RankingEntry[] = sessionMatchesQuery(db, sessionId)
    .all()
    .map((row) => ({ kind: 'match', gameName: row.gameName, state: row.state }));
  const fromExternal: RankingEntry[] = sessionExternalResultsQuery(db, sessionId)
    .all()
    .map((row) => ({ kind: 'external', result: toExternalResult(row) }));
  const fromQse: RankingEntry[] = sessionQseResultsQuery(db, sessionId)
    .all()
    .map((row) => ({ kind: 'qse', placement: row.placement }));
  return [...fromMatches, ...fromExternal, ...fromQse];
}
