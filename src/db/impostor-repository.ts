import { and, asc, desc, eq } from 'drizzle-orm';

import {
  answerGuess,
  applyVote,
  buildWordList,
  cancelClosedVote,
  configErrorMessage,
  castBallot,
  saveTimer,
  startClosedVote,
  undo,
  confirmReveal,
  createGame,
  dismissNotice,
  endByGroup,
  guessDuringRound,
  type GuessError,
  normalizeConfig,
  type ConfigError,
  type ImpostorConfig,
  type ImpostorGame,
  type SecretWord,
} from '../domain/impostor';
import { aplicarAcaoImpostor, type AcaoImpostor } from '../domain/online/impostor';
import type { Random } from '../domain/random';
import type { PlayerId } from '../domain/teams';
import { dictionaryWordsQuery, drawDictionaryWord } from './dictionary-repository';
import { impostorGames, impostorSettings } from './schema';
import { sessionPlayersQuery } from './sessions-repository';
import { assertSessionOpen, isSessionOpen } from './open-session';
import type { AppDatabase as Database } from './types';
import { addBankWord, drawBankWord, remainingBankWordsQuery } from './word-bank-repository';

function settingsRow(db: Database, sessionId: number) {
  return db.select().from(impostorSettings).where(eq(impostorSettings.sessionId, sessionId)).get();
}

function sessionPlayerIds(db: Database, sessionId: number): number[] {
  return sessionPlayersQuery(db, sessionId)
    .all()
    .map((p) => p.id);
}

/**
 * Última configuração usada na sessão, já ajustada aos jogadores atuais (IMP-01.9).
 * Sem configuração salva, devolve o padrão.
 */
export function loadImpostorConfig(db: Database, sessionId: number): ImpostorConfig {
  return normalizeConfig(settingsRow(db, sessionId)?.config, sessionPlayerIds(db, sessionId));
}

/**
 * Configuração com que a próxima partida começa: a de um preset do Impostor escolhido
 * na Partida offline ou online (RF-10.9) ou, sem ele, a última usada (IMP-01.9).
 */
export function loadStartConfig(db: Database, sessionId: number): ImpostorConfig {
  const row = settingsRow(db, sessionId);
  return normalizeConfig(row?.nextConfig ?? row?.config, sessionPlayerIds(db, sessionId));
}

/** Salva a configuração como a última usada (IMP-01.9) e começa com ela. */
export function saveImpostorConfig(db: Database, sessionId: number, config: ImpostorConfig): void {
  assertSessionOpen(db, sessionId);
  db.insert(impostorSettings)
    .values({ sessionId, config, nextConfig: null })
    .onConflictDoUpdate({ target: impostorSettings.sessionId, set: { config, nextConfig: null } })
    .run();
}

/**
 * Começar por um preset do Impostor (RF-10.9): a próxima partida usa esta configuração,
 * e a última usada (IMP-01.9) continua a mesma.
 */
export function saveNextImpostorConfig(
  db: Database,
  sessionId: number,
  config: ImpostorConfig,
): void {
  db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    const last = loadImpostorConfig(tx, sessionId);
    tx.insert(impostorSettings)
      .values({ sessionId, config: last, nextConfig: config })
      .onConflictDoUpdate({ target: impostorSettings.sessionId, set: { nextConfig: config } })
      .run();
  });
}

/** Partida de Impostor em andamento na sessão, se houver (no máximo uma). */
export function activeImpostorGameQuery(db: Database, sessionId: number) {
  return db
    .select()
    .from(impostorGames)
    .where(and(eq(impostorGames.sessionId, sessionId), eq(impostorGames.status, 'playing')))
    .orderBy(desc(impostorGames.id))
    .limit(1);
}

export function impostorGameByIdQuery(db: Database, gameId: number) {
  return db.select().from(impostorGames).where(eq(impostorGames.id, gameId)).limit(1);
}

