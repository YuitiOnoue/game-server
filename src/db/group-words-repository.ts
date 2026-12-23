import { and, asc, count, eq, isNull } from 'drizzle-orm';

import { prepareGroupWords } from '../domain/group-words';
import type { Random } from '../domain/random';
import { pickBankWord } from '../domain/word-bank';
import { assertSessionOpen } from './open-session';
import { groupWords } from './schema';
import type { AppDatabase as Database } from './types';

const available = (sessionId: number) =>
  and(eq(groupWords.sessionId, sessionId), isNull(groupWords.drawnAt));

export function groupWordCount(db: Database, sessionId: number) {
  const where = eq(groupWords.sessionId, sessionId);
  const total = db.select({ count: count() }).from(groupWords).where(where).get()?.count ?? 0;
  const remaining =
    db.select({ count: count() }).from(groupWords).where(available(sessionId)).get()?.count ?? 0;
  return { total, remaining };
}

/** RF-08.8: uma rodada só substitui o banco quando todos já escreveram. */
export function replaceGroupWords(db: Database, sessionId: number, words: readonly string[]) {
  const cleaned = prepareGroupWords([], words, words.length);
  if (!cleaned) return false;
  return db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    if (groupWordCount(tx, sessionId).remaining > 0) return false;
    tx.delete(groupWords).where(eq(groupWords.sessionId, sessionId)).run();
    // Mantém a quantidade de parâmetros abaixo do limite em bancos antigos.
    for (let offset = 0; offset < cleaned.length; offset += 200) {
      tx.insert(groupWords)
        .values(cleaned.slice(offset, offset + 200).map((text) => ({ sessionId, text })))
        .run();
    }
    return true;
  });
}

export function drawGroupWord(db: Database, sessionId: number, random: Random = Math.random) {
  return db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const word = pickBankWord(
      { game: 'palavras', sessionId },
      (bank) =>
        tx
          .select()
          .from(groupWords)
          .where(available(bank.sessionId))
          .orderBy(asc(groupWords.id))
          .all(),
      random,
    );
    if (!word) return null;
    tx.update(groupWords).set({ drawnAt: new Date() }).where(eq(groupWords.id, word.id)).run();
    return word.text;
  });
}
