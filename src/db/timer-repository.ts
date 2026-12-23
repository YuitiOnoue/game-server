import { eq } from 'drizzle-orm';

import type { ChessClock } from '../domain/chess-clock';
import { normalizeTimerSettings, type PlayerClock, type TimerSettings } from '../domain/timer';
import { timerStates } from './schema';
import { isSessionOpen } from './open-session';
import type { AppDatabase as Database } from './types';

export type SavedTimer = {
  settings: TimerSettings;
  /** Tempo que faltava no modo por turno; null = timer parado no início. */
  turnLeftMs: number | null;
  /** Relógio do modo por jogador (RF-04.2). */
  clock: PlayerClock | null;
  /** Relógio de xadrez de dois lados (RF-04.10). */
  chessClock: ChessClock | null;
};

/** Relógio por jogador salvo antes de existirem `totalMs` e `resetOnPass`. */
function normalizePlayerClock(clock: PlayerClock | null | undefined): PlayerClock | null {
  if (!clock) return null;
  return {
    ...clock,
    totalMs: clock.totalMs ?? Math.max(0, ...clock.remainingMs),
    resetOnPass: clock.resetOnPass ?? false,
  };
}

/** Timer da sessão (RF-04), com a configuração padrão se nunca foi aberto. */
export function getTimer(db: Database, sessionId: number): SavedTimer {
  const row = db.select().from(timerStates).where(eq(timerStates.sessionId, sessionId)).get();
  return {
    settings: normalizeTimerSettings(row?.settings),
    turnLeftMs: row?.turnLeftMs ?? null,
    clock: normalizePlayerClock(row?.clock),
    chessClock: row?.chessClock ?? null,
  };
}

/** Grava as partes informadas do timer, mantendo as outras. */
export function saveTimer(db: Database, sessionId: number, changes: Partial<SavedTimer>): void {
  if (!isSessionOpen(db, sessionId)) return;
  const next = { ...getTimer(db, sessionId), ...changes };
  db.insert(timerStates)
    .values({ sessionId, ...next })
    .onConflictDoUpdate({ target: timerStates.sessionId, set: next })
    .run();
}