export type ImpostorErrorCode = ConfigError | 'alreadyPlaying' | 'noWords' | 'noDictionaryWords';

export function impostorErrorMessage(code: ImpostorErrorCode): string {
  if (code === 'alreadyPlaying')
    return 'Já existe uma partida de Impostor em andamento nesta sessão.';
  if (code === 'noDictionaryWords') return 'Não há palavras nessa categoria do dicionário.';
  if (code === 'noWords')
    return 'Não há palavras no banco da sessão. Façam uma nova rodada de palavras.';
  return configErrorMessage[code];
}

export class ImpostorError extends Error {
  constructor(readonly code: ImpostorErrorCode) {
    super(code);
  }
}

/**
 * Começa uma partida com a configuração da sessão (a do preset escolhido, RF-10.9, ou a
 * última usada, IMP-01.9) e a palavra informada
 * (IMP-02.1). Falha se já houver uma em andamento. Retorna o id.
 */
export function startImpostorGame(
  db: Database,
  sessionId: number,
  word: SecretWord,
  random: Random = Math.random,
  wordList: { category: string; words: string[] } | null = null,
): number {
  return db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    if (activeImpostorGameQuery(tx, sessionId).get()) throw new ImpostorError('alreadyPlaying');
    const rows = sessionPlayersQuery(tx, sessionId).all();
    const created = createGame({
      config: loadStartConfig(tx, sessionId),
      players: rows.map((p) => p.id),
      word,
      random,
      wordList,
      names: Object.fromEntries(rows.map((p) => [p.id, p.name])),
    });
    if (!created.ok) throw new ImpostorError(created.error);
    // A configuração do preset (RF-10.9) vale só para esta partida.
    tx.update(impostorSettings)
      .set({ nextConfig: null })
      .where(eq(impostorSettings.sessionId, sessionId))
      .run();
    return tx
      .insert(impostorGames)
      .values({ sessionId, state: created.game })
      .returning({ id: impostorGames.id })
      .get().id;
  });
}

function saveState(db: Database, gameId: number, state: ImpostorGame): void {
  const finished = state.phase === 'finished';
  db.update(impostorGames)
    .set({
      state,
      status: finished ? 'finished' : 'playing',
      finishedAt: finished ? new Date() : null,
    })
    .where(eq(impostorGames.id, gameId))
    .run();
}

/**
 * Aplica uma mudança de estado e salva na hora (IMP-08.1). Retorna o estado novo.
 */
export function updateImpostorGame(
  db: Database,
  gameId: number,
  change: (game: ImpostorGame) => ImpostorGame,
): ImpostorGame {
  return db.transaction((tx) => {
    const row = impostorGameByIdQuery(tx, gameId).get();
    if (!row) throw new Error('Partida não encontrada.');
    assertSessionOpen(tx, row.sessionId);
    if (row.status !== 'playing') return row.state;
    const next = change(row.state);
    if (next !== row.state) saveState(tx, gameId, next);
    return next;
  });
}

/** "Confirmar" na tela de revelação (IMP-02.2) do jogador mostrado (o próximo, sem `playerId`). */
export function confirmImpostorReveal(
  db: Database,
  gameId: number,
  playerId?: PlayerId,
  random: Random = Math.random,
): ImpostorGame {
  return updateImpostorGame(db, gameId, (game) => confirmReveal(game, random, playerId));
}

/** Resposta do aparelho de um jogador no modo online (IMP-10.1, IMP-10.4). Salva na hora. */
export function applyImpostorOnline(
  db: Database,
  gameId: number,
  playerId: PlayerId,
  acao: AcaoImpostor,
  random: Random = Math.random,
): ImpostorGame {
  return updateImpostorGame(db, gameId, (game) =>
    aplicarAcaoImpostor(game, playerId, acao, random),
  );
}

