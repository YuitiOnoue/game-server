import { asc, eq } from 'drizzle-orm';

import type { Database } from './client';
import { players, sessions } from './schema';

/** Cria a sessão e seus jogadores numa única transação. Retorna o id da sessão. */
export function createSession(db: Database, name: string, playerNames: readonly string[]): number {
  return db.transaction((tx) => {
    const session = tx.insert(sessions).values({ name }).returning({ id: sessions.id }).get();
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
