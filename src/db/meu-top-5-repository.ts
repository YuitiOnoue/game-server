import { and, desc, eq, sql } from 'drizzle-orm';

import type { MatchState } from '../domain/match';
import {
  createTop5,
  expireTop5,
  MIN_TOP5_PLAYERS,
  nextTop5Turn,
  playTop5,
  restartTop5Clock,
  TOP5_GAME_NAME,
  top5MatchConfig,
  type Top5Action,
  type Top5Config,
} from '../domain/meu-top-5';
import type { PlayerId } from '../domain/teams';
import { activeMatchesQuery, applyMatchAction, saveState, startMatch } from './matches-repository';
import { isSessionOpen } from './open-session';
import { matches } from './schema';
import type { AppDatabase as Database } from './types';

/** Partida de Meu top 5 em andamento na sessão, se houver (TOP-01.4). */
export function activeTop5(db: Database, sessionId: number) {
  return activeMatchesQuery(db, sessionId)
    .all()
    .find((row) => row.state.top5);
}

/** TOP-01: começa a partida, ou devolve a que já está em andamento. `null` se não dá para jogar. */
export function startTop5(
  db: Database,
  sessionId: number,
  players: readonly PlayerId[],
  config: Top5Config,
): number | null {
  const active = activeTop5(db, sessionId);
  if (active) return active.id;
  const top5 = createTop5(config, players);
  if (!top5 || players.length < MIN_TOP5_PLAYERS) return null;
  return startMatch(
    db,
    sessionId,
    { config: top5MatchConfig(), players, teams: [], top5 },
    { gameName: TOP5_GAME_NAME },
  );
}

/** TOP-01.3: tempo, pontuação e destinatário da última partida da sessão. */
export function lastTop5Config(db: Database, sessionId: number): Top5Config | null {
  const row = db
    .select({ state: matches.state })
    .from(matches)
    .where(
      and(eq(matches.sessionId, sessionId), sql`json_type(${matches.state}, '$.top5') = 'object'`),
    )
    .orderBy(desc(matches.id))
    .limit(1)
    .get();
  return row?.state.top5?.config ?? null;
}

/** Aplica uma mudança e salva na hora (RF-01.6). Jogada atrasada de convidado não faz nada. */
function update(db: Database, matchId: number, change: (state: MatchState) => MatchState): void {
  db.transaction((tx) => {
    const row = tx.select().from(matches).where(eq(matches.id, matchId)).get();
    if (!row || !isSessionOpen(tx, row.sessionId)) return;
    const next = change(row.state);
    if (next !== row.state) saveState(tx, matchId, next);
  });
}

/** TOP-02 e TOP-03: itens, ordem ou palpite de um jogador. */
export function applyTop5Action(
  db: Database,
  matchId: number,
  playerId: PlayerId,
  turn: number,
  action: Top5Action,
  now = Date.now(),
): void {
  update(db, matchId, (state) => playTop5(state, playerId, turn, action, now));
}

/** TOP-03.4: revela a ordem se o tempo da vez já acabou. */
export function expireTop5Turn(
  db: Database,
  matchId: number,
  turn: number,
  now = Date.now(),
): void {
  update(db, matchId, (state) => expireTop5(state, turn, now));
}

/** TOP-03.5: próxima vez, ou o fim da partida. */
export function advanceTop5(db: Database, matchId: number, turn: number, now = Date.now()): void {
  update(db, matchId, (state) => nextTop5Turn(state, turn, now));
}

/** TOP-05.2: reabre a partida. Lança `MatchReopenConflict` se já houver outra em andamento. */
export function undoTop5End(db: Database, matchId: number, now = Date.now()): void {
  db.transaction((tx) => {
    applyMatchAction(tx, matchId, { type: 'undo' });
    update(tx, matchId, (state) => restartTop5Clock(state, now));
  });
}
