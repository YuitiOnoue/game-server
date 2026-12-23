import { eq } from 'drizzle-orm';

import {
  adjustFodinha,
  closeRound,
  changeFodinhaMode,
  fodinhaMode,
  createFodinha,
  fodinhaFinalLives,
  type FodinhaField,
  type FodinhaMode,
  type FodinhaPlayer,
  type FodinhaState,
} from '../domain/fodinha';
import { fodinhaGames, fodinhaResults } from './schema';
import { sessionPlayersQuery } from './sessions-repository';
import { assertSessionOpen } from './open-session';
import type { AppDatabase as Database } from './types';

/** Fodinha em andamento na sessão, se houver (FOD-01.3, FOD-06.1). */
export function fodinhaGameQuery(db: Database, sessionId: number) {
  return db
    .select({ state: fodinhaGames.state, previous: fodinhaGames.previous })
    .from(fodinhaGames)
    .where(eq(fodinhaGames.sessionId, sessionId))
    .limit(1);
}

/**
 * FOD-01.2: começa a Fodinha com as vidas iniciais. Se já houver uma em andamento,
 * ela continua como está.
 */
export function startFodinha(
  db: Database,
  sessionId: number,
  initialLives: number,
  mode: FodinhaMode = 'automatic',
): void {
  assertSessionOpen(db, sessionId);
  db.insert(fodinhaGames)
    .values({ sessionId, state: createFodinha(initialLives, mode), previous: null })
    .onConflictDoNothing()
    .run();
}

/** Aplica uma ação e guarda o estado anterior para o desfazer (FOD-05). */
function update(
  db: Database,
  sessionId: number,
  change: (state: FodinhaState, players: FodinhaPlayer[]) => FodinhaState,
): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const row = fodinhaGameQuery(tx, sessionId).get();
    if (!row) return;
    const players = sessionPlayersQuery(tx, sessionId)
      .all()
      .map((p) => ({ id: p.id, name: p.name }));
    const state = change(row.state, players);
    if (state === row.state) return;
    tx.update(fodinhaGames)
      .set({ state, previous: row.state })
      .where(eq(fodinhaGames.sessionId, sessionId))
      .run();
  });
}

/** FOD-02.1: − ou + nas vidas ou na aposta. */
export function adjustFodinhaValue(
  db: Database,
  sessionId: number,
  playerId: number,
  field: FodinhaField,
  delta: number,
): void {
  update(db, sessionId, (state) => adjustFodinha(state, playerId, field, delta));
}

/** FOD-03: fecha a rodada com os jogadores atuais da sessão. */
export function closeFodinhaRound(
  db: Database,
  sessionId: number,
  roundsMade?: Readonly<Partial<Record<number, number>>>,
): void {
  update(db, sessionId, (state, players) => closeRound(state, players, roundsMade));
}

/** FOD-02: ajustes não substituem a última jogada disponível para desfazer. */
export function setFodinhaMode(db: Database, sessionId: number, mode: FodinhaMode): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const row = fodinhaGameQuery(tx, sessionId).get();
    if (!row || fodinhaMode(row.state) === mode) return;
    tx.update(fodinhaGames)
      .set({
        state: changeFodinhaMode(row.state, mode),
        previous: row.previous ? changeFodinhaMode(row.previous, mode) : null,
      })
      .where(eq(fodinhaGames.sessionId, sessionId))
      .run();
  });
}

/** FOD-05: volta ao estado antes da última ação (um nível só). */
export function undoFodinha(db: Database, sessionId: number): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const row = fodinhaGameQuery(tx, sessionId).get();
    if (!row?.previous) return;
    tx.update(fodinhaGames)
      .set({ state: row.previous, previous: null })
      .where(eq(fodinhaGames.sessionId, sessionId))
      .run();
  });
}

/**
 * FOD-06.2: encerrar tira o jogo da sessão. As vidas finais vão para o histórico de
 * partidas (RF-09.4), se algo foi jogado; sem vencedor (RF-05.11), sempre.
 */
export function endFodinha(
  db: Database,
  sessionId: number,
  { stopped = false }: { stopped?: boolean } = {},
): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const row = fodinhaGameQuery(tx, sessionId).get();
    if (!row) return;
    const players = sessionPlayersQuery(tx, sessionId)
      .all()
      .map((p) => ({ id: p.id, name: p.name }));
    const lives = fodinhaFinalLives(row.state, players, { always: stopped });
    if (lives) {
      tx.insert(fodinhaResults)
        .values({ sessionId, lives, rounds: row.state.rounds.length, stopped })
        .run();
    }
    tx.delete(fodinhaGames).where(eq(fodinhaGames.sessionId, sessionId)).run();
  });
}
