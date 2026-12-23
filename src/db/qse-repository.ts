import { eq } from 'drizzle-orm';

import {
  createQse,
  markQseGuessed,
  nextReveal,
  passQseTurn,
  startQseTurns,
  pickCharacters,
  writeCharacter,
  type QsePlayer,
  type QseSource,
  type QseState,
  type QseTurnSeconds,
} from '../domain/quem-sou-eu';
import { podeEscrever } from '../domain/online/quem-sou-eu';
import type { Random } from '../domain/random';
import { drawnIds, resetDictionaryCycle } from './dictionary-repository';
import { dictionaryDraws, dictionaryWords, qseGames } from './schema';
import { assertSessionOpen, isSessionOpen } from './open-session';
import type { AppDatabase as Database } from './types';

/** "Quem sou eu?" em andamento na sessão, se houver (QSE-06.1). */
export function qseGameQuery(db: Database, sessionId: number) {
  return db
    .select({ state: qseGames.state, previous: qseGames.previous })
    .from(qseGames)
    .where(eq(qseGames.sessionId, sessionId))
    .limit(1);
}

/** Palavras de uma categoria do dicionário (QSE-01.3). */
export function qseCategoryWords(db: Database, category: string): { id: number; text: string }[] {
  return db
    .select({ id: dictionaryWords.id, text: dictionaryWords.text })
    .from(dictionaryWords)
    .where(eq(dictionaryWords.category, category))
    .all();
}

export type StartQseResult = 'ok' | 'poucosPersonagens';

/**
 * QSE-01.2: começa o jogo com os jogadores na ordem da sessão. Com o dicionário, sorteia um
 * personagem diferente para cada um, primeiro os que ainda não saíram na sessão; se a
 * categoria não tem o bastante, não começa. Um jogo em andamento continua como está.
 */
export function startQse(
  db: Database,
  sessionId: number,
  options: {
    players: readonly QsePlayer[];
    source: QseSource;
    category: string;
    turnSeconds: QseTurnSeconds;
  },
  random: Random = Math.random,
): StartQseResult {
  return db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    if (qseGameQuery(tx, sessionId).get()) return 'ok';

    let characters: string[] | undefined;
    if (options.source === 'dicionario') {
      const picked = pickCharacters(
        qseCategoryWords(tx, options.category),
        drawnIds(tx, sessionId),
        options.players.length,
        random,
      );
      if (!picked) return 'poucosPersonagens';
      characters = picked.words.map((w) => w.text);
      if (picked.nextCycle) resetDictionaryCycle(tx, sessionId, { category: options.category });
      const consumed = picked.nextCycle ?? picked.words;
      if (consumed.length > 0) {
        tx.insert(dictionaryDraws)
          .values(consumed.map((w) => ({ sessionId, wordId: w.id })))
          .onConflictDoNothing()
          .run();
      }
    }
    const state = createQse({ ...options, characters });
    tx.insert(qseGames).values({ sessionId, state, previous: null }).onConflictDoNothing().run();
    return 'ok';
  });
}

/** Aplica uma jogada e guarda o estado anterior para o desfazer (QSE-06.2). */
function update(db: Database, sessionId: number, change: (state: QseState) => QseState): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const row = qseGameQuery(tx, sessionId).get();
    if (!row) return;
    const state = change(row.state);
    if (state === row.state) return;
    tx.update(qseGames)
      .set({ state, previous: row.state })
      .where(eq(qseGames.sessionId, sessionId))
      .run();
  });
}

/** QSE-02.2: personagem escrito para o seguinte da roda. */
export function writeQseCharacter(db: Database, sessionId: number, text: string): void {
  update(db, sessionId, (state) => writeCharacter(state, text));
}

/** QSE-03.2: próximo personagem na distribuição. */
export function nextQseReveal(db: Database, sessionId: number): void {
  update(db, sessionId, nextReveal);
}

/** QSE-07.4: todos veem os personagens no próprio aparelho; o jogo começa direto. */
export function startQsePlay(db: Database, sessionId: number): void {
  update(db, sessionId, startQseTurns);
}

/** QSE-07.3: personagem escrito no aparelho do convidado. */
export function writeQseCharacterOnline(
  db: Database,
  sessionId: number,
  playerId: number,
  step: number,
  text: string,
): void {
  if (!isSessionOpen(db, sessionId)) return;
  update(db, sessionId, (state) =>
    podeEscrever(state, playerId, step) ? writeCharacter(state, text) : state,
  );
}

/** QSE-04.2 e QSE-04.3: "Não" ou "Errou". */
export function passQse(db: Database, sessionId: number): void {
  update(db, sessionId, passQseTurn);
}

/** QSE-04.4: "Acertou". */
export function guessedQse(db: Database, sessionId: number): void {
  update(db, sessionId, markQseGuessed);
}

/** QSE-06.2: desfaz a última jogada (um nível só). */
export function undoQse(db: Database, sessionId: number): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const row = qseGameQuery(tx, sessionId).get();
    if (!row?.previous) return;
    tx.update(qseGames)
      .set({ state: row.previous, previous: null })
      .where(eq(qseGames.sessionId, sessionId))
      .run();
  });
}

/** QSE-06.3: encerra e tira o jogo da sessão. */
export function endQse(db: Database, sessionId: number): void {
  assertSessionOpen(db, sessionId);
  db.delete(qseGames).where(eq(qseGames.sessionId, sessionId)).run();
}
