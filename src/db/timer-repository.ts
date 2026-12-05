import { eq } from 'drizzle-orm';

import { normalizeTimerSettings, type ChessClock, type TimerSettings } from '../domain/timer';
import { timerStates } from './schema';
import type { AppDatabase as Database } from './types';

export type SavedTimer = {
  settings: TimerSettings;
  /** Tempo que faltava no modo por turno; null = timer parado no início. */
  turnLeftMs: number | null;
  clock: ChessClock | null;
};

/** Timer da sessão (RF-04), com a configuração padrão se nunca foi aberto. */
export function getTimer(db: Database, sessionId: number): SavedTimer {
  const row = db.select().from(timerStates).where(eq(timerStates.sessionId, sessionId)).get();
  return {
    settings: normalizeTimerSettings(row?.settings),
    turnLeftMs: row?.turnLeftMs ?? null,
    clock: row?.clock ?? null,
  };
}

/** Grava as partes informadas do timer, mantendo as outras. */
export function saveTimer(db: Database, sessionId: number, changes: Partial<SavedTimer>): void {
  const next = { ...getTimer(db, sessionId), ...changes };
  db.insert(timerStates)
    .values({ sessionId, ...next })
    .onConflictDoUpdate({ target: timerStates.sessionId, set: next })
    .run();
}
