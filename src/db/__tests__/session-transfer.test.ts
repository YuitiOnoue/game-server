/**
 * @jest-environment node
 */
import { getTableName } from 'drizzle-orm';

import { DEFAULT_MATCH_CONFIG, FREE_MATCH_CONFIG, IMPOSTOR } from '../../domain/preset';
import type { RolesState } from '../../domain/secret-roles';
import { BACKUP_TABLES, BackupError, createBackup, DATABASE_VERSION } from '../backup';
import { loadHistory } from '../history-repository';
import { applyMatchAction, startMatch } from '../matches-repository';
import { listProfiles } from '../profiles-repository';
import * as schema from '../schema';
import {
  exportSession,
  hasRunningGame,
  importSession,
  NewerSessionError,
  NOT_TRANSFERRED,
  TRANSFER_TABLES,
} from '../session-transfer';
import {
  addPlayer,
  createSession,
  lobbyPlayers,
  removePlayer,
  saveFreeMatch,
  saveLastGame,
  sessionByIdQuery,
  sessionPlayersQuery,
} from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

const ROLES: RolesState = {
  config: { roles: [{ name: 'Lobo', count: 1 }], rest: 'Aldeão' },
  players: [],
  seen: 0,
  revealed: false,
};

/** Sessão com uma linha em cada tabela que muda de aparelho. */
function seed(db: AppDatabase): number {
  createSession(db, 'Outra do host antigo', ['Zé']);
  const sessionId = createSession(db, 'Noite', ['Ana', 'Bia', 'Caio', 'Davi']);
  const [ana, bia, caio, davi] = sessionPlayersQuery(db, sessionId)
    .all()
    .map((p) => p.id);
  const matchId = startMatch(db, sessionId, {
    config: DEFAULT_MATCH_CONFIG,
    players: [ana, bia, caio, davi],
    teams: [],
  });
  applyMatchAction(db, matchId, { type: 'addPoints', key: `p:${bia}`, delta: 7 });
  applyMatchAction(db, matchId, { type: 'finish' });
  removePlayer(db, sessionId, davi);

  const drawId = db
    .insert(schema.teamDraws)
    .values({ sessionId, mode: 'random', teamCount: 2 })
    .returning()
    .get().id;
  db.insert(schema.teamDrawMembers)
    .values([
      { drawId, playerId: ana, teamIndex: 0, position: 0 },
      { drawId, playerId: bia, teamIndex: 1, position: 0 },
    ])
    .run();
  db.insert(schema.teamDrawSettings)
    .values({
      sessionId,
      rankedSource: 'levels',
      rankedListId: 9,
      constraints: { fixed: { [ana]: 1 }, together: [[ana, bia]], apart: [] },
    })
    .run();
  db.insert(schema.externalResults)
    .values({
      sessionId,
      drawId,
      gameName: 'Truco',
      winnerTeam: 0,
      teams: [[{ playerId: ana, name: 'Ana' }], [{ playerId: bia, name: 'Bia' }]],
    })
    .run();
  const die = db
    .insert(schema.customDice)
    .values({ sessionId, name: 'Prenda', faces: ['a', 'b'] })
    .returning()
    .get().id;
  db.insert(schema.diceSelections)
    .values({ sessionId, counts: { [`custom:${die}`]: 2 } })
    .run();
  db.insert(schema.diceRolls)
    .values({
      sessionId,
      groups: [{ label: 'Jogadores', values: ['Ana'], summable: false, playerIds: [ana] }],
    })
    .run();
  db.insert(schema.impostorSettings)
    .values({
      sessionId,
      config: {
        wordSource: 'master',
        masterId: ana,
        dictionaryCategory: null,
        length: 'single',
        impostorCount: 1,
        impostorGetsHint: true,
        impostorCanGuess: true,
        voting: 'open',
        timer: { enabled: false, seconds: 60 },
        points: { innocents: 1, impostors: 2 },
      } as never,
    })
    .run();
  db.insert(schema.impostorWords)
    .values({ sessionId, text: 'Praia', hint: 'mar', authorId: caio })
    .run();
  db.insert(schema.groupWords)
    .values([
      { sessionId, text: 'Farol' },
      { sessionId, text: 'Barco', drawnAt: new Date(5) },
    ])
    .run();
  db.insert(schema.roleGames).values({ sessionId, state: ROLES }).run();
  db.insert(schema.counterTypes)
    .values({
      sessionId,
      name: 'Vidas',
      scope: 'player',
      initialValue: 3,
      entries: [{ id: `p${ana}`, label: 'Ana', value: 3, playerId: ana }],
    })
    .run();
  const list = db
    .insert(schema.wheelLists)
    .values({ sessionId, name: 'Prendas', options: ['x', 'y'] })
    .returning()
    .get().id;
  db.insert(schema.wheelStates)
    .values({ sessionId, source: `list:${list}` })
    .run();
  db.insert(schema.fodinhaResults)
    .values({ sessionId, rounds: 3, lives: [{ playerId: ana, name: 'Ana', lives: 2 }] })
    .run();
  db.insert(schema.characterDrawSettings)
    .values({ sessionId, listId: 5, excluded: [bia] })
    .run();
  db.insert(schema.characterDraws)
    .values({
      sessionId,
      listName: 'Valorant',
      results: [
        { playerId: ana, name: 'Ana', character: 'Jett', teamIndex: null, repeated: false },
      ],
    })
    .run();
  db.insert(schema.phraseResults)
    .values({
      sessionId,
      players: [{ id: ana, name: 'Ana' }],
      pearls: [
        {
          turnId: ana,
          turnName: 'Ana',
          authorId: bia,
          authorName: 'Bia',
          text: 'Oi',
          votes: 1,
          elapsedMs: 900,
          guessed: true,
        },
      ],
    })
    .run();
  db.insert(schema.qseResults)
    .values({
      sessionId,
      placement: [
        { playerId: ana, name: 'Ana', character: 'Saci', position: 1 },
        { playerId: bia, name: 'Bia', character: 'Shrek', position: 2 },
      ],
    })
    .run();
  return sessionId;
}

