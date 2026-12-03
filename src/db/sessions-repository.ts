import { and, asc, count, eq } from 'drizzle-orm';

import type { AppDatabase as Database } from './types';
import { players, sessions } from './schema';

/**
 * Cria a sessão e seus jogadores numa única transação e a torna a sessão ativa.
 * Retorna o id da sessão.
 */
export function createSession(db: Database, name: string, playerNames: readonly string[]): number {
  return db.transaction((tx) => {
    const session = tx
      .insert(sessions)
      .values({ name, lastOpenedAt: new Date() })
      .returning({ id: sessions.id })
      .get();
    if (playerNames.length > 0) {
      tx.insert(players)
        .values(
          playerNames.map((playerName, position) => ({
            sessionId: session.id,
            name: playerName,
            position,
          })),
        )
        .run();
    }
    return session.id;
  });
}

/** Marca a sessão como aberta agora, tornando-a a sessão ativa (RF-01.11). */
export function markSessionOpened(db: Database, sessionId: number): void {
  db.update(sessions)
    .set({ lastOpenedAt: new Date() })
    .where(and(eq(sessions.id, sessionId), eq(sessions.status, 'open')))
    .run();
}

export function sessionByIdQuery(db: Database, id: number) {
  return db.select().from(sessions).where(eq(sessions.id, id));
}

export function sessionPlayersQuery(db: Database, sessionId: number) {
  return db
    .select()
    .from(players)
    .where(eq(players.sessionId, sessionId))
    .orderBy(asc(players.position));
}

/** Sessões abertas com a quantidade de jogadores. A ordenação fica com o domínio. */
export function openSessionsQuery(db: Database) {
  return db
    .select({
      id: sessions.id,
      name: sessions.name,
      createdAt: sessions.createdAt,
      lastOpenedAt: sessions.lastOpenedAt,
      playerCount: count(players.id),
    })
    .from(sessions)
    .leftJoin(players, eq(players.sessionId, sessions.id))
    .where(eq(sessions.status, 'open'))
    .groupBy(sessions.id);
}

/** Quantidade de sessões abertas. */
export function openSessionCountQuery(db: Database) {
  return db.select({ total: count() }).from(sessions).where(eq(sessions.status, 'open'));
}
