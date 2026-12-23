import { and, asc, eq, inArray, isNotNull, ne, sql } from 'drizzle-orm';

import { cleanEntry, pickWord, planAdd, type DictionaryEntry } from '../domain/dictionary';
import { DICTIONARY_SEED } from '../domain/dictionary-seed';
import type { Random } from '../domain/random';
import { dictionaryDraws, dictionaryWords, type DictionaryWordRow } from './schema';
import { assertSessionOpen } from './open-session';
import type { AppDatabase as Database } from './types';

export type DictionaryWord = DictionaryWordRow;

// Há quatro valores de uma palavra. Mantém cada INSERT abaixo de 999
// parâmetros mesmo em builds do SQLite com o limite padrão antigo.
const INSERT_BATCH = 200;

/** Todas as palavras do dicionário (RF-08), por categoria e em ordem alfabética. */
export function dictionaryWordsQuery(db: Database) {
  return db
    .select()
    .from(dictionaryWords)
    .orderBy(asc(dictionaryWords.category), asc(dictionaryWords.text));
}

export function getDictionaryWord(db: Database, id: number): DictionaryWord | null {
  return db.select().from(dictionaryWords).where(eq(dictionaryWords.id, id)).get() ?? null;
}

/**
 * RF-08.2: adiciona várias palavras de uma vez. As que já existem na mesma categoria
 * ficam de fora e são contadas em `duplicates`.
 */
export function addDictionaryWords(
  db: Database,
  entries: readonly DictionaryEntry[],
): { added: number; duplicates: number } {
  return db.transaction((tx) => {
    const { added, duplicates } = planAdd(dictionaryWordsQuery(tx).all(), entries);
    for (let offset = 0; offset < added.length; offset += INSERT_BATCH) {
      tx.insert(dictionaryWords)
        .values(added.slice(offset, offset + INSERT_BATCH))
        .run();
    }
    return { added: added.length, duplicates };
  });
}

export type DictionaryWordError = 'emptyWord' | 'duplicate';

export const dictionaryWordErrorMessage: Record<DictionaryWordError, string> = {
  emptyWord: 'Escreva a palavra.',
  duplicate: 'Essa palavra já está nessa categoria.',
};

/** RF-08.2: salva as mudanças de uma palavra. */
export function updateDictionaryWord(
  db: Database,
  id: number,
  entry: DictionaryEntry,
): DictionaryWordError | null {
  const cleaned = cleanEntry(entry);
  if (!cleaned) return 'emptyWord';
  return db.transaction((tx) => {
    const others = dictionaryWordsQuery(tx)
      .all()
      .filter((w) => w.id !== id);
    const { added } = planAdd(others, [cleaned]);
    if (added.length === 0) return 'duplicate';
    tx.update(dictionaryWords).set(added[0]).where(eq(dictionaryWords.id, id)).run();
    return null;
  });
}

export function deleteDictionaryWord(db: Database, id: number): void {
  db.delete(dictionaryWords).where(eq(dictionaryWords.id, id)).run();
}

/** RF-08.2: exclui a categoria com todas as palavras dela. */
export function deleteDictionaryCategory(db: Database, category: string): void {
  db.delete(dictionaryWords).where(eq(dictionaryWords.category, category)).run();
}

/** RF-08.4: devolve as palavras da lista inicial que faltam. Retorna quantas voltaram. */
export function restoreDictionarySeed(db: Database): number {
  return addDictionaryWords(db, DICTIONARY_SEED).added;
}

export type WordFilter = {
  /** `null` = todas as categorias (RF-08.7). */
  category: string | null;
  /** Só palavras com dica (o Impostor exige dica, RF-08.6). */
  requireHint?: boolean;
  /** Só palavras com proibidas (PRO-01.2). */
  requireForbidden?: boolean;
};

function wordFilter({ category, requireHint, requireForbidden }: WordFilter) {
  return and(
    category == null ? undefined : eq(dictionaryWords.category, category),
    requireHint ? and(isNotNull(dictionaryWords.hint), ne(dictionaryWords.hint, '')) : undefined,
    requireForbidden ? sql`json_array_length(${dictionaryWords.forbidden}) > 0` : undefined,
  );
}

function candidates(db: Database, filter: WordFilter): DictionaryWord[] {
  return db
    .select()
    .from(dictionaryWords)
    .where(wordFilter(filter))
    .orderBy(asc(dictionaryWords.id))
    .all();
}

export function drawnIds(db: Database, sessionId: number): Set<number> {
  return new Set(
    db
      .select({ wordId: dictionaryDraws.wordId })
      .from(dictionaryDraws)
      .where(eq(dictionaryDraws.sessionId, sessionId))
      .all()
      .map((r) => r.wordId),
  );
}

function resetDictionaryCycle(db: Database, sessionId: number, filter: WordFilter): void {
  const words = db
    .select({ id: dictionaryWords.id })
    .from(dictionaryWords)
    .where(wordFilter(filter));
  db.delete(dictionaryDraws)
    .where(and(eq(dictionaryDraws.sessionId, sessionId), inArray(dictionaryDraws.wordId, words)))
    .run();
}

/** RF-08.3: quantas palavras o filtro tem e quantas ainda não saíram na sessão. */
export function dictionaryWordCount(
  db: Database,
  sessionId: number,
  filter: WordFilter,
): { total: number; remaining: number } {
  const list = candidates(db, filter);
  const drawn = drawnIds(db, sessionId);
  return { total: list.length, remaining: list.filter((w) => !drawn.has(w.id)).length };
}

/**
 * RF-08.3: sorteia uma palavra que ainda não saiu na sessão e a marca como sorteada.
 * Se todas as do filtro já saíram, elas voltam a valer (`restarted`). `null` se o
 * filtro não tem palavras.
 */
export function drawDictionaryWord(
  db: Database,
  sessionId: number,
  filter: WordFilter,
  random: Random = Math.random,
): { word: DictionaryWord; restarted: boolean } | null {
  return db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const list = candidates(tx, filter);
    const picked = pickWord(list, drawnIds(tx, sessionId), random);
    if (!picked) return null;
    if (picked.restarted) resetDictionaryCycle(tx, sessionId, filter);
    tx.insert(dictionaryDraws).values({ sessionId, wordId: picked.word.id }).run();
    return picked;
  });
}

export { resetDictionaryCycle };
