import { and, desc, eq, sql } from 'drizzle-orm';

import type { MatchState } from '../domain/match';
import {
  addGroupForbidden,
  beginForbiddenTurn,
  canPlayForbidden,
  canScoreHit,
  confirmForbiddenTurn,
  correctForbiddenWord,
  drawGroupForbidden,
  endForbiddenTurn,
  endsForbiddenTurn,
  forbiddenGameName,
  forbiddenMatchConfig,
  groupForbiddenBank,
  isSolo,
  markForbiddenWord,
  MIN_SOLO_PLAYERS,
  pauseForbiddenTurn,
  penaltyPoints,
  soloForbiddenBank,
  type ForbiddenConfig,
  type ForbiddenGame,
  type ForbiddenWord,
  type WordOutcome,
} from '../domain/palavra-proibida';
import type { Random } from '../domain/random';
import type { PlayerId, Teams } from '../domain/teams';
import { dictionaryWordCount, drawDictionaryWord } from './dictionary-repository';
import { MatchError, saveState, startMatch } from './matches-repository';
import { assertSessionOpen } from './open-session';
import { matches } from './schema';
import type { AppDatabase as Database } from './types';

export type StartForbiddenResult =
  | { ok: true; matchId: number }
  | { ok: false; error: 'teams' | 'players' | 'words' | 'alreadyPlaying' };

/**
 * PRO-01: começa a partida com os times do último sorteio ou, sem times (PRO-07), com todos. Com palavras do grupo (PRO-01.7),
 * elas ficam no estado da partida.
 */
export function startForbidden(
  db: Database,
  sessionId: number,
  setup: {
    players: readonly PlayerId[];
    teams: Teams;
    config: ForbiddenConfig;
    words?: readonly (ForbiddenWord & { playerId: PlayerId })[];
    /** Partida offline (RF-14.16). */
    oneDevice?: boolean;
  },
): StartForbiddenResult {
  const { players, teams, config } = setup;
  const solo = isSolo(setup);
  if (solo && players.length < MIN_SOLO_PLAYERS) return { ok: false, error: 'players' };
  if (!solo && !canPlayForbidden(teams)) return { ok: false, error: 'teams' };
  // A partida numera só os times com gente.
  const used = solo ? [] : teams.filter((team) => team.length > 0);
  const words = setup.words ?? [];
  const bank =
    config.groupWords === undefined
      ? undefined
      : solo
        ? soloForbiddenBank(words)
        : groupForbiddenBank(words, used);
  const total = bank
    ? bank.length
    : dictionaryWordCount(db, sessionId, {
        category: config.category,
        requireForbidden: !config.mime,
      }).total;
  if (total === 0) return { ok: false, error: 'words' };
  try {
    const matchId = startMatch(
      db,
      sessionId,
      {
        config: forbiddenMatchConfig(config, solo),
        players,
        teams: used,
        proibida: {
          config,
          turn: null,
          ...(bank ? { bank } : {}),
          ...(setup.oneDevice ? { oneDevice: true } : {}),
        },
      },
      { gameName: forbiddenGameName(config) },
    );
    return { ok: true, matchId };
  } catch (error) {
    if (error instanceof MatchError && error.code === 'alreadyPlaying') {
      return { ok: false, error: 'alreadyPlaying' };
    }
    throw error;
  }
}

function lastForbidden(db: Database, sessionId: number, mime: boolean): ForbiddenGame | null {
  const row = db
    .select({ state: matches.state })
    .from(matches)
    .where(
      and(
        eq(matches.sessionId, sessionId),
        sql`json_type(${matches.state}, '$.proibida') = 'object'`,
        sql`(json_type(${matches.state}, '$.proibida.config.mime') IS NOT NULL) = ${mime ? 1 : 0}`,
      ),
    )
    .orderBy(desc(matches.id))
    .limit(1)
    .get();
  return row?.state.proibida ?? null;
}

/** PRO-01.6: configuração da última partida da sessão, para jogar de novo. */
export function lastForbiddenConfig(
  db: Database,
  sessionId: number,
  mime = false,
): ForbiddenConfig | null {
  const config = lastForbidden(db, sessionId, mime)?.config;
  return config ? { ...config, penalty: penaltyPoints(config) } : null;
}

