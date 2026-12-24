import { and, desc, eq, sql } from 'drizzle-orm';

import type { MatchState } from '../domain/match';
import type { Random } from '../domain/random';
import {
  callStop,
  callStopFromDevice,
  closeStopRound,
  drawStopLetter,
  expireStop,
  goToStopCategory,
  markStopAnswer,
  restartStopClock,
  saveStopAnswers,
  saveStopTime,
  STOP_GAME_NAME,
  stopMatchConfig,
  stopMoment,
  type StopConfig,
  type StopMark,
} from '../domain/stop';
import type { PlayerId } from '../domain/teams';
import { applyMatchAction, MatchError, saveState, startMatch } from './matches-repository';
import { assertSessionOpen, isSessionOpen } from './open-session';
import { matches } from './schema';
import type { AppDatabase as Database } from './types';

/** STP-01: começa a partida com os jogadores da sessão. `null` se já há uma em andamento. */
export function startStop(
  db: Database,
  sessionId: number,
  players: readonly PlayerId[],
  config: StopConfig,
  /** Partida offline: o jogo fica só no celular do host (RF-14.16). */
  oneDevice = false,
): number | null {
  try {
    return startMatch(
      db,
      sessionId,
      {
        config: stopMatchConfig(config),
        players,
        teams: [],
        stop: { config, used: [], round: null, ...(oneDevice ? { oneDevice } : {}) },
      },
      { gameName: STOP_GAME_NAME },
    );
  } catch (error) {
    if (error instanceof MatchError && error.code === 'alreadyPlaying') return null;
    throw error;
  }
}

function lastStop(db: Database, sessionId: number) {
  const row = db
    .select({ state: matches.state })
    .from(matches)
    .where(
      and(eq(matches.sessionId, sessionId), sql`json_type(${matches.state}, '$.stop') = 'object'`),
    )
    .orderBy(desc(matches.id))
    .limit(1)
    .get();
  return row?.state.stop;
}

/** STP-01.5: configuração do último Stop da sessão, para jogar de novo sem refazer a lista. */
export function lastStopConfig(db: Database, sessionId: number): StopConfig | null {
  return lastStop(db, sessionId)?.config ?? null;
}

/** "Jogar de novo" mantém a Partida offline ou online (RF-14.16). */
export function lastStopOneDevice(db: Database, sessionId: number): boolean {
  const last = lastStop(db, sessionId);
  return !last || !!last.oneDevice;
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

/** STP-02.1 e STP-02.3: sorteia (ou troca) a letra da rodada. Com `online`, nos aparelhos. */
export function drawLetter(
  db: Database,
  matchId: number,
  random: Random = Math.random,
  online?: { now: number },
): void {
  update(db, matchId, (state) => drawStopLetter(state, random, online));
}

/** Muda a rodada `moment` (`stopMoment`). O que chega atrasado de um aparelho não faz nada. */
function updateRound(
  db: Database,
  matchId: number,
  moment: string,
  change: (state: MatchState) => MatchState,
): void {
  const row = db.select().from(matches).where(eq(matches.id, matchId)).get();
  if (!row || !isSessionOpen(db, row.sessionId)) return;
  update(db, matchId, (state) => (stopMoment(matchId, state) === moment ? change(state) : state));
}

/** STP-05.2 e STP-05.4: respostas de um jogador, rascunho ou finais. */
export function saveAnswers(
  db: Database,
  matchId: number,
  moment: string,
  playerId: PlayerId,
  answers: readonly string[],
  final: boolean,
): void {
  updateRound(db, matchId, moment, (state) => saveStopAnswers(state, playerId, answers, final));
}

/** STP-05.3: "Stop!" no aparelho de um jogador. */
export function stopFromDevice(
  db: Database,
  matchId: number,
  moment: string,
  playerId: PlayerId,
  answers: readonly string[],
  devices: readonly PlayerId[],
): void {
  updateRound(db, matchId, moment, (state) =>
    callStopFromDevice(state, playerId, answers, devices),
  );
}

/** STP-05.3: abre a conferência se o tempo da rodada online acabou. */
export function expireLetter(
  db: Database,
  matchId: number,
  moment: string,
  devices: readonly PlayerId[],
  now = Date.now(),
): void {
  updateRound(db, matchId, moment, (state) => expireStop(state, now, devices));
}

/** STP-04.2: desfaz o último passo. Lança `MatchReopenConflict` se já houver outra em andamento. */
export function undoStop(db: Database, matchId: number, now = Date.now()): void {
  db.transaction((tx) => {
    applyMatchAction(tx, matchId, { type: 'undo' });
    update(tx, matchId, (state) => restartStopClock(state, now));
  });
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
export function startScoring(
  db: Database,
  matchId: number,
  online?: { devices: readonly PlayerId[]; by: PlayerId },
): void {
  update(db, matchId, (state) => callStop(state, online));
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
