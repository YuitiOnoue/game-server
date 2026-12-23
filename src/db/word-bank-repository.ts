import { assertSessionOpen } from './open-session';
import { and, asc, count, eq, isNull } from 'drizzle-orm';

import type { Random } from '../domain/random';
import { pickBankWord, type WordBankScope } from '../domain/word-bank';
import { impostorWords } from './schema';
import type { AppDatabase as Database } from './types';

// Cada jogo aponta para seu armazenamento. O Impostor usa o banco já salvo (IMP-03.5).
const bankTables = { impostor: impostorWords };
type Bank = WordBankScope<keyof typeof bankTables>;
type BankWord = Pick<typeof impostorWords.$inferInsert, 'text' | 'hint' | 'authorId'>;

function availableIn(bank: Bank) {
  const table = bankTables[bank.game];
  return and(eq(table.sessionId, bank.sessionId), isNull(table.drawnAt));
}

export function remainingBankWordsQuery(db: Database, bank: Bank) {
  return db.select({ count: count() }).from(bankTables[bank.game]).where(availableIn(bank));
}

export function addBankWord(db: Database, bank: Bank, word: BankWord): void {
  assertSessionOpen(db, bank.sessionId);
  db.insert(bankTables[bank.game])
    .values({
      sessionId: bank.sessionId,
      text: word.text,
      hint: word.hint,
      authorId: word.authorId,
    })
    .run();
}

export function drawBankWord(db: Database, bank: Bank, random: Random) {
  assertSessionOpen(db, bank.sessionId);
  const word = pickBankWord(
    bank,
    (scope) => {
      const table = bankTables[scope.game];
      return db.select().from(table).where(availableIn(scope)).orderBy(asc(table.id)).all();
    },
    random,
  );
  if (!word) return null;

  const table = bankTables[bank.game];
  db.update(table)
    .set({ drawnAt: new Date() })
    .where(and(eq(table.id, word.id), availableIn(bank)))
    .run();
  return word;
}
