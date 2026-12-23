import { and, eq } from 'drizzle-orm';

import {
  createPhraseGame,
  playPhraseGame,
  type PhraseAction,
  type PhrasePlayer,
} from '../domain/adivinhe-a-frase';
import { assertSessionOpen, isSessionOpen } from './open-session';
import { phraseGames } from './schema';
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
    if (active) endPhraseGame(tx, sessionId, active.id);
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

export function endPhraseGame(db: Database, sessionId: number, gameId: number): void {
  if (!isSessionOpen(db, sessionId)) return;
  db.delete(phraseGames)
    .where(and(eq(phraseGames.sessionId, sessionId), eq(phraseGames.id, gameId)))
    .run();
}
