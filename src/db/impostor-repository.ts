import { and, desc, eq } from 'drizzle-orm';

import {
  answerGuess,
  applyVote,
  confirmReveal,
  createGame,
  dismissNotice,
  guessDuringRound,
  type GuessError,
  normalizeConfig,
  type ConfigError,
  type ImpostorConfig,
  type ImpostorGame,
  type SecretWord,
} from '../domain/impostor';
import type { Random } from '../domain/random';
import type { PlayerId } from '../domain/teams';
import { impostorGames, impostorSettings } from './schema';
import { sessionPlayersQuery } from './sessions-repository';
import type { AppDatabase as Database } from './types';

/**
 * Última configuração usada na sessão, já ajustada aos jogadores atuais (IMP-01.9).
 * Sem configuração salva, devolve o padrão.
 */
export function loadImpostorConfig(db: Database, sessionId: number): ImpostorConfig {
  const row = db
    .select()
    .from(impostorSettings)
    .where(eq(impostorSettings.sessionId, sessionId))
    .get();
  const players = sessionPlayersQuery(db, sessionId)
    .all()
    .map((p) => p.id);
  return normalizeConfig(row?.config, players);
}

export function saveImpostorConfig(db: Database, sessionId: number, config: ImpostorConfig): void {
  db.insert(impostorSettings)
    .values({ sessionId, config })
    .onConflictDoUpdate({ target: impostorSettings.sessionId, set: { config } })
    .run();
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

export class ImpostorError extends Error {
  constructor(readonly code: ConfigError | 'alreadyPlaying') {
    super(code);
  }
}

/**
 * Começa uma partida com a configuração salva da sessão e a palavra informada
 * (IMP-02.1). Falha se já houver uma em andamento. Retorna o id.
 */
export function startImpostorGame(
  db: Database,
  sessionId: number,
  word: SecretWord,
  random: Random = Math.random,
): number {
  return db.transaction((tx) => {
    if (activeImpostorGameQuery(tx, sessionId).get()) throw new ImpostorError('alreadyPlaying');
    const players = sessionPlayersQuery(tx, sessionId)
      .all()
      .map((p) => p.id);
    const created = createGame({ config: loadImpostorConfig(tx, sessionId), players, word, random });
    if (!created.ok) throw new ImpostorError(created.error);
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
    .set({ state, status: finished ? 'finished' : 'playing', finishedAt: finished ? new Date() : null })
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
    if (row.status !== 'playing') return row.state;
    const next = change(row.state);
    if (next !== row.state) saveState(tx, gameId, next);
    return next;
  });
}

/** "Confirmar" na tela de revelação (IMP-02.2). */
export function confirmImpostorReveal(
  db: Database,
  gameId: number,
  random: Random = Math.random,
): ImpostorGame {
  return updateImpostorGame(db, gameId, (game) => confirmReveal(game, random));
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
    const next = dismissNotice(row.state);
    // Vale também depois do fim da partida: o aviso antecede o resultado.
    if (next !== row.state) tx.update(impostorGames).set({ state: next }).where(eq(impostorGames.id, gameId)).run();
    return next;
  });
}

/** Encerra a partida sem resultado. */
export function cancelImpostorGame(db: Database, gameId: number): void {
  db.update(impostorGames)
    .set({ status: 'cancelled', finishedAt: new Date() })
    .where(and(eq(impostorGames.id, gameId), eq(impostorGames.status, 'playing')))
    .run();
}