/** Resultado da votação aberta: o eliminado ou `null` para ninguém (IMP-05.1). */
export function voteImpostor(
  db: Database,
  gameId: number,
  eliminatedId: PlayerId | null,
  random: Random = Math.random,
): ImpostorGame {
  return updateImpostorGame(db, gameId, (game) => applyVote(game, eliminatedId, random));
}

/** "O impostor acertou a palavra?" na tela de eliminação (IMP-05.4). */
export function answerImpostorGuess(
  db: Database,
  gameId: number,
  correct: boolean,
  random: Random = Math.random,
): ImpostorGame {
  return updateImpostorGame(db, gameId, (game) => answerGuess(game, correct, random));
}

/**
 * "Impostor vai adivinhar" durante a rodada (IMP-04.5). Se o jogador não for
 * impostor, nada é salvo e o erro volta para a tela avisar.
 */
export function guessImpostorDuringRound(
  db: Database,
  gameId: number,
  playerId: PlayerId,
  correct: boolean,
  random: Random = Math.random,
): GuessError | null {
  let error: GuessError | null = null;
  updateImpostorGame(db, gameId, (game) => {
    const outcome = guessDuringRound(game, playerId, correct, random);
    if (outcome.ok) return outcome.game;
    error = outcome.error;
    return game;
  });
  return error;
}

/** O grupo viu o aviso de eliminação e segue (IMP-05.4). */
export function dismissImpostorNotice(db: Database, gameId: number): ImpostorGame {
  return db.transaction((tx) => {
    const row = impostorGameByIdQuery(tx, gameId).get();
    if (!row) throw new Error('Partida não encontrada.');
    assertSessionOpen(tx, row.sessionId);
    const next = dismissNotice(row.state);
    // Vale também depois do fim da partida: o aviso antecede o resultado.
    if (next !== row.state)
      tx.update(impostorGames).set({ state: next }).where(eq(impostorGames.id, gameId)).run();
    return next;
  });
}

/** IMP-01.10: "Encerrar" no "Mais uma rodada?" da duração dinâmica: os impostores vencem. */
export function endImpostorByGroup(db: Database, gameId: number): ImpostorGame {
  return updateImpostorGame(db, gameId, endByGroup);
}

/** Encerra a partida sem resultado. */
export function cancelImpostorGame(db: Database, gameId: number): void {
  db.transaction((tx) => {
    const row = impostorGameByIdQuery(tx, gameId).get();
    if (!row) return;
    assertSessionOpen(tx, row.sessionId);
    tx.update(impostorGames)
      .set({ status: 'cancelled', finishedAt: new Date() })
      .where(and(eq(impostorGames.id, gameId), eq(impostorGames.status, 'playing')))
      .run();
  });
}

/** Partidas de Impostor encerradas com resultado, na ordem em que começaram (IMP-07.2). */
export function finishedImpostorGamesQuery(db: Database, sessionId: number) {
  return db
    .select()
    .from(impostorGames)
    .where(and(eq(impostorGames.sessionId, sessionId), eq(impostorGames.status, 'finished')))
    .orderBy(asc(impostorGames.id));
}

/** Quantas palavras do banco da sessão ainda não foram sorteadas (IMP-03.6). */
export function remainingWordsQuery(db: Database, sessionId: number) {
  return remainingBankWordsQuery(db, { game: 'impostor', sessionId });
}

export function remainingWordCount(db: Database, sessionId: number): number {
  return remainingWordsQuery(db, sessionId).get()?.count ?? 0;
}

/** Guarda no banco da sessão a palavra que um jogador escreveu (IMP-03.1, IMP-03.5). */
export function addImpostorWord(db: Database, sessionId: number, word: SecretWord): void {
  addBankWord(db, { game: 'impostor', sessionId }, word);
}

/**
 * Modo jogadores: sorteia uma palavra do banco que ainda não saiu, marca como
 * sorteada e começa a partida (IMP-03.2, IMP-03.3). Sem palavras, falha com
 * `noWords` (IMP-03.7).
 */
