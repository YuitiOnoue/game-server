import { and, asc, desc, eq, sql } from 'drizzle-orm';

import {
  addPlayerToMatch,
  applyAction,
  createMatch,
  rememberDepartedName,
  returnPlayerToMatch,
  updateMatchSettings,
  type MatchAction,
  type MatchSettingsChange,
  type MatchSetupError,
  type MatchState,
  type NewMatch,
} from '../domain/match';
import { findDeparted, type DepartedPlayer } from '../domain/player-departure';
import { removeTop5Player } from '../domain/meu-top-5';
import { removeForbiddenPlayer } from '../domain/palavra-proibida';
import { normalizeGameName } from '../domain/external-result';
import { sameGame } from '../domain/active-matches';
import { applySettingsToPreset } from './presets-repository';
import { matches } from './schema';
import { assertSessionOpen } from './open-session';
import type { AppDatabase as Database } from './types';

/**
 * Partidas de placar em andamento da sessão, da mais antiga para a mais recente
 * (RF-01.3: várias ao mesmo tempo, uma por jogo).
 */
export function activeMatchesQuery(db: Database, sessionId: number) {
  return db
    .select()
    .from(matches)
    .where(and(eq(matches.sessionId, sessionId), eq(matches.status, 'playing')))
    .orderBy(asc(matches.id));
}

/** Partida em andamento do mesmo jogo (mesmo nome, RF-01.3), se houver. */
export function activeMatchOfGame(
  db: Database,
  sessionId: number,
  gameName: string | null,
  exceptId?: number,
) {
  return activeMatchesQuery(db, sessionId)
    .all()
    .find((row) => row.id !== exceptId && sameGame(row.gameName, gameName));
}

/** Partidas encerradas da sessão, da mais recente para a mais antiga (base do RF-01.8). */
export function finishedMatchesQuery(db: Database, sessionId: number) {
  return db
    .select()
    .from(matches)
    .where(and(eq(matches.sessionId, sessionId), eq(matches.status, 'finished')))
    .orderBy(desc(matches.id));
}

export class MatchReopenConflict extends Error {
  constructor(readonly activeMatchId: number) {
    super('Já há uma partida deste jogo em andamento.');
  }
}

export class MatchError extends Error {
  constructor(readonly code: MatchSetupError | 'alreadyPlaying') {
    super(code);
  }
}

/** Nome do jogo (ranking, RF-02.3.2) e preset de onde veio a configuração (RF-10.4). */
export type MatchOrigin = { gameName?: string; presetId?: number | null };

/**
 * Inicia uma partida na sessão (RF-01.3). Falha se já houver uma em andamento do
 * mesmo jogo (uma por jogo). Retorna o id.
 */
export function startMatch(
  db: Database,
  sessionId: number,
  setup: NewMatch,
  origin: MatchOrigin = {},
): number {
  return db.transaction((tx) => {
    assertSessionOpen(tx, sessionId);
    if (activeMatchOfGame(tx, sessionId, origin.gameName ?? '')) {
      throw new MatchError('alreadyPlaying');
    }
    const created = createMatch(setup);
    if (!created.ok) throw new MatchError(created.error);
    return tx
      .insert(matches)
      .values({
        sessionId,
        state: created.match,
        gameName: normalizeGameName(origin.gameName ?? ''),
        presetId: origin.presetId ?? null,
      })
      .returning({ id: matches.id })
      .get().id;
  });
}

export function saveState(db: Database, matchId: number, state: MatchState): void {
  const finished = state.status === 'finished';
  db.update(matches)
    .set({ state, status: state.status, finishedAt: finished ? new Date() : null })
    .where(eq(matches.id, matchId))
    .run();
}

/**
 * Aplica uma ação e salva na hora (RF-01.6). Desfazer o fim da partida a reabre.
 * Retorna o estado novo.
 */
export function applyMatchAction(db: Database, matchId: number, action: MatchAction): MatchState {
  return db.transaction((tx) => {
    const row = tx.select().from(matches).where(eq(matches.id, matchId)).get();
    if (!row) throw new Error('Partida não encontrada.');
    assertSessionOpen(tx, row.sessionId);
    const next = applyAction(row.state, action);
    // RF-01.3, RF-11.2: desfazer o fim também está sujeito a uma partida por jogo.
    if (row.status === 'finished' && next.status === 'playing') {
      const active = activeMatchOfGame(tx, row.sessionId, row.gameName, row.id);
      if (active) throw new MatchReopenConflict(active.id);
    }
    if (next !== row.state) saveState(tx, matchId, next);
    return next;
  });
}

/**
 * Muda a configuração da partida em andamento (RF-10.5). Com `saveToPreset`, a mudança
 * também vai para o preset de onde a partida veio.
 */
