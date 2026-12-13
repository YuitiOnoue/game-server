import { eq } from 'drizzle-orm';

import { playerColors } from './schema';
import type { AppDatabase } from './types';

export function playerColorsQuery(db: AppDatabase, sessionId: number) {
  return db.select().from(playerColors).where(eq(playerColors.sessionId, sessionId));
}
