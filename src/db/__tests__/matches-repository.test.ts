/**
 * @jest-environment node
 */
import { DEFAULT_SCORING, totals } from '../../domain/scoring';
import { DEFAULT_TURN_RULES } from '../../domain/turns';
import type { MatchConfig } from '../../domain/match';
import {
  activeMatchesQuery,
  applyMatchAction,
  finishedMatchesQuery,
  MatchError,
  MatchReopenConflict,
  matchByIdQuery,
  sessionMatchesQuery,
  startMatch,
} from '../matches-repository';
import {
  addPlayer,
  createSession,
  deleteArchivedSession,
  archiveSession,
  removePlayer,
  sessionPlayersQuery,
} from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

const config: MatchConfig = {
  turnUnit: 'player',
  rules: DEFAULT_TURN_RULES,
  scoring: { ...DEFAULT_SCORING, win: { winner: 'highest', end: { type: 'score', target: 5 } } },
};

let db: AppDatabase;
let sessionId: number;
let ids: number[];

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Noite', ['Ana', 'Bruno', 'Carla']);
  ids = sessionPlayersQuery(db, sessionId)
    .all()
    .map((p) => p.id);
});

const start = () => startMatch(db, sessionId, { config, players: ids, teams: [] });

it('inicia, salva cada ação e retoma do banco (RF-01.6)', () => {
  const id = start();
  applyMatchAction(db, id, { type: 'addPoints', key: `p:${ids[0]}`, delta: 2 });
  applyMatchAction(db, id, { type: 'pass' });
  const row = activeMatchesQuery(db, sessionId).get();
  expect(row?.id).toBe(id);
  expect(totals(row!.state.score)[`p:${ids[0]}`]).toBe(2);
  expect(row!.state.turns.current).toBe(1);
  expect(row!.state.undo?.action).toBe('pass');
});

it('permite várias partidas em andamento, uma por jogo (RF-01.3)', () => {
  start();
  expect(start).toThrow(MatchError);
  const truco = startMatch(
    db,
    sessionId,
    { config, players: ids, teams: [] },
    { gameName: 'Truco' },
  );
  expect(() =>
    startMatch(db, sessionId, { config, players: ids, teams: [] }, { gameName: ' truco' }),
  ).toThrow(MatchError);
  startMatch(db, sessionId, { config, players: ids, teams: [] }, { gameName: 'Uno' });
  expect(activeMatchesQuery(db, sessionId).all()).toHaveLength(3);
  applyMatchAction(db, truco, { type: 'finish' });
  startMatch(db, sessionId, { config, players: ids, teams: [] }, { gameName: 'Truco' });
  expect(activeMatchesQuery(db, sessionId).all()).toHaveLength(3);
});

it('quem sai ou chega ajusta todas as partidas em andamento (RF-01.7)', () => {
  const a = start();
  const b = startMatch(db, sessionId, { config, players: ids, teams: [] }, { gameName: 'Uno' });
  removePlayer(db, sessionId, ids[1]);
  addPlayer(db, sessionId, 'Duda', { [b]: { points: 4 } });
  const duda = sessionPlayersQuery(db, sessionId)
    .all()
    .find((p) => p.name === 'Duda')!.id;
  const rows = activeMatchesQuery(db, sessionId).all();
  const byId = Object.fromEntries(rows.map((r) => [r.id, r.state]));
  for (const state of rows.map((r) => r.state)) {
    expect(state.turns.order).not.toContain(ids[1]);
    expect(state.turns.order).toContain(duda);
  }
  expect(totals(byId[a].score)[`p:${duda}`]).toBe(0);
  expect(totals(byId[b].score)[`p:${duda}`]).toBe(4);
});

it('encerrar move a partida para as encerradas; desfazer reabre', () => {
  const id = start();
  applyMatchAction(db, id, { type: 'finish' });
  expect(activeMatchesQuery(db, sessionId).get()).toBeUndefined();
  expect(finishedMatchesQuery(db, sessionId).all()).toHaveLength(1);
  applyMatchAction(db, id, { type: 'undo' });
  expect(activeMatchesQuery(db, sessionId).get()?.id).toBe(id);
});

