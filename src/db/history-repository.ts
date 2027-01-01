import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core';

import {
  externalHistoryEntry,
  fodinhaHistoryEntry,
  impostorHistoryEntry,
  matchHistoryEntry,
  mostLikelyHistoryEntry,
  phraseHistoryEntry,
  qseHistoryEntry,
  secretOrderHistoryEntry,
  sortHistory,
  type HistoryEntry,
} from '../domain/history';
import {
  externalResults,
  fodinhaResults,
  impostorGames,
  matches,
  mostLikelyGames,
  phraseResults,
  players,
  qseResults,
  secretOrderRounds,
} from './schema';
import type { AppDatabase as Database } from './types';

/** Tabelas que mudam o histórico, para refazer a consulta (useDbQuery). */
export const HISTORY_TABLES = [
  matches,
  impostorGames,
  externalResults,
  fodinhaResults,
  phraseResults,
  qseResults,
  secretOrderRounds,
  mostLikelyGames,
  players,
] as const;

/**
 * Histórico de partidas da sessão (RF-09.1, RF-09.3): partidas do app e do Impostor
 * encerradas, resultados de jogos fora do app (RF-02.10), Fodinhas (RF-09.4), partidas de
 * Adivinhe a frase (RF-09.5), Quem sou eu? (RF-09.6) e Ordem Secreta (ORD-04.1) concluídas,
 * da mais recente para a mais antiga.
 */
export function loadHistory(db: Database, sessionId: number): HistoryEntry[] {
  const inSession = (column: SQLiteColumn) => eq(column, sessionId);

  const names: Record<number, string> = {};
  for (const p of db
    .select({ id: players.id, name: players.name })
    .from(players)
    .where(inSession(players.sessionId))
    .all()) {
    names[p.id] = p.name;
  }

  const matchRows = db
    .select({
      id: matches.id,
      sessionId: matches.sessionId,
      state: matches.state,
      gameName: matches.gameName,
      createdAt: matches.createdAt,
      finishedAt: matches.finishedAt,
    })
    .from(matches)
    .where(and(eq(matches.status, 'finished'), inSession(matches.sessionId)))
    .all();

  const impostorRows = db
    .select({
      id: impostorGames.id,
      sessionId: impostorGames.sessionId,
      state: impostorGames.state,
      createdAt: impostorGames.createdAt,
      finishedAt: impostorGames.finishedAt,
    })
    .from(impostorGames)
    .where(
      // Encerrada pelo "Encerrar partida" fica como sem vencedor (RF-05.11).
      and(
        inArray(impostorGames.status, ['finished', 'cancelled']),
        inSession(impostorGames.sessionId),
      ),
    )
    .all();

  const externalRows = db
    .select({
      id: externalResults.id,
      sessionId: externalResults.sessionId,
      gameName: externalResults.gameName,
      winnerTeam: externalResults.winnerTeam,
      teams: externalResults.teams,
      createdAt: externalResults.createdAt,
    })
    .from(externalResults)
    .where(inSession(externalResults.sessionId))
    .all();

  const fodinhaRows = db
    .select({
      id: fodinhaResults.id,
      sessionId: fodinhaResults.sessionId,
      lives: fodinhaResults.lives,
      rounds: fodinhaResults.rounds,
      stopped: fodinhaResults.stopped,
      createdAt: fodinhaResults.createdAt,
    })
    .from(fodinhaResults)
    .where(inSession(fodinhaResults.sessionId))
    .all();

  const phraseRows = db
    .select()
    .from(phraseResults)
    .where(inSession(phraseResults.sessionId))
    .all();

  const qseRows = db.select().from(qseResults).where(inSession(qseResults.sessionId)).all();
  const mostLikelyRows = db
    .select()
    .from(mostLikelyGames)
    .where(and(inSession(mostLikelyGames.sessionId), isNotNull(mostLikelyGames.finishedAt)))
    .all();
  const secretOrderRows = db
    .select()
    .from(secretOrderRounds)
    .where(and(inSession(secretOrderRounds.sessionId), isNotNull(secretOrderRounds.finishedAt)))
    .all();

  return sortHistory([
    ...matchRows.map((r) => matchHistoryEntry({ ...r, at: r.finishedAt ?? r.createdAt }, r, names)),
    ...impostorRows.map((r) =>
      impostorHistoryEntry({ ...r, at: r.finishedAt ?? r.createdAt }, r.state, names),
    ),
    ...externalRows.map((r) => externalHistoryEntry({ ...r, at: r.createdAt }, r)),
    ...fodinhaRows.map((r) => fodinhaHistoryEntry({ ...r, at: r.createdAt }, r)),
    ...phraseRows.map((r) => phraseHistoryEntry({ ...r, at: r.createdAt }, r)),
    ...mostLikelyRows.flatMap((r) =>
      r.finishedAt ? [mostLikelyHistoryEntry({ ...r, at: r.finishedAt }, r.state)] : [],
    ),
    ...qseRows.map((r) => qseHistoryEntry({ ...r, at: r.createdAt }, r.placement)),
    ...secretOrderRows.flatMap((r) =>
      r.finishedAt ? [secretOrderHistoryEntry({ ...r, at: r.finishedAt }, r.state)] : [],
    ),
  ]);
}