export function changeMatchSettings(
  db: Database,
  matchId: number,
  change: MatchSettingsChange,
  saveToPreset = false,
): MatchState {
  return db.transaction((tx) => {
    const row = tx.select().from(matches).where(eq(matches.id, matchId)).get();
    if (!row) throw new Error('Partida não encontrada.');
    assertSessionOpen(tx, row.sessionId);
    const next = updateMatchSettings(row.state, change);
    if (next !== row.state) saveState(tx, matchId, next);
    if (saveToPreset && row.presetId != null) applySettingsToPreset(tx, row.presetId, change);
    return next;
  });
}

/**
 * Ajusta as partidas em andamento quando um jogador sai da sessão (RF-01.7).
 * Chamado dentro da transação que remove o jogador.
 */
export function onPlayerRemoved(
  db: Database,
  sessionId: number,
  playerId: number,
  name?: string,
): void {
  assertSessionOpen(db, sessionId);
  if (name != null) {
    // Partidas encerradas guardam o nome de quem saiu, para o resumo (RF-01.8) e o
    // histórico (RF-09.1) continuarem legíveis.
    for (const finished of finishedMatchesQuery(db, sessionId).all()) {
      const next = rememberDepartedName(finished.state, playerId, name);
      if (next !== finished.state) {
        db.update(matches).set({ state: next }).where(eq(matches.id, finished.id)).run();
      }
    }
  }
  for (const row of activeMatchesQuery(db, sessionId).all()) {
    const removed = removeForbiddenPlayer(row.state, playerId, name);
    const next = removed === row.state ? removed : removeTop5Player(removed, playerId, Date.now());
    if (next !== row.state) saveState(db, row.id, next);
  }
}

/** Time e pontos de quem chega numa partida em andamento (RF-01.7). */
export type NewcomerOptions = { team?: number; points?: number };

/**
 * Coloca nas partidas em andamento um jogador que chegou (RF-01.7), com o time e os
 * pontos informados para cada partida (pelo id). No modo por jogador ele entra
 * sozinho; nos modos por time é preciso informar o time (sem time, fica fora daquela
 * partida até a tela perguntar).
 */
export function onPlayerAdded(
  db: Database,
  sessionId: number,
  playerId: number,
  options: Record<number, NewcomerOptions> = {},
): void {
  assertSessionOpen(db, sessionId);
  for (const row of activeMatchesQuery(db, sessionId).all()) {
    // TOP-01.5: quem chega joga a partir da próxima partida.
    if (row.state.top5) continue;
    const own = options[row.id] ?? {};
    const { turnUnit } = row.state.config;
    if ((turnUnit === 'team' || turnUnit === 'teamRotation') && own.team == null) continue;
    const next = addPlayerToMatch(row.state, playerId, own);
    if (next !== row.state) saveState(db, row.id, next);
  }
}

/**
 * Quem saiu de uma partida de placar em andamento com este nome e pode voltar com os pontos
 * (RF-01.7). `presentIds` são os jogadores que estão na sessão agora.
 */
export function departedPlayerByName(
  db: Database,
  sessionId: number,
  name: string,
  presentIds: readonly number[],
): DepartedPlayer | null {
  return findDeparted(activeMatchesQuery(db, sessionId).all(), name, presentIds);
}

/** Devolve às partidas em andamento quem tinha saído (RF-01.7), com o mesmo id. */
export function onPlayerReturned(db: Database, sessionId: number, playerId: number): void {
  assertSessionOpen(db, sessionId);
  for (const row of activeMatchesQuery(db, sessionId).all()) {
    // TOP-01.5: no Meu top 5, só a partir da próxima partida.
    if (row.state.top5) continue;
    saveState(db, row.id, returnPlayerToMatch(row.state, playerId));
  }
}

export function matchByIdQuery(db: Database, matchId: number) {
  return db.select().from(matches).where(eq(matches.id, matchId)).limit(1);
}

/** Todas as partidas da sessão, na ordem em que começaram (RF-01.8). */
export function sessionMatchesQuery(db: Database, sessionId: number) {
  return db.select().from(matches).where(eq(matches.sessionId, sessionId)).orderBy(asc(matches.id));
}

/**
 * RF-01.12: resultado mais recente com colocação. Cópias antigas podem não
 * ter a data de término, então esses registros usam a data de criação.
 */
export function lastMatchWithPlacementQuery(db: Database, sessionId: number) {
  return db
    .select({ state: matches.state })
    .from(matches)
    .where(
      and(
        eq(matches.sessionId, sessionId),
        eq(matches.status, 'finished'),
        sql`COALESCE(json_extract(${matches.state}, '$.config.table.score'),1) = 1`,
        sql`json_type(${matches.state}, '$.result') = 'object'`,
        sql`COALESCE(json_extract(${matches.state}, '$.result.stopped'), 0) = 0`,
      ),
    )
    .orderBy(desc(sql`COALESCE(${matches.finishedAt}, ${matches.createdAt})`), desc(matches.id))
    .limit(1);
}
