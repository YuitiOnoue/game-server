import { and, desc, eq, sql } from 'drizzle-orm';

import type { MatchState } from '../domain/match';
import type { Random } from '../domain/random';
import {
  callStop,
  closeStopRound,
  drawStopLetter,
  goToStopCategory,
  markStopAnswer,
  saveStopTime,
  STOP_GAME_NAME,
  stopMatchConfig,
  type StopConfig,
  type StopMark,
} from '../domain/stop';
import type { PlayerId } from '../domain/teams';
import { MatchError, saveState, startMatch } from './matches-repository';
import { assertSessionOpen } from './open-session';
import { matches } from './schema';
import type { AppDatabase as Database } from './types';

/** STP-01: começa a partida com os jogadores da sessão. `null` se já há uma em andamento. */
export function startStop(
  db: Database,
  sessionId: number,
  players: readonly PlayerId[],
  config: StopConfig,
): number | null {
  try {
    return startMatch(
      db,
      sessionId,
      {
        config: stopMatchConfig(config),
        players,
        teams: [],
        stop: { config, used: [], round: null },
      },
      { gameName: STOP_GAME_NAME },
    );
  } catch (error) {
    if (error instanceof MatchError && error.code === 'alreadyPlaying') return null;
    throw error;
  }
}

/** STP-01.5: configuração do último Stop da sessão, para jogar de novo sem refazer a lista. */
export function lastStopConfig(db: Database, sessionId: number): StopConfig | null {
  const row = db
    .select({ state: matches.state })
    .from(matches)
    .where(
      and(eq(matches.sessionId, sessionId), sql`json_type(${matches.state}, '$.stop') = 'object'`),
    )
    .orderBy(desc(matches.id))
    .limit(1)
    .get();
  return row?.state.stop?.config ?? null;
}

/** Aplica uma mudança do jogo e salva na hora (RF-01.6). */
function update(db: Database, matchId: number, change: (state: MatchState) => MatchState): void {
  db.transaction((tx) => {
    const row = tx.select().from(matches).where(eq(matches.id, matchId)).get();
    if (!row) return;
    assertSessionOpen(tx, row.sessionId);
    const next = change(row.state);
    if (next !== row.state) saveState(tx, matchId, next);
  });
}

/** STP-02.1 e STP-02.3: sorteia (ou troca) a letra da rodada. */
export function drawLetter(db: Database, matchId: number, random: Random = Math.random): void {
  update(db, matchId, (state) => drawStopLetter(state, random));
}

/** STP-02.4: guarda o tempo que falta. */
export function saveLetterTime(
  db: Database,
  matchId: number,
  letter: string,
  leftMs: number,
): void {
  update(db, matchId, (state) => saveStopTime(state, letter, leftMs));
}

/** STP-03.1: "Stop!", começa a conferência. */
export function startScoring(db: Database, matchId: number): void {
  update(db, matchId, callStop);
}

/** STP-03.2: pontos de um jogador numa categoria. */
export function markAnswer(
  db: Database,
  matchId: number,
  category: number,
  playerId: PlayerId,
  mark: StopMark,
): void {
  update(db, matchId, (state) => markStopAnswer(state, category, playerId, mark));
}

/** STP-03.3: categoria anterior ou próxima. */
export function goToCategory(db: Database, matchId: number, category: number): void {
  update(db, matchId, (state) => goToStopCategory(state, category));
}

/** STP-03.4: fecha a rodada. */
export function closeLetterRound(db: Database, matchId: number): void {
  update(db, matchId, closeStopRound);
}
