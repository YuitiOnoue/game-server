/**
 * @jest-environment node
 */
import { eq } from 'drizzle-orm';

import { players, sessions } from '../schema';
import {
  addPlayer,
  archivedSessionsQuery,
  archiveSession,
  createSession,
  deleteArchivedSession,
  markSessionOpened,
  movePlayer,
  openSessionCountQuery,
  openSessionsQuery,
  PlayerValidationError,
  removePlayer,
  renamePlayer,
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

describe('gerenciar jogadores de uma sessão existente', () => {
  const names = (sessionId: number) =>
    sessionPlayersQuery(db, sessionId)
      .all()
      .map((p) => p.name);
  const ids = (sessionId: number) =>
    sessionPlayersQuery(db, sessionId)
      .all()
      .map((p) => p.id);

  it('adiciona ao fim da lista com o nome normalizado', () => {
    const id = createSession(db, 'A', ['Ana']);
    addPlayer(db, id, '  Bruno   M ');
    expect(names(id)).toEqual(['Ana', 'Bruno M']);
  });

  it('recusa adicionar nome vazio ou repetido', () => {
    const id = createSession(db, 'A', ['José']);
    expect(() => addPlayer(db, id, '  ')).toThrow(PlayerValidationError);
    expect(() => addPlayer(db, id, 'jose')).toThrow('Já existe um jogador com esse nome.');
    expect(names(id)).toEqual(['José']);
  });

  it('renomeia mantendo nomes únicos e permite mudar só maiúsculas', () => {
    const id = createSession(db, 'A', ['Ana', 'Bruno']);
    const [ana, bruno] = ids(id);
    expect(() => renamePlayer(db, id, bruno, 'ANA')).toThrow(PlayerValidationError);
    renamePlayer(db, id, ana, 'ANA');
    renamePlayer(db, id, bruno, 'Beto');
    expect(names(id)).toEqual(['ANA', 'Beto']);
  });

  it('move jogadores mantendo posições contínuas', () => {
    const id = createSession(db, 'A', ['Ana', 'Bruno', 'Carla']);
    movePlayer(db, id, 2, 0);
    expect(names(id)).toEqual(['Carla', 'Ana', 'Bruno']);
    expect(
      sessionPlayersQuery(db, id)
        .all()
        .map((p) => p.position),
    ).toEqual([0, 1, 2]);
  });

  it('remove e reorganiza as posições, mas mantém pelo menos 1 jogador', () => {
    const id = createSession(db, 'A', ['Ana', 'Bruno', 'Carla']);
    const [, bruno] = ids(id);
    removePlayer(db, id, bruno);
    expect(names(id)).toEqual(['Ana', 'Carla']);
    expect(
      sessionPlayersQuery(db, id)
        .all()
        .map((p) => p.position),
    ).toEqual([0, 1]);

    const [ana, carla] = ids(id);
    removePlayer(db, id, ana);
    expect(() => removePlayer(db, id, carla)).toThrow(PlayerValidationError);
    expect(names(id)).toEqual(['Carla']);
  });

  it('o próximo jogador adicionado vai para o fim após remoções', () => {
    const id = createSession(db, 'A', ['Ana', 'Bruno']);
    removePlayer(db, id, ids(id)[0]);
    addPlayer(db, id, 'Carla');
    expect(names(id)).toEqual(['Bruno', 'Carla']);
  });
});

describe('encerrar e excluir sessões (RF-01.5)', () => {
  it('encerrar arquiva a sessão e a tira da lista de abertas', () => {
    const id = createSession(db, 'A', ['Ana']);
    archiveSession(db, id);

    const [session] = sessionByIdQuery(db, id).all();
    expect(session.status).toBe('archived');
    expect(session.archivedAt).toBeInstanceOf(Date);
    expect(openSessionsQuery(db).all()).toHaveLength(0);
    expect(archivedSessionsQuery(db).all()).toMatchObject([{ id, name: 'A', playerCount: 1 }]);
  });

  it('não permite excluir sessão aberta', () => {
    const id = createSession(db, 'A', ['Ana']);
    expect(deleteArchivedSession(db, id)).toBe(false);
    expect(sessionByIdQuery(db, id).all()).toHaveLength(1);
  });

  it('exclui sessão arquivada com seus jogadores', () => {
    const id = createSession(db, 'A', ['Ana', 'Bruno']);
    archiveSession(db, id);
    expect(deleteArchivedSession(db, id)).toBe(true);
    expect(sessionByIdQuery(db, id).all()).toHaveLength(0);
    expect(db.select().from(players).all()).toHaveLength(0);
  });

  it('lista arquivadas da encerrada mais recentemente para a mais antiga', () => {
    const a = createSession(db, 'A', ['Ana']);
    const b = createSession(db, 'B', ['Bia']);
    archiveSession(db, b);
    archiveSession(db, a);
    db.update(sessions)
      .set({ archivedAt: new Date(2020, 0, 1) })
      .where(eq(sessions.id, b))
      .run();
    expect(
      archivedSessionsQuery(db)
        .all()
        .map((s) => s.id),
    ).toEqual([a, b]);
  });
});
