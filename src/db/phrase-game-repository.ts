import { and, eq } from 'drizzle-orm';

import {
  createPhraseGame,
  playPhraseGame,
  type PhraseAction,
  type PhrasePlayer,
} from '../domain/adivinhe-a-frase';
import { assertSessionOpen, isSessionOpen } from './open-session';
import { phraseGames, phraseResults } from './schema';
import type { AppDatabase as Database } from './types';

export function phraseGameQuery(db: Database, sessionId: number) {
  return db.select().from(phraseGames).where(eq(phraseGames.sessionId, sessionId)).limit(1);
}

export function startPhraseGame(
  db: Database,
  sessionId: number,
  roomCode: string,
  players: PhrasePlayer[],
  hostId: number,
): number | null {
  return db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const active = phraseGameQuery(tx, sessionId).get();
    if (active?.roomCode === roomCode && active.state.hostId === hostId) return active.id;
    const state = createPhraseGame(players, hostId);
    if (!state) return null;
    if (active) closeGame(tx, sessionId, active.id);
    return tx.insert(phraseGames).values({ sessionId, roomCode, state }).returning().get().id;
  });
}

export function applyPhraseAction(
  db: Database,
  sessionId: number,
  gameId: number,
  playerId: number,
  turn: number,
  action: PhraseAction,
  now = Date.now(),
): void {
  db.transaction((tx) => {
    if (!isSessionOpen(tx, sessionId)) return;
    const row = phraseGameQuery(tx, sessionId).get();
    if (!row || row.id !== gameId) return;
    const state = playPhraseGame(row.state, playerId, turn, action, now);
    if (state !== row.state)
      tx.update(phraseGames).set({ state }).where(eq(phraseGames.id, row.id)).run();
  });
}

/**
 * Encerra a partida e guarda as frases reveladas no histórico (FRA-05.3). Devolve o id do
 * resultado, ou `null` se nenhuma frase chegou a ser revelada.
 */
export function endPhraseGame(db: Database, sessionId: number, gameId: number): number | null {
  return db.transaction((tx) =>
    isSessionOpen(tx, sessionId) ? closeGame(tx, sessionId, gameId) : null,
  );
}

function closeGame(tx: Database, sessionId: number, gameId: number): number | null {
  const row = tx
    .delete(phraseGames)
    .where(and(eq(phraseGames.sessionId, sessionId), eq(phraseGames.id, gameId)))
    .returning()
    .get();
  const { players, pearls = [] } = row?.state ?? {};
  if (!players || pearls.length === 0) return null;
  return tx.insert(phraseResults).values({ sessionId, players, pearls }).returning().get().id;
}

export function phraseResultQuery(db: Database, sessionId: number, resultId: number) {
  return db
    .select()
    .from(phraseResults)
    .where(and(eq(phraseResults.sessionId, sessionId), eq(phraseResults.id, resultId)))
    .limit(1);
}
