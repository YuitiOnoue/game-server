/**
 * @jest-environment node
 */
import { DEFAULT_SCORING, totals } from '../../domain/scoring';
import { DEFAULT_TURN_RULES } from '../../domain/turns';
import type { MatchConfig } from '../../domain/match';
import {
  activeMatchQuery,
  applyMatchAction,
  finishedMatchesQuery,
  MatchError,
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
  const row = activeMatchQuery(db, sessionId).get();
  expect(row?.id).toBe(id);
  expect(totals(row!.state.score)[`p:${ids[0]}`]).toBe(2);
  expect(row!.state.turns.current).toBe(1);
  expect(row!.state.undo?.action).toBe('pass');
});

it('permite só uma partida em andamento por sessão', () => {
  start();
  expect(start).toThrow(MatchError);
});

it('encerrar move a partida para as encerradas; desfazer reabre', () => {
  const id = start();
  applyMatchAction(db, id, { type: 'finish' });
  expect(activeMatchQuery(db, sessionId).get()).toBeUndefined();
  expect(finishedMatchesQuery(db, sessionId).all()).toHaveLength(1);
  applyMatchAction(db, id, { type: 'undo' });
  expect(activeMatchQuery(db, sessionId).get()?.id).toBe(id);
});

it('jogador que sai ou chega ajusta a partida (RF-01.7)', () => {
  start();
  removePlayer(db, sessionId, ids[1]);
  addPlayer(db, sessionId, 'Duda', { points: 3 });
  const state = activeMatchQuery(db, sessionId).get()!.state;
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
  expect(activeMatchQuery(db, sessionId).get()).toBeUndefined();
});

it('quem chega numa partida por time entra no time escolhido (RF-01.7)', () => {
  startMatch(db, sessionId, {
    config: { ...config, turnUnit: 'teamRotation' },
    players: ids,
    teams: [[ids[0], ids[1]], [ids[2]]],
  });
  addPlayer(db, sessionId, 'Duda', { team: 1 });
  const duda = sessionPlayersQuery(db, sessionId)
    .all()
    .find((p) => p.name === 'Duda')!.id;
  const state = activeMatchQuery(db, sessionId).get()!.state;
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