export function startImpostorGameFromBank(
  db: Database,
  sessionId: number,
  random: Random = Math.random,
): number {
  return db.transaction((tx) => {
    const picked = drawBankWord(tx, { game: 'impostor', sessionId }, random);
    if (!picked) throw new ImpostorError('noWords');
    return startImpostorGame(
      tx,
      sessionId,
      { text: picked.text, hint: picked.hint, authorId: picked.authorId },
      random,
    );
  });
}

/** IMP-05.2: começa a votação fechada. */
export function startImpostorClosedVote(db: Database, gameId: number): ImpostorGame {
  return updateImpostorGame(db, gameId, startClosedVote);
}

/** Volta para a rodada, se ninguém votou ainda. */
export function cancelImpostorClosedVote(db: Database, gameId: number): ImpostorGame {
  return updateImpostorGame(db, gameId, cancelClosedVote);
}

/** Voto secreto do eleitor mostrado (IMP-05.2; o da vez, sem `voterId`). Salvo na hora (IMP-08.1). */
export function castImpostorBallot(
  db: Database,
  gameId: number,
  targetId: PlayerId,
  voterId?: PlayerId,
  random: Random = Math.random,
): ImpostorGame {
  return updateImpostorGame(db, gameId, (game) => castBallot(game, targetId, random, voterId));
}

/** IMP-08.1: guarda quanto falta no timer, para retomar pausado. */
export function saveImpostorTimer(db: Database, gameId: number, leftMs: number): void {
  db.transaction((tx) => {
    const row = impostorGameByIdQuery(tx, gameId).get();
    if (!row || row.status !== 'playing' || !isSessionOpen(tx, row.sessionId)) return;
    const next = saveTimer(row.state, leftMs);
    if (next !== row.state) saveState(tx, gameId, next);
  });
}

/**
 * IMP-06.4: desfaz a última eliminação ou resposta de palpite. Também reabre uma
 * partida que acabou por causa dela, se não houver outra em andamento.
 */
export function undoImpostor(db: Database, gameId: number): ImpostorGame {
  return db.transaction((tx) => {
    const row = impostorGameByIdQuery(tx, gameId).get();
    if (!row || row.status === 'cancelled') throw new Error('Partida não encontrada.');
    assertSessionOpen(tx, row.sessionId);
    if (row.status === 'finished' && activeImpostorGameQuery(tx, row.sessionId).get())
      return row.state;
    const next = undo(row.state);
    if (next !== row.state) saveState(tx, gameId, next);
    return next;
  });
}

/**
 * Modo dicionário (IMP-01.11, RF-08.6): sorteia uma palavra da categoria escolhida
 * (ou de todas) que ainda não saiu na sessão e começa a partida. A dica só é exigida
 * quando o impostor a recebe (IMP-01.3). Com a lista de palavras (IMP-01.12), guarda
 * as palavras da categoria da palavra sorteada.
 */
export function startImpostorGameFromDictionary(
  db: Database,
  sessionId: number,
  random: Random = Math.random,
): { gameId: number; restarted: boolean } {
  return db.transaction((tx) => {
    const config = loadStartConfig(tx, sessionId);
    const requireHint = config.impostorGetsHint;
    const drawn = drawDictionaryWord(
      tx,
      sessionId,
      { category: config.dictionaryCategory, requireHint },
      random,
    );
    if (!drawn) throw new ImpostorError('noDictionaryWords');
    const category = drawn.word.category;
    const wordList = config.wordList
      ? buildWordList(
          category,
          dictionaryWordsQuery(tx)
            .all()
            .filter((w) => w.category === category && (!requireHint || !!w.hint))
            .map((w) => w.text),
          drawn.word.text,
        )
      : null;
    const gameId = startImpostorGame(
      tx,
      sessionId,
      { text: drawn.word.text, hint: drawn.word.hint ?? '', authorId: null },
      random,
      wordList,
    );
    return { gameId, restarted: drawn.restarted };
  });
}
