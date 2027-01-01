import { and, asc, eq, isNull } from 'drizzle-orm';

import {
  advanceMostLikely,
  cleanMostLikelyQuestion,
  createMostLikelyGame,
  endMostLikely,
  mostLikelyQuestionKey,
  saveMostLikelyContributions,
  skipMostLikely,
  type MostLikelyConfig,
  type MostLikelyGame,
  type MostLikelyPlayer,
} from '../domain/quem-e-mais-provavel';
import { receiveMostLikely, type MostLikelyReply } from '../domain/online/quem-e-mais-provavel';
import { isSessionOpen } from './open-session';
import { mostLikelyGames, mostLikelyQuestions } from './schema';
import type { AppDatabase as Database } from './types';

export function activeMostLikely(db: Database, sessionId: number) {
  return db
    .select()
    .from(mostLikelyGames)
    .where(and(eq(mostLikelyGames.sessionId, sessionId), isNull(mostLikelyGames.finishedAt)))
    .get();
}

export function mostLikelyGameQuery(db: Database, sessionId: number, gameId: number) {
  return db
    .select()
    .from(mostLikelyGames)
    .where(and(eq(mostLikelyGames.sessionId, sessionId), eq(mostLikelyGames.id, gameId)))
    .limit(1);
}

export function mostLikelyQuestionsQuery(db: Database) {
  return db.select().from(mostLikelyQuestions).orderBy(asc(mostLikelyQuestions.id));
}

type Setup = {
  roomCode: string;
  hostId: number;
  players: readonly MostLikelyPlayer[];
  connectedIds: readonly number[];
  config: MostLikelyConfig;
  bank: readonly string[];
};

export function startMostLikely(db: Database, sessionId: number, setup: Setup): number | null {
  return db.transaction((tx) => {
    if (!isSessionOpen(tx, sessionId) || !setup.players.some((p) => p.id === setup.hostId))
      return null;
    const active = activeMostLikely(tx, sessionId);
    if (active) return active.id;
    const state = createMostLikelyGame(
      setup.roomCode,
      setup.roomCode,
      setup.players,
      setup.connectedIds,
      setup.config,
      setup.bank,
      Date.now(),
    );
    if (!state) return null;
    const { id } = tx
      .insert(mostLikelyGames)
      .values({ sessionId, hostId: setup.hostId, state })
      .returning({ id: mostLikelyGames.id })
      .get();
    tx.update(mostLikelyGames)
      .set({ state: { ...state, id: String(id) } })
      .where(eq(mostLikelyGames.id, id))
      .run();
    return id;
  });
}

function storeGame(db: Database, id: number, state: MostLikelyGame): void {
  if (state.phase === 'finished' && !state.results.length) {
    db.delete(mostLikelyGames).where(eq(mostLikelyGames.id, id)).run();
    return;
  }
  const finishedAt = state.phase === 'finished' ? new Date() : null;
  const saved = finishedAt ? { ...state, bank: [], used: [], question: '' } : state;
  db.update(mostLikelyGames)
    .set({ state: saved, finishedAt })
    .where(eq(mostLikelyGames.id, id))
    .run();
}

/** QMP-03: a transação lê a votação mais recente e devolve a resposta só após gravá-la. */
export function receiveMostLikelyAction(
  db: Database,
  sessionId: number,
  gameId: number,
  roomCode: string,
  playerId: number,
  data: unknown,
): MostLikelyReply | null {
  return db.transaction((tx) => {
    if (!isSessionOpen(tx, sessionId)) return null;
    const row = mostLikelyGameQuery(tx, sessionId, gameId).get();
    if (!row) return null;
    const { game, reply } = receiveMostLikely(row.state, roomCode, playerId, data);
    if (game !== row.state) storeGame(tx, gameId, game);
    return reply;
  });
}

export function controlMostLikely(
  db: Database,
  sessionId: number,
  gameId: number,
  round: number,
  action: 'advance' | 'skip' | 'end',
) {
  return db.transaction((tx) => {
    if (!isSessionOpen(tx, sessionId)) return null;
    const row = mostLikelyGameQuery(tx, sessionId, gameId).get();
    if (!row || row.finishedAt) return null;
    const now = Date.now();
    const next =
      action === 'end'
        ? endMostLikely(row.state)
        : action === 'advance'
          ? advanceMostLikely(row.state, round, now)
          : skipMostLikely(row.state, round, now);
    if (next !== row.state) storeGame(tx, gameId, next);
    return next;
  });
}

export function writeMostLikelyQuestion(db: Database, raw: string, id?: number): boolean {
  const text = cleanMostLikelyQuestion(raw);
  if (!text) return false;
  const key = mostLikelyQuestionKey(text);
  return db.transaction((tx) => {
    const existing = tx
      .select()
      .from(mostLikelyQuestions)
      .where(eq(mostLikelyQuestions.key, key))
      .get();
    if (existing && existing.id !== id) return false;
    if (id === undefined) tx.insert(mostLikelyQuestions).values({ text, key }).run();
    else
      tx.update(mostLikelyQuestions).set({ text, key }).where(eq(mostLikelyQuestions.id, id)).run();
    return true;
  });
}

export function deleteMostLikelyQuestion(db: Database, id: number): void {
  db.delete(mostLikelyQuestions).where(eq(mostLikelyQuestions.id, id)).run();
}

export function saveMostLikelyQuestions(
  db: Database,
  game: MostLikelyGame,
  selected: readonly string[],
): void {
  const questions = saveMostLikelyContributions(game, [], selected);
  db.transaction((tx) => {
    for (const text of questions) {
      tx.insert(mostLikelyQuestions)
        .values({ text, key: mostLikelyQuestionKey(text) })
        .onConflictDoNothing()
        .run();
    }
  });
}
