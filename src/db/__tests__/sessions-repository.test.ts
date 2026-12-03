/**
 * @jest-environment node
 */
import { eq } from 'drizzle-orm';

import { players, sessions } from '../schema';
import {
  createSession,
  markSessionOpened,
  openSessionCountQuery,
  openSessionsQuery,
  sessionByIdQuery,
  sessionPlayersQuery,
} from '../sessions-repository';
import type { AppDatabase } from '../types';
import { createTestDatabase } from '../testing/test-database';

let db: AppDatabase;

beforeEach(() => {
  db = createTestDatabase();
});

describe('createSession', () => {
  it('grava a sessão aberta com os jogadores na ordem informada', () => {
    const id = createSession(db, 'Truco', ['Ana', 'Bruno', 'Carla']);

    const [session] = sessionByIdQuery(db, id).all();
    expect(session).toMatchObject({ id, name: 'Truco', status: 'open', archivedAt: null });
    expect(session.createdAt).toBeInstanceOf(Date);
    expect(session.lastOpenedAt).toBeInstanceOf(Date);

    const rows = sessionPlayersQuery(db, id).all();
    expect(rows.map((p) => [p.name, p.position])).toEqual([
      ['Ana', 0],
      ['Bruno', 1],
      ['Carla', 2],
    ]);
  });

  it('recusa nomes repetidos na mesma sessão e não grava nada (transação)', () => {
    expect(() => createSession(db, 'Erro', ['Ana', 'Ana'])).toThrow();
    expect(db.select().from(sessions).all()).toHaveLength(0);
    expect(db.select().from(players).all()).toHaveLength(0);
  });

  it('permite o mesmo nome de jogador em sessões diferentes', () => {
    createSession(db, 'A', ['Ana']);
    expect(() => createSession(db, 'B', ['Ana'])).not.toThrow();
  });
});

describe('sessões abertas', () => {
  it('lista apenas sessões abertas com a contagem de jogadores', () => {
    const a = createSession(db, 'A', ['Ana', 'Bruno']);
    const b = createSession(db, 'B', ['Carla']);
    const archived = createSession(db, 'Arquivada', ['Duda']);
    db.update(sessions).set({ status: 'archived' }).where(eq(sessions.id, archived)).run();

    const rows = openSessionsQuery(db).all();
    expect(rows.map((r) => [r.id, r.playerCount]).sort()).toEqual([
      [a, 2],
      [b, 1],
    ]);
    expect(openSessionCountQuery(db).all()).toEqual([{ total: 2 }]);
  });

  it('markSessionOpened atualiza a última abertura apenas de sessões abertas', () => {
    const id = createSession(db, 'A', ['Ana']);
    const old = new Date(2020, 0, 1);
    db.update(sessions).set({ lastOpenedAt: old }).run();

    markSessionOpened(db, id);
    const [opened] = sessionByIdQuery(db, id).all();
    expect(opened.lastOpenedAt!.getTime()).toBeGreaterThan(old.getTime());

    db.update(sessions).set({ status: 'archived', lastOpenedAt: old }).run();
    markSessionOpened(db, id);
    const [archived] = sessionByIdQuery(db, id).all();
    expect(archived.lastOpenedAt!.getTime()).toBe(old.getTime());
  });
});

describe('integridade', () => {
  it('excluir a sessão remove os jogadores (ON DELETE CASCADE)', () => {
    const id = createSession(db, 'A', ['Ana', 'Bruno']);
    db.delete(sessions).where(eq(sessions.id, id)).run();
    expect(db.select().from(players).all()).toHaveLength(0);
  });
});
