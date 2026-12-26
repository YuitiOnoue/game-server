/**
 * @jest-environment node
 */
import { eq } from 'drizzle-orm';

import { FREE_MATCH_CONFIG, IMPOSTOR } from '../../domain/preset';
import { DEFAULT_SCORING } from '../../domain/scoring';
import { DEFAULT_TURN_RULES } from '../../domain/turns';
import {
  applyMatchAction,
  lastMatchWithPlacementQuery,
  matchByIdQuery,
  startMatch,
} from '../matches-repository';
import { playerColorsQuery } from '../player-colors-repository';
import { matches, players, sessions } from '../schema';
import {
  addPlayer,
  addOnlineGuest,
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
  saveFreeMatch,
  saveLastGame,
  sessionByIdQuery,
  sessionPlayersQuery,
  sortSessionPlayers,
} from '../sessions-repository';
import type { AppDatabase } from '../types';
import { createTestDatabase } from '../testing/test-database';

let db: AppDatabase;

beforeEach(() => {
  db = createTestDatabase();
});

it('conserva a identidade por cor ao mover, renomear e remover (RF-01.15)', () => {
  const id = createSession(db, 'Truco', ['Ana', 'Bruno', 'Carla']);
  const [ana, bruno, carla] = sessionPlayersQuery(db, id).all();
  movePlayer(db, id, 0, 2);
  renamePlayer(db, id, bruno.id, 'Beto');
  removePlayer(db, id, ana.id);
  addPlayer(db, id, 'Ana');
  const newcomer = sessionPlayersQuery(db, id)
    .all()
    .find((p) => p.name === 'Ana');
  expect(playerColorsQuery(db, id).all()).toMatchObject([
    { playerId: ana.id, slot: 0 },
    { playerId: bruno.id, slot: 1 },
    { playerId: carla.id, slot: 2 },
    { playerId: newcomer?.id, slot: 3 },
  ]);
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

  it('guarda o último jogo de cada sessão (RF-10.15)', () => {
    const id = createSession(db, 'A', ['Ana']);
    const other = createSession(db, 'B', ['Bia']);
    expect(sessionByIdQuery(db, id).get()?.lastGame).toBeNull();
    saveLastGame(db, id, IMPOSTOR);
    saveLastGame(db, id, 3);
    expect(sessionByIdQuery(db, id).get()?.lastGame).toBe(3);
    expect(sessionByIdQuery(db, other).get()?.lastGame).toBeNull();
  });

  it('guarda as regras da última Partida livre de cada sessão (RF-10.16)', () => {
    const id = createSession(db, 'A', ['Ana']);
    const other = createSession(db, 'B', ['Bia']);
    expect(sessionByIdQuery(db, id).get()?.freeMatch).toBeNull();
    const rules = { match: FREE_MATCH_CONFIG, order: 'shuffle' as const };
    saveFreeMatch(db, id, rules);
    expect(sessionByIdQuery(db, id).get()?.freeMatch).toEqual(rules);
    expect(sessionByIdQuery(db, other).get()?.freeMatch).toBeNull();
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

  it('cadastra o convidado só uma vez, fora da partida atual (RF-14.4)', () => {
    const id = createSession(db, 'Mesa', ['José', 'Bia']);
    const config = {
      turnUnit: 'player' as const,
      rules: DEFAULT_TURN_RULES,
      scoring: DEFAULT_SCORING,
    };
    const matchId = startMatch(db, id, { config, players: ids(id), teams: [] });
    const before = matchByIdQuery(db, matchId).get()!.state;
    for (const name of ['  JOSE ', ' ', 'x'.repeat(31)]) {
      expect(() => addOnlineGuest(db, id, name)).toThrow(PlayerValidationError);
    }
    const guest = addOnlineGuest(db, id, '  João  Pedro ');
    expect(guest).toEqual({ id: ids(id)[2], name: 'João Pedro', cor: 2 });
    expect(() => addOnlineGuest(db, id, 'joao pedro')).toThrow(PlayerValidationError);
    expect(names(id)).toEqual(['José', 'Bia', 'João Pedro']);
    expect(matchByIdQuery(db, matchId).get()!.state).toEqual(before);
    applyMatchAction(db, matchId, { type: 'finish' });
    const nextId = startMatch(db, id, { config, players: ids(id), teams: [] });
    expect(matchByIdQuery(db, nextId).get()!.state.score.competitors).toContain(`p:${guest.id}`);
  });

  it('não cadastra convidado após encerrar a sessão', () => {
    const id = createSession(db, 'Noite', ['Ana']);
    archiveSession(db, id);
    expect(() => addOnlineGuest(db, id, 'Bia')).toThrow(PlayerValidationError);
    expect(names(id)).toEqual(['Ana']);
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
    const other = createSession(db, 'B', ['Carla']);
    const otherBefore = sessionPlayersQuery(db, other).all();
    archiveSession(db, id);
    expect(deleteArchivedSession(db, id)).toBe(true);
    expect(sessionByIdQuery(db, id).all()).toHaveLength(0);
    expect(sessionPlayersQuery(db, id).all()).toHaveLength(0);
    expect(sessionPlayersQuery(db, other).all()).toEqual(otherBefore);
    expect(sessionByIdQuery(db, other).get()?.status).toBe('open');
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

describe('sortSessionPlayers (RF-01.12)', () => {
  const names = (sessionId: number) =>
    sessionPlayersQuery(db, sessionId)
      .all()
      .map((p) => p.name);

  it('ordena por nome, por cadastro e aleatoriamente', () => {
    const id = createSession(db, 'Mesa', ['Carla', 'ana', 'Bruno']);
    sortSessionPlayers(db, id, 'alphabetical');
    expect(names(id)).toEqual(['ana', 'Bruno', 'Carla']);
    sortSessionPlayers(db, id, 'added');
    expect(names(id)).toEqual(['Carla', 'ana', 'Bruno']);
    sortSessionPlayers(db, id, 'random', () => 0);
    expect([...names(id)].sort()).toEqual(['Bruno', 'Carla', 'ana']);
  });

  it('por colocação usa a última partida encerrada e não mexe na partida em andamento', () => {
    const id = createSession(db, 'Mesa', ['Ana', 'Bruno', 'Carla']);
    const ids = sessionPlayersQuery(db, id)
      .all()
      .map((p) => p.id);
    // Sem partida encerrada, nada muda.
    sortSessionPlayers(db, id, 'placement');
    expect(names(id)).toEqual(['Ana', 'Bruno', 'Carla']);

    const config = {
      turnUnit: 'player' as const,
      rules: DEFAULT_TURN_RULES,
      scoring: DEFAULT_SCORING,
    };
    const matchId = startMatch(db, id, { config, players: ids, teams: [] });
    applyMatchAction(db, matchId, { type: 'addPoints', key: `p:${ids[2]}`, delta: 5 });
    applyMatchAction(db, matchId, { type: 'addPoints', key: `p:${ids[1]}`, delta: 3 });
    applyMatchAction(db, matchId, { type: 'finish' });

    const next = startMatch(db, id, { config, players: ids, teams: [] });
    const before = matchByIdQuery(db, next).get()!.state;
    sortSessionPlayers(db, id, 'placement');
    expect(names(id)).toEqual(['Carla', 'Bruno', 'Ana']);
    // A partida em andamento (vez e ordem dos turnos) continua igual.
    expect(matchByIdQuery(db, next).get()!.state).toEqual(before);
  });
});

it('ordena pela data de término, ignora interrupções e considera a reabertura (RF-01.12)', () => {
  const id = createSession(db, 'Mesa', ['Ana', 'Bruno', 'Carla']);
  const ids = sessionPlayersQuery(db, id)
    .all()
    .map((p) => p.id);
  const config = {
    turnUnit: 'player' as const,
    rules: DEFAULT_TURN_RULES,
    scoring: DEFAULT_SCORING,
  };
  const start = (gameName: string) =>
    startMatch(db, id, { config, players: ids, teams: [] }, { gameName });
  const first = start('Truco');
  const second = start('Uno');
  const stopped = start('Buraco');
  applyMatchAction(db, stopped, { type: 'finish', stopped: true });
  db.update(matches)
    .set({ finishedAt: new Date(3000) })
    .where(eq(matches.id, stopped))
    .run();
  expect(lastMatchWithPlacementQuery(db, id).get()).toBeUndefined();
  applyMatchAction(db, second, { type: 'addPoints', key: `p:${ids[1]}`, delta: 2 });
  applyMatchAction(db, second, { type: 'finish' });
  db.update(matches)
    .set({ finishedAt: new Date(1000) })
    .where(eq(matches.id, second))
    .run();
  applyMatchAction(db, first, { type: 'addPoints', key: `p:${ids[2]}`, delta: 3 });
  applyMatchAction(db, first, { type: 'finish' });
  db.update(matches)
    .set({ finishedAt: new Date(2000) })
    .where(eq(matches.id, first))
    .run();
  sortSessionPlayers(db, id, 'placement');
  expect(sessionPlayersQuery(db, id).get()?.id).toBe(ids[2]);

  // Uma cópia antiga sem data de fim usa criação. Empates usam o id mais recente.
  db.update(matches)
    .set({ finishedAt: null, createdAt: new Date(1000) })
    .where(eq(matches.id, first))
    .run();
  expect(lastMatchWithPlacementQuery(db, id).get()?.state).toEqual(
    matchByIdQuery(db, second).get()?.state,
  );
  db.update(matches)
    .set({ finishedAt: new Date(2000) })
    .where(eq(matches.id, first))
    .run();
  applyMatchAction(db, first, { type: 'undo' });
  sortSessionPlayers(db, id, 'placement');
  expect(sessionPlayersQuery(db, id).get()?.id).toBe(ids[1]);
});
