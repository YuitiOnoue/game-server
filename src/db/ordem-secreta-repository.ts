import { and, eq, isNull } from 'drizzle-orm';

import { createSecretOrder, type SecretOrderRound } from '../domain/ordem-secreta';
import type { Random } from '../domain/random';
import { assertSessionOpen } from './open-session';
import { secretOrderRounds } from './schema';
import { sessionPlayersQuery } from './sessions-repository';
import type { AppDatabase as Database } from './types';

/** ORD-04.2: uma rodada em andamento por sessão. */
export function activeSecretOrderQuery(db: Database, sessionId: number) {
  return db
    .select()
    .from(secretOrderRounds)
    .where(and(eq(secretOrderRounds.sessionId, sessionId), isNull(secretOrderRounds.finishedAt)))
    .limit(1);
}

export function secretOrderQuery(db: Database, sessionId: number, roundId: number) {
  return db
    .select()
    .from(secretOrderRounds)
    .where(and(eq(secretOrderRounds.sessionId, sessionId), eq(secretOrderRounds.id, roundId)))
    .limit(1);
}

export function startSecretOrderRound(
  db: Database,
  sessionId: number,
  theme: string,
  options: { random?: Random; roomCode?: string; allowSwap?: boolean; shuffleOrder?: boolean } = {},
): number | null {
  return db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const current = activeSecretOrderQuery(tx, sessionId).get();
    if (current) return current.id;

    const state = createSecretOrder(
      sessionPlayersQuery(tx, sessionId).all(),
      theme,
      options.random,
      { allowSwap: options.allowSwap, shuffleOrder: !!options.roomCode && options.shuffleOrder },
    );
    if (!state) return null;
    if (options.roomCode) state.online = { roomCode: options.roomCode, seen: [] };
    return tx.insert(secretOrderRounds).values({ sessionId, state }).returning().get().id;
  });
}

/** ORD-04: o último número e a entrada no histórico são gravados juntos. */
export function updateSecretOrderRound(
  db: Database,
  sessionId: number,
  roundId: number,
  change: (state: SecretOrderRound) => SecretOrderRound,
): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const current = secretOrderQuery(tx, sessionId, roundId).get();
    if (!current || current.finishedAt !== null) return;
    const state = change(current.state);
    if (state === current.state) return;

    tx.update(secretOrderRounds)
      .set({ state, finishedAt: state.phase === 'fim' ? new Date() : null })
      .where(eq(secretOrderRounds.id, roundId))
      .run();
  });
}

export function cancelSecretOrderRound(db: Database, sessionId: number, roundId: number): void {
  assertSessionOpen(db, sessionId);
  db.delete(secretOrderRounds)
    .where(
      and(
        eq(secretOrderRounds.sessionId, sessionId),
        eq(secretOrderRounds.id, roundId),
        isNull(secretOrderRounds.finishedAt),
      ),
    )
    .run();
}
