/**
 * @jest-environment node
 */
import { currentDeal, pendingTop5Players, type Top5Config } from '../../domain/meu-top-5';
import { totals } from '../../domain/scoring';
import { isValidBackupJson } from '../backup-json';
import { loadHistory } from '../history-repository';
import { applyMatchAction, matchByIdQuery } from '../matches-repository';
import {
  activeTop5,
  advanceTop5,
  applyTop5Action,
  expireTop5Turn,
  lastTop5Config,
  startTop5,
  undoTop5End,
} from '../meu-top-5-repository';
import {
  addPlayer,
  createSession,
  removePlayer,
  sessionPlayersQuery,
} from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

const config: Top5Config = {
  theme: 'Comidas',
  seconds: 30,
  bonus: 'all',
  recipient: 'random',
};
const ORDER = [0, 1, 2, 3, 4];
let db: AppDatabase;
let sessionId: number;
let ids: number[];

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Noite', ['Ana', 'Bia']);
  ids = sessionPlayersQuery(db, sessionId)
    .all()
    .map((p) => p.id);
});

const state = (matchId: number) => matchByIdQuery(db, matchId).get()!.state;
const valid = (matchId: number) => isValidBackupJson('matches', 'state', state(matchId));
const write = (matchId: number) => {
  for (const id of ids) {
    applyTop5Action(db, matchId, id, 0, {
      kind: 'write',
      items: ORDER.map((n) => `${n} de ${id}`),
    });
  }
};

describe('Meu top 5 no banco (TOP)', () => {
  it('uma partida por vez, e a configuração volta na próxima (TOP-01)', () => {
    expect(lastTop5Config(db, sessionId)).toBeNull();
    expect(startTop5(db, sessionId, ids.slice(0, 1), config)).toBeNull();
    expect(startTop5(db, sessionId, ids, { ...config, theme: ' ' })).toBeNull();
    const matchId = startTop5(db, sessionId, ids, config)!;
    expect(startTop5(db, sessionId, ids, { ...config, theme: 'Outro' })).toBe(matchId);
    expect(activeTop5(db, sessionId)?.id).toBe(matchId);
    applyMatchAction(db, matchId, { type: 'finish', stopped: true });
    expect(activeTop5(db, sessionId)).toBeUndefined();
    expect(lastTop5Config(db, sessionId)).toEqual(config);
  });

  it('joga até o fim, entra no histórico e o estado passa na cópia de segurança', () => {
    const matchId = startTop5(db, sessionId, ids, config)!;
    expect(valid(matchId)).toBe(true);
    write(matchId);
    expect(valid(matchId)).toBe(true);
    for (const turn of [0, 1]) {
      const { playerId } = currentDeal(state(matchId).top5!)!;
      applyTop5Action(db, matchId, playerId, turn, { kind: 'rank', order: ORDER }, 1000);
      expect(valid(matchId)).toBe(true);
      if (turn === 0) {
        const [guesser] = pendingTop5Players(state(matchId));
        applyTop5Action(db, matchId, guesser, turn, { kind: 'guess', order: ORDER }, 2000);
      } else {
        expireTop5Turn(db, matchId, turn, Date.now() + 31_000);
      }
      expect(state(matchId).top5!.phase.kind).toBe('reveal');
      expect(valid(matchId)).toBe(true);
      advanceTop5(db, matchId, turn);
    }
    expect(state(matchId).status).toBe('finished');
    expect(valid(matchId)).toBe(true);
    expect(Object.values(totals(state(matchId).score))).toEqual([5, 5]);
    expect(loadHistory(db, sessionId)).toHaveLength(1);
    undoTop5End(db, matchId);
    expect(state(matchId).top5!.phase.kind).toBe('reveal');
  });

  it('quem chega fica para a próxima, e quem sai não trava a vez (TOP-01.5, TOP-05.3)', () => {
    const matchId = startTop5(db, sessionId, ids, config)!;
    addPlayer(db, sessionId, 'Caio');
    expect(state(matchId).score.competitors).toHaveLength(2);
    write(matchId);
    removePlayer(db, sessionId, ids[0]);
    expect(state(matchId).top5!.phase).toEqual({ kind: 'skipped' });
    expect(state(matchId).departed).toEqual({ [ids[0]]: 'Ana' });
    expect(valid(matchId)).toBe(true);
  });
});