/** O que chega pela sala: texto JSON. */
const received = (db: AppDatabase, sessionId: number) =>
  JSON.parse(JSON.stringify(exportSession(db, sessionId)));

const snapshot = (db: AppDatabase) => createBackup(db, null, new Date(0));

describe('sessão que muda de aparelho (RF-14.15)', () => {
  it('decide o destino de cada tabela do banco', () => {
    const names = (tables: readonly (typeof BACKUP_TABLES)[number][]) =>
      tables.map((table) => getTableName(table)).sort();
    expect(names([...TRANSFER_TABLES, ...NOT_TRANSFERRED])).toEqual(names(BACKUP_TABLES));
  });

  it('entra ao lado das sessões que já existem, com os ids trocados', () => {
    const source = createTestDatabase();
    const oldId = seed(source);
    const before = snapshot(source);
    const target = createTestDatabase();
    const kept = createSession(target, 'Já estava aqui', ['Ana', 'Rui', 'Lia', 'Eva', 'Ivo']);
    const extra = target
      .insert(schema.customDice)
      .values({ sessionId: kept, name: 'Dado', faces: ['1', '2'] })
      .returning()
      .get().id;
    const keptRows = JSON.stringify(exportSession(target, kept));

    const { sessionId, playerId } = importSession(target, received(source, oldId));

    // O aparelho antigo e as sessões daqui ficam como estavam.
    expect(snapshot(source)).toEqual(before);
    expect(JSON.stringify(exportSession(target, kept))).toBe(keptRows);
    expect(sessionId).not.toBe(kept);
    const oldPlayers = lobbyPlayers(source, oldId);
    expect(lobbyPlayers(target, sessionId)).toEqual(
      oldPlayers.map((p) => ({ ...p, id: playerId(p.id) })),
    );

    // O histórico é o mesmo, inclusive com quem já saiu da sessão.
    const history = (db: AppDatabase, id: number) =>
      JSON.parse(JSON.stringify(loadHistory(db, id)), (key, value) =>
        ['id', 'sessionId', 'pearlsId', 'key', 'participantIds'].includes(key) ? undefined : value,
      );
    expect(history(target, sessionId)).toHaveLength(5);
    expect(history(target, sessionId)).toEqual(history(source, oldId));
    const ana = playerId(oldPlayers[0].id);
    expect(loadHistory(target, sessionId).every((e) => e.participantIds?.includes(ana))).toBe(true);

    const row = exportSession(target, sessionId).tabelas;
    expect(row.team_draw_members.map((m) => m.playerId)).toContain(ana);
    expect(row.external_results[0].drawId).toBe(row.team_draws[0].id);
    expect(row.team_draw_settings[0]).toMatchObject({
      rankedSource: 'results',
      rankedListId: null,
    });
    expect(row.dice_selections[0].counts).toEqual({ [`custom:${row.custom_dice[0].id}`]: 2 });
    expect(row.custom_dice[0].id).not.toBe(extra);
    expect(row.wheel_states[0].source).toBe(`list:${row.wheel_lists[0].id}`);
    expect(row.impostor_words[0].authorId).toBe(playerId(oldPlayers[2].id));
    expect(row.group_words).toMatchObject([
      { sessionId, text: 'Farol', drawnAt: null },
      { sessionId, text: 'Barco', drawnAt: 5 },
    ]);
    expect(row.role_games).toEqual([{ sessionId, state: ROLES }]);
    expect(row.impostor_settings[0].config).toMatchObject({ masterId: ana });
    expect(row.counter_types[0].entries).toMatchObject([{ id: `p${ana}`, playerId: ana }]);
    expect(row.character_draw_settings[0]).toMatchObject({ listId: null });

    // Perfis ligados pelo nome: a Ana daqui é a mesma pessoa (RF-18.2).
    expect(listProfiles(target).find((p) => p.name === 'Ana')?.sessionCount).toBe(2);
    // Quem entrar depois não reaproveita o id de quem saiu.
    addPlayer(target, sessionId, 'Nova');
    const nova = lobbyPlayers(target, sessionId).at(-1)!;
    expect(nova).toMatchObject({ name: 'Nova', cor: 4 });
  });

  it('leva o último jogo, menos quando é um preset do outro aparelho (RF-10.15)', () => {
    const source = createTestDatabase();
    const id = seed(source);
    const moved = () => {
      const target = createTestDatabase();
      const { sessionId } = importSession(target, received(source, id));
      return sessionByIdQuery(target, sessionId).get()?.lastGame;
    };
    expect(moved()).toBeNull();
    saveLastGame(source, id, IMPOSTOR);
    expect(moved()).toBe(IMPOSTOR);
    saveLastGame(source, id, 1);
    expect(moved()).toBeNull();
  });

  it('leva as regras da última Partida livre (RF-10.16)', () => {
    const source = createTestDatabase();
    const id = seed(source);
    const rules = { match: FREE_MATCH_CONFIG, order: 'shuffle' as const };
    saveFreeMatch(source, id, rules);
    const target = createTestDatabase();
    const { sessionId } = importSession(target, received(source, id));
    expect(sessionByIdQuery(target, sessionId).get()?.freeMatch).toEqual(rules);
  });

  it('volta para o aparelho de origem como outra sessão', () => {
    const first = createTestDatabase();
    const start = seed(first);
    const second = createTestDatabase();
    const there = importSession(second, received(first, start)).sessionId;
    const back = importSession(first, received(second, there)).sessionId;
    expect(back).not.toBe(start);
    expect(loadHistory(first, back)).toHaveLength(loadHistory(first, start).length);
  });

  it('recusa versão mais nova, dados alterados e partida em andamento sem mudar nada', () => {
    const source = createTestDatabase();
    const id = seed(source);
    const target = createTestDatabase();
    const before = snapshot(target);
    const rejected = (change: (data: ReturnType<typeof exportSession>) => void) => {
      const data = received(source, id);
      change(data);
      expect(() => importSession(target, data)).toThrow(BackupError);
      expect(snapshot(target)).toEqual(before);
    };
    expect(() =>
      importSession(target, { ...received(source, id), banco: DATABASE_VERSION + 1 }),
    ).toThrow(NewerSessionError);
    rejected((d) => (d.tabelas.sessions = []));
    rejected((d) => (d.tabelas.players = []));
    rejected((d) => (d.tabelas.players[0].sessionId = 999));
    rejected((d) => (d.tabelas.players[0].name = 3));
    rejected((d) => (d.tabelas.team_draw_members[0].drawId = 999));
    rejected((d) => (d.tabelas.matches[0].status = 'playing'));
    rejected(
      (d) =>
        (d.tabelas.role_games[0].state = {
          ...ROLES,
          players: [{ id: 1, name: 'Ana', role: 'Lobo' }],
        }),
    );
    rejected((d) => (d.tabelas.presets = []));
    expect(() => importSession(target, null)).toThrow(BackupError);
  });

  it('desfaz tudo se a gravação falhar no meio', () => {
    const source = createTestDatabase();
    const data = received(source, seed(source));
    data.tabelas.wheel_states.push({ ...data.tabelas.wheel_states[0] });
    const target = createTestDatabase();
    const before = snapshot(target);
    expect(() => importSession(target, data)).toThrow();
    expect(snapshot(target)).toEqual(before);
  });

  it('percebe a partida em andamento', () => {
    const db = createTestDatabase();
    const id = seed(db);
    expect(hasRunningGame(db, id)).toBe(false);
    db.insert(schema.fodinhaGames)
      .values({ sessionId: id, state: { initialLives: 5, round: 1, players: {}, rounds: [] } })
      .run();
    expect(hasRunningGame(db, id)).toBe(true);
    db.delete(schema.fodinhaGames).run();
    const dealt = { ...ROLES, players: [{ id: 1, name: 'Ana', role: 'Lobo' }] };
    db.update(schema.roleGames).set({ state: dealt }).run();
    expect(hasRunningGame(db, id)).toBe(true);
    db.update(schema.roleGames).set({ state: ROLES }).run();
    expect(hasRunningGame(db, id)).toBe(false);
    db.update(schema.matches).set({ status: 'playing' }).run();
    expect(hasRunningGame(db, id)).toBe(true);
  });
});
