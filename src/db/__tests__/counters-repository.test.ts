/**
 * @jest-environment node
 */
import {
  adjustCounter,
  adjustCounterType,
  counterTypeByIdQuery,
  counterTypesQuery,
  createCounterType,
  deleteCounterType,
  renameCounterType,
  resetAllCounters,
  resetCounterType,
  setCounter,
} from '../counters-repository';
import {
  createSession,
  deleteArchivedSession,
  archiveSession,
  sessionPlayersQuery,
} from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;
let sessionId: number;

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Noite', ['Ana', 'Bia']);
});

function players() {
  return sessionPlayersQuery(db, sessionId).all();
}

function values(typeId: number) {
  return counterTypeByIdQuery(db, sessionId, typeId)
    .get()!
    .entries.map((e) => e.value);
}

describe('contadores (RF-12)', () => {
  it('grava o valor digitado só naquele contador, dentro do limite (RF-12.11)', () => {
    const typeId = createCounterType(db, sessionId, {
      name: 'Moedas',
      scope: 'player',
      initialValue: 3,
      players: players(),
      teams: [],
    });
    const [ana] = counterTypeByIdQuery(db, sessionId, typeId).get()!.entries;
    setCounter(db, sessionId, typeId, ana.id, 1340);
    setCounter(db, sessionId, typeId, ana.id, 1340);
    expect(values(typeId)).toEqual([1340, 3]);
    setCounter(db, sessionId, typeId, ana.id, 99999);
    expect(values(typeId)).toEqual([9999, 3]);
  });

  it('cria tipos por jogador e por time, só na própria sessão (RF-12.2, RF-12.3)', () => {
    const other = createSession(db, 'Outra', ['Caio']);
    const lives = createCounterType(db, sessionId, {
      name: ' Vidas ',
      scope: 'player',
      initialValue: 3,
      players: players(),
      teams: [],
    });
    createCounterType(db, sessionId, {
      name: 'Moedas',
      scope: 'team',
      initialValue: 0,
      players: [],
      teams: [[{ name: 'Ana' }], [{ name: 'Bia' }]],
    });
    createCounterType(db, other, {
      name: 'Alheio',
      scope: 'player',
      initialValue: 0,
      players: [],
      teams: [],
    });

    const types = counterTypesQuery(db, sessionId).all();
    expect(types.map((t) => t.name)).toEqual(['Vidas', 'Moedas']);
    expect(types[0]).toMatchObject({ id: lives, scope: 'player', initialValue: 3 });
    expect(types[0].entries.map((e) => [e.label, e.value])).toEqual([
      ['Ana', 3],
      ['Bia', 3],
    ]);
    expect(types[1].entries.map((e) => e.label)).toEqual(['Time 1', 'Time 2']);
  });

  it('ajusta, ajusta todos, zera um tipo e zera todos (RF-12.3 a RF-12.6)', () => {
    const a = createCounterType(db, sessionId, {
      name: 'Vidas',
      scope: 'player',
      initialValue: 1,
      players: players(),
      teams: [],
    });
    const b = createCounterType(db, sessionId, {
      name: 'Moedas',
      scope: 'player',
      initialValue: 0,
      players: players(),
      teams: [],
    });
    const [ana] = counterTypeByIdQuery(db, sessionId, a).get()!.entries;

    adjustCounter(db, sessionId, a, ana.id, -1);
    adjustCounter(db, sessionId, a, ana.id, -1);
    expect(values(a)).toEqual([-1, 1]);
    adjustCounterType(db, sessionId, a, 1);
    expect(values(a)).toEqual([0, 2]);
    adjustCounterType(db, sessionId, b, 5);

    resetCounterType(db, sessionId, a);
    expect(values(a)).toEqual([1, 1]);
    expect(values(b)).toEqual([5, 5]);

    adjustCounterType(db, sessionId, a, 1);
    resetAllCounters(db, sessionId);
    expect(values(a)).toEqual([1, 1]);
    expect(values(b)).toEqual([0, 0]);
  });

  it('renomeia e exclui (RF-12.9), e some com a sessão', () => {
    const a = createCounterType(db, sessionId, {
      name: 'Vidas',
      scope: 'player',
      initialValue: 0,
      players: players(),
      teams: [],
    });
    renameCounterType(db, sessionId, a, ' Corações ');
    expect(counterTypeByIdQuery(db, sessionId, a).get()!.name).toBe('Corações');
    deleteCounterType(db, sessionId, a);
    expect(counterTypesQuery(db, sessionId).all()).toEqual([]);

    createCounterType(db, sessionId, {
      name: 'X',
      scope: 'player',
      initialValue: 0,
      players: players(),
      teams: [],
    });
    archiveSession(db, sessionId);
    deleteArchivedSession(db, sessionId);
    expect(counterTypesQuery(db, sessionId).all()).toEqual([]);
  });
});
