import { and, asc, desc, eq } from 'drizzle-orm';

import {
  addPlayerToMatch,
  applyAction,
  createMatch,
  rememberDepartedName,
  removePlayerFromMatch,
  updateMatchSettings,
  type MatchAction,
  type MatchSettingsChange,
  type MatchSetupError,
  type MatchState,
  type NewMatch,
} from '../domain/match';
import { normalizeGameName } from '../domain/external-result';
import { applySettingsToPreset } from './presets-repository';
import { matches } from './schema';
import type { AppDatabase as Database } from './types';

/** Partida em andamento da sessão, se houver (no máximo uma). */
export function activeMatchQuery(db: Database, sessionId: number) {
  return db
    .select()
    .from(matches)
    .where(and(eq(matches.sessionId, sessionId), eq(matches.status, 'playing')))
    .orderBy(desc(matches.id))
    .limit(1);
}

/** Partidas encerradas da sessão, da mais recente para a mais antiga (base do RF-01.8). */
export function finishedMatchesQuery(db: Database, sessionId: number) {
  return db
    .select()
    .from(matches)
    .where(and(eq(matches.sessionId, sessionId), eq(matches.status, 'finished')))
    .orderBy(desc(matches.id));
}

export class MatchError extends Error {
  constructor(readonly code: MatchSetupError | 'alreadyPlaying') {
    super(code);
  }
}

/** Nome do jogo (ranking, RF-02.3.2) e preset de onde veio a configuração (RF-10.4). */
export type MatchOrigin = { gameName?: string; presetId?: number | null };

/**
 * Inicia uma partida na sessão (RF-01.3). Falha se já houver uma em andamento
 * (suposição: uma partida por vez). Retorna o id.
 */
export function startMatch(
  db: Database,
  sessionId: number,
  setup: NewMatch,
  origin: MatchOrigin = {},
): number {
  return db.transaction((tx) => {
    if (activeMatchQuery(tx, sessionId).get()) throw new MatchError('alreadyPlaying');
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

function saveState(db: Database, matchId: number, state: MatchState): void {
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
    const next = applyAction(row.state, action);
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
    const next = updateMatchSettings(row.state, change);
    if (next !== row.state) saveState(tx, matchId, next);
    if (saveToPreset && row.presetId != null) applySettingsToPreset(tx, row.presetId, change);
    return next;
  });
}

/**
 * Ajusta a partida em andamento quando um jogador sai da sessão (RF-01.7).
 * Chamado dentro da transação que remove o jogador.
 */
export function onPlayerRemoved(
  db: Database,
  sessionId: number,
  playerId: number,
  name?: string,
): void {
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
  const row = activeMatchQuery(db, sessionId).get();
  if (!row) return;
  const next = removePlayerFromMatch(row.state, playerId, name);
  if (next !== row.state) saveState(db, row.id, next);
}

/**
 * Coloca na partida em andamento um jogador que chegou (RF-01.7), com os pontos
 * informados. No modo por jogador ele entra sozinho; nos modos por time é preciso
 * informar o time (sem time, fica fora da partida até a tela perguntar).
 */
export function onPlayerAdded(
  db: Database,
  sessionId: number,
  playerId: number,
  options: { team?: number; points?: number } = {},
): void {
  const row = activeMatchQuery(db, sessionId).get();
  if (!row) return;
  const { turnUnit } = row.state.config;
  if ((turnUnit === 'team' || turnUnit === 'teamRotation') && options.team == null) return;
  const next = addPlayerToMatch(row.state, playerId, options);
  if (next !== row.state) saveState(db, row.id, next);
}

export function matchByIdQuery(db: Database, matchId: number) {
  return db.select().from(matches).where(eq(matches.id, matchId)).limit(1);
}

/** Todas as partidas da sessão, na ordem em que começaram (RF-01.8). */
export function sessionMatchesQuery(db: Database, sessionId: number) {
  return db.select().from(matches).where(eq(matches.sessionId, sessionId)).orderBy(asc(matches.id));
}
