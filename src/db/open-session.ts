import { eq } from 'drizzle-orm';

import { sessions } from './schema';
import type { AppDatabase as Database } from './types';

export class ClosedSessionError extends Error {
  constructor() {
    super('Sessão encerrada.');
  }
}

/** RF-01.5: apenas sessões abertas permitem alterar dados da sessão. */
export function isSessionOpen(db: Database, sessionId: number): boolean {
  return (
    db.select({ status: sessions.status }).from(sessions).where(eq(sessions.id, sessionId)).get()
      ?.status === 'open'
  );
}

export function assertSessionOpen(db: Database, sessionId: number): void {
  if (!isSessionOpen(db, sessionId)) throw new ClosedSessionError();
}
