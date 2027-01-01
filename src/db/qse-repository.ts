import { desc, eq } from 'drizzle-orm';

import {
  addQseTime,
  createQse,
  markQseGuessed,
  nextReveal,
  passQseTurn,
  startQseTurns,
  pickCharacters,
  writeCharacter,
  type QseFinish,
  type QsePlayer,
  type QseRecipient,
  type QseSource,
  type QseState,
  type QseTurnSeconds,
} from '../domain/quem-sou-eu';
import { podeEscrever, podePassar } from '../domain/online/quem-sou-eu';
import { qseResultRows } from '../domain/qse-result';
import type { Random } from '../domain/random';
import { drawnIds, resetDictionaryCycle } from './dictionary-repository';
import { dictionaryDraws, dictionaryWords, qseGames, qseResults } from './schema';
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

/** Colocações finais da sessão (QSE-05.4), na ordem em que os jogos acabaram. */
export function sessionQseResultsQuery(db: Database, sessionId: number) {
  return db
    .select()
    .from(qseResults)
    .where(eq(qseResults.sessionId, sessionId))
    .orderBy(qseResults.id);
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
    finish?: QseFinish;
    oneDevice?: boolean;
    showWritten?: boolean;
    recipient?: QseRecipient;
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
    const state = createQse({ ...options, characters }, random);
    tx.insert(qseGames).values({ sessionId, state, previous: null }).onConflictDoNothing().run();
    return 'ok';
  });
}

/**
 * Aplica uma jogada e guarda o estado anterior para o desfazer (QSE-06.2). `elapsedMs`, o tempo
 * da vez que acaba, entra nos dois: desfeita a jogada, o tempo continua de onde estava. A jogada
 * que acaba o jogo guarda a colocação (QSE-05.4).
 */
function update(
  db: Database,
  sessionId: number,
  change: (state: QseState) => QseState,
  elapsedMs = 0,
): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const row = qseGameQuery(tx, sessionId).get();
    if (!row) return;
    const previous = addQseTime(row.state, elapsedMs);
    const state = change(previous);
    if (state === previous) return;
    tx.update(qseGames).set({ state, previous }).where(eq(qseGames.sessionId, sessionId)).run();
    const placement = previous.phase === 'fim' ? null : qseResultRows(state);
    if (placement) tx.insert(qseResults).values({ sessionId, placement }).run();
  });
}

/** QSE-02.2: personagem que `writerId` escreveu para o seu destinatário (QSE-01.7). */
export function writeQseCharacter(
  db: Database,
  sessionId: number,
  writerId: number,
  text: string,
): void {
  update(db, sessionId, (state) => writeCharacter(state, text, writerId));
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
    podeEscrever(state, playerId, step) ? writeCharacter(state, text, playerId) : state,
  );
}

/** QSE-04.2 e QSE-04.3: "Não" ou "Errou". */
export function passQse(db: Database, sessionId: number, elapsedMs: number): void {
  update(db, sessionId, passQseTurn, elapsedMs);
}

/** QSE-07.11: o convidado da vez passou a vez no próprio aparelho. */
export function passQseOnline(
  db: Database,
  sessionId: number,
  playerId: number,
  move: number,
  elapsedMs: number,
): void {
  if (!isSessionOpen(db, sessionId)) return;
  const state = qseGameQuery(db, sessionId).get()?.state;
  if (state && podePassar(state, playerId, move)) passQse(db, sessionId, elapsedMs);
}

/** QSE-04.4: "Acertou". */
export function guessedQse(db: Database, sessionId: number, elapsedMs: number): void {
  update(db, sessionId, markQseGuessed, elapsedMs);
}

/**
 * QSE-04.7: guarda o tempo usado até sair da tela ou minimizar o app. Não é uma jogada: o
 * "Desfazer" continua o mesmo. `moves` diz de qual vez é o tempo; o de outra vez não conta.
 */
export function saveQseTime(db: Database, sessionId: number, moves: number, ms: number): void {
  db.transaction((tx) => {
    const state = isSessionOpen(tx, sessionId) && qseGameQuery(tx, sessionId).get()?.state;
    if (!state || state.moves !== moves) return;
    tx.update(qseGames)
      .set({ state: addQseTime(state, ms) })
      .where(eq(qseGames.sessionId, sessionId))
      .run();
  });
}

/**
 * QSE-06.2: desfaz a última jogada (um nível só). Se ela acabou o jogo, a colocação sai do
 * histórico: é a última da sessão, que só tem um jogo por vez.
 */
export function undoQse(db: Database, sessionId: number): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const row = qseGameQuery(tx, sessionId).get();
    if (!row?.previous) return;
    if (row.state.phase === 'fim') {
      const last = tx
        .select({ id: qseResults.id })
        .from(qseResults)
        .where(eq(qseResults.sessionId, sessionId))
        .orderBy(desc(qseResults.id))
        .limit(1)
        .get();
      if (last) tx.delete(qseResults).where(eq(qseResults.id, last.id)).run();
    }
    tx.update(qseGames)
      .set({ state: row.previous, previous: null })
      .where(eq(qseGames.sessionId, sessionId))
      .run();
  });
}

/** QSE-06.3: tira o jogo da sessão. A colocação de um jogo que acabou já está guardada. */
export function endQse(db: Database, sessionId: number): void {
  assertSessionOpen(db, sessionId);
  db.delete(qseGames).where(eq(qseGames.sessionId, sessionId)).run();
}