it.each([
  ['', '  '],
  ['  TrúcO   Paulista ', 'truco paulista'],
])('preserva o resultado se já houver partida do mesmo jogo (%p e %p)', (finished, active) => {
  const setup = { config, players: ids, teams: [] };
  const old = startMatch(db, sessionId, setup, { gameName: finished });
  applyMatchAction(db, old, { type: 'finish' });
  const other = startMatch(db, sessionId, setup, { gameName: active });
  const before = matchByIdQuery(db, old).get();
  const activeBefore = matchByIdQuery(db, other).get();
  expect(() => applyMatchAction(db, old, { type: 'undo' })).toThrow(MatchReopenConflict);
  expect(matchByIdQuery(db, old).get()).toEqual(before);
  expect(matchByIdQuery(db, other).get()).toEqual(activeBefore);
  expect(
    activeMatchesQuery(db, sessionId)
      .all()
      .map((row) => row.id),
  ).toEqual([other]);
});

it('desfazer pode reabrir com outro jogo na sessão e mesmo nome em outra sessão', () => {
  const setup = { config, players: ids, teams: [] };
  const old = startMatch(db, sessionId, setup, { gameName: 'Truco' });
  applyMatchAction(db, old, { type: 'finish' });
  startMatch(db, sessionId, setup, { gameName: 'Uno' });
  const otherSession = createSession(db, 'Outra', ['Eva']);
  const players = sessionPlayersQuery(db, otherSession)
    .all()
    .map((p) => p.id);
  startMatch(db, otherSession, { ...setup, players }, { gameName: 'TRUCO' });
  expect(applyMatchAction(db, old, { type: 'undo' }).status).toBe('playing');
});

it('jogador que sai ou chega ajusta a partida (RF-01.7)', () => {
  const matchId = start();
  removePlayer(db, sessionId, ids[1]);
  addPlayer(db, sessionId, 'Duda', { [matchId]: { points: 3 } });
  const state = activeMatchesQuery(db, sessionId).get()!.state;
  const duda = sessionPlayersQuery(db, sessionId)
    .all()
    .find((p) => p.name === 'Duda')!.id;
  expect(state.score.competitors).toEqual([...ids.map((id) => `p:${id}`), `p:${duda}`]);
  expect(state.score.frozen).toEqual([`p:${ids[1]}`]);
  expect(state.departed).toEqual({ [ids[1]]: 'Bruno' });
  expect(totals(state.score)[`p:${duda}`]).toBe(3);
  expect(state.turns.order).not.toContain(ids[1]);
  expect(state.turns.order).toContain(duda);
});

it('partidas somem junto com a sessão excluída', () => {
  start();
  archiveSession(db, sessionId);
  expect(deleteArchivedSession(db, sessionId)).toBe(true);
  expect(finishedMatchesQuery(db, sessionId).all()).toHaveLength(0);
  expect(activeMatchesQuery(db, sessionId).get()).toBeUndefined();
});

it('quem chega numa partida por time entra no time escolhido (RF-01.7)', () => {
  const id = startMatch(db, sessionId, {
    config: { ...config, turnUnit: 'teamRotation' },
    players: ids,
    teams: [[ids[0], ids[1]], [ids[2]]],
  });
  addPlayer(db, sessionId, 'Duda', { [id]: { team: 1 } });
  const duda = sessionPlayersQuery(db, sessionId)
    .all()
    .find((p) => p.name === 'Duda')!.id;
  const state = activeMatchesQuery(db, sessionId).get()!.state;
  expect(state.turns.members[1]).toEqual([ids[2], duda]);
  expect(state.teams?.[1]).toEqual([ids[2], duda]);
});

it('lista as partidas da sessão na ordem (RF-01.8)', () => {
  const first = start();
  applyMatchAction(db, first, { type: 'finish' });
  const second = start();
  expect(
    sessionMatchesQuery(db, sessionId)
      .all()
      .map((m) => m.id),
  ).toEqual([first, second]);
});
