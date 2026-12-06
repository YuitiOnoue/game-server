import { and, eq, type SQL } from 'drizzle-orm';
import type { SQLiteColumn } from 'drizzle-orm/sqlite-core';

import {
  externalHistoryEntry,
  fodinhaHistoryEntry,
  impostorHistoryEntry,
  matchHistoryEntry,
  sortHistory,
  type HistoryEntry,
} from '../domain/history';
import {
  externalResults,
  fodinhaResults,
  impostorGames,
  matches,
  players,
  sessions,
} from './schema';
import type { AppDatabase as Database } from './types';

/** Tabelas que mudam o histórico, para refazer a consulta (useDbQuery). */
export const HISTORY_TABLES = [
  matches,
  impostorGames,
  externalResults,
  fodinhaResults,
  sessions,
  players,
] as const;

/**
 * Histórico de partidas (RF-09.1): partidas do app e do Impostor encerradas, resultados
 * de jogos fora do app (RF-02.10) e Fodinhas encerradas (RF-09.4), da mais recente para
 * a mais antiga. Com `sessionId`, só as daquela sessão (RF-09.3). Partidas em andamento
 * ou canceladas não entram.
 */
export function loadHistory(db: Database, sessionId?: number): HistoryEntry[] {
  const inSession = (column: SQLiteColumn): SQL | undefined =>
    sessionId === undefined ? undefined : eq(column, sessionId);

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
      sessionName: sessions.name,
      state: matches.state,
      gameName: matches.gameName,
      createdAt: matches.createdAt,
      finishedAt: matches.finishedAt,
    })
    .from(matches)
    .innerJoin(sessions, eq(sessions.id, matches.sessionId))
    .where(and(eq(matches.status, 'finished'), inSession(matches.sessionId)))
    .all();

  const impostorRows = db
    .select({
      id: impostorGames.id,
      sessionId: impostorGames.sessionId,
      sessionName: sessions.name,
      state: impostorGames.state,
      createdAt: impostorGames.createdAt,
      finishedAt: impostorGames.finishedAt,
    })
    .from(impostorGames)
    .innerJoin(sessions, eq(sessions.id, impostorGames.sessionId))
    .where(and(eq(impostorGames.status, 'finished'), inSession(impostorGames.sessionId)))
    .all();

  const externalRows = db
    .select({
      id: externalResults.id,
      sessionId: externalResults.sessionId,
      sessionName: sessions.name,
      gameName: externalResults.gameName,
      winnerTeam: externalResults.winnerTeam,
      teams: externalResults.teams,
      createdAt: externalResults.createdAt,
    })
    .from(externalResults)
    .innerJoin(sessions, eq(sessions.id, externalResults.sessionId))
    .where(inSession(externalResults.sessionId))
    .all();

  const fodinhaRows = db
    .select({
      id: fodinhaResults.id,
      sessionId: fodinhaResults.sessionId,
      sessionName: sessions.name,
      lives: fodinhaResults.lives,
      rounds: fodinhaResults.rounds,
      createdAt: fodinhaResults.createdAt,
    })
    .from(fodinhaResults)
    .innerJoin(sessions, eq(sessions.id, fodinhaResults.sessionId))
    .where(inSession(fodinhaResults.sessionId))
    .all();

  return sortHistory([
    ...matchRows.map((r) => matchHistoryEntry({ ...r, at: r.finishedAt ?? r.createdAt }, r, names)),
    ...impostorRows.map((r) =>
      impostorHistoryEntry({ ...r, at: r.finishedAt ?? r.createdAt }, r.state, names),
    ),
    ...externalRows.map((r) => externalHistoryEntry({ ...r, at: r.createdAt }, r)),
    ...fodinhaRows.map((r) => fodinhaHistoryEntry({ ...r, at: r.createdAt }, r)),
  ]);
}