/** PRO-05.1: a última partida começou pela Partida offline? "Jogar de novo" mantém o modo. */
export function lastForbiddenOneDevice(db: Database, sessionId: number): boolean {
  const last = lastForbidden(db, sessionId, false);
  return !last || !!last.oneDevice;
}

/** Aplica uma mudança do jogo e salva na hora (RF-01.6). */
function update(
  db: Database,
  matchId: number,
  change: (state: MatchState, tx: Database, sessionId: number) => MatchState | null,
): boolean {
  return db.transaction((tx) => {
    const row = tx.select().from(matches).where(eq(matches.id, matchId)).get();
    if (!row) return false;
    assertSessionOpen(tx, row.sessionId);
    const next = change(row.state, tx, row.sessionId);
    if (!next) return false;
    if (next !== row.state) saveState(tx, matchId, next);
    return true;
  });
}

/**
 * Próxima palavra (RF-08.3). Se a categoria escolhida foi apagada no meio da partida, sorteia
 * de todas; as do grupo saem do estado da partida (PRO-01.7).
 * Null quando não há mais palavras.
 */
function drawWord(
  db: Database,
  sessionId: number,
  state: MatchState,
  random: Random,
): { state: MatchState; word: ForbiddenWord } | null {
  if (state.proibida?.bank) return drawGroupForbidden(state, random);
  const config = state.proibida?.config;
  const requireForbidden = !config?.mime;
  const drawn =
    drawDictionaryWord(
      db,
      sessionId,
      { category: config?.category ?? null, requireForbidden },
      random,
    ) ?? drawDictionaryWord(db, sessionId, { category: null, requireForbidden }, random);
  const forbidden = drawn && requireForbidden ? drawn.word.forbidden : [];
  return drawn && { state, word: { text: drawn.word.text, forbidden } };
}

/** PRO-01.8: o grupo escreveu palavras novas no meio da partida. */
export function addGroupWords(
  db: Database,
  matchId: number,
  words: Parameters<typeof addGroupForbidden>[1],
): void {
  update(db, matchId, (state) => addGroupForbidden(state, words));
}

/** PRO-02.2: revela a primeira palavra da vez. Falso se não há palavras. */
export function beginTurn(db: Database, matchId: number, random: Random = Math.random): boolean {
  return update(db, matchId, (state, tx, sessionId) => {
    const game = state.proibida;
    if (state.status !== 'playing' || !game || game.turn) return state;
    const drawn = drawWord(tx, sessionId, state, random);
    return drawn && beginForbiddenTurn(drawn.state, drawn.word);
  });
}

/** PRO-03: registra a palavra atual e sorteia a próxima; sem palavras, a vez acaba. */
export function markWord(
  db: Database,
  matchId: number,
  outcome: WordOutcome,
  leftMs: number,
  random: Random = Math.random,
  by?: PlayerId,
): void {
  update(db, matchId, (state, tx, sessionId) => {
    const game = state.proibida;
    if (state.status !== 'playing' || !game?.turn || game.turn.over) return state;
    if (outcome === 'hit' && !canScoreHit(state, by)) return state;
    // Sem sortear à toa: a palavra não sairia de novo na sessão (RF-08.3).
    const drawn = endsForbiddenTurn(game, outcome) ? null : drawWord(tx, sessionId, state, random);
    return markForbiddenWord(drawn?.state ?? state, outcome, drawn?.word ?? null, leftMs, by);
  });
}

/** PRO-03.6: guarda o tempo que falta. */
export function pauseTurn(db: Database, matchId: number, leftMs: number): void {
  update(db, matchId, (state) => pauseForbiddenTurn(state, leftMs));
}

/** PRO-04.1: tempo esgotado. */
export function endTurn(db: Database, matchId: number): void {
  update(db, matchId, endForbiddenTurn);
}

/** PRO-04.2: corrige uma palavra na conferência. */
export function correctWord(
  db: Database,
  matchId: number,
  index: number,
  outcome: WordOutcome,
  by?: PlayerId,
): void {
  update(db, matchId, (state) => correctForbiddenWord(state, index, outcome, by));
}

/** PRO-04.4: confirma os pontos e passa a vez. */
export function confirmTurn(db: Database, matchId: number): void {
  update(db, matchId, confirmForbiddenTurn);
}
