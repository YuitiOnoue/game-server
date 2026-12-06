/**
 * @jest-environment node
 */
import { listSource } from '../../domain/wheel';
import { createSession } from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';
import {
  createWheelList,
  deleteWheelList,
  getWheelState,
  saveWheelState,
  updateWheelList,
  wheelListsQuery,
} from '../wheel-repository';

let db: AppDatabase;
let sessionId: number;

beforeEach(() => {
  db = createTestDatabase();
  sessionId = createSession(db, 'Noite', ['Ana', 'Bia']);
});

describe('roleta (RF-06.3, RF-06.4)', () => {
  it('começa com os jogadores e com reposição', () => {
    expect(getWheelState(db, sessionId)).toEqual({
      source: 'players',
      withoutReplacement: false,
      removed: [],
    });
  });

  it('cria lista, passa a usá-la, edita e exclui, só na própria sessão', () => {
    const other = createSession(db, 'Outra', ['Caio']);
    const id = createWheelList(db, sessionId, { name: ' Comida ', options: ['Pizza ', 'Sushi'] });
    createWheelList(db, other, { name: 'Alheia', options: ['x', 'y'] });
    expect(wheelListsQuery(db, sessionId).all()).toEqual([
      { id, name: 'Comida', options: ['Pizza', 'Sushi'] },
    ]);
    expect(getWheelState(db, sessionId).source).toBe(listSource(id));

    saveWheelState(db, sessionId, { withoutReplacement: true, removed: ['Pizza'] });
    updateWheelList(db, sessionId, id, { name: 'Comida', options: ['Pizza', 'Sushi', 'Taco'] });
    expect(getWheelState(db, sessionId)).toEqual({
      source: listSource(id),
      withoutReplacement: true,
      removed: [],
    });

    deleteWheelList(db, sessionId, id);
    expect(wheelListsQuery(db, sessionId).all()).toEqual([]);
    expect(getWheelState(db, sessionId)).toMatchObject({
      source: 'players',
      withoutReplacement: true,
    });
  });
});
