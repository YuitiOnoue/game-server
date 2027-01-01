/**
 * @jest-environment node
 */
import Database from 'better-sqlite3';
import { getTableColumns, getTableName, is } from 'drizzle-orm';
import { readMigrationFiles } from 'drizzle-orm/migrator';
import path from 'node:path';
import { SQLiteTable } from 'drizzle-orm/sqlite-core';

import {
  BACKUP_TABLES,
  BackupError,
  backupFileName,
  createBackup,
  DATABASE_VERSION,
  parseBackup,
  restoreBackup,
  type BackupFile,
} from '../backup';
import { hasBackupJsonValidator } from '../backup-json';
import { columnVersion, tableVersion } from '../backup-versions';
import { rollHistoryQuery, saveRoll } from '../dice-repository';
import { addDictionaryWords } from '../dictionary-repository';
import { drawGroupWord, groupWordCount, replaceGroupWords } from '../group-words-repository';
import { startMatch, applyMatchAction } from '../matches-repository';
import { DEFAULT_MATCH_CONFIG } from '../../domain/preset';
import { createQse, nextReveal } from '../../domain/quem-sou-eu';
import { listPresets } from '../presets-repository';
import { startPhraseGame } from '../phrase-game-repository';
import { playerColorsQuery } from '../player-colors-repository';
import * as schema from '../schema';
import {
  addPlayer,
  createSession,
  removePlayer,
  sessionPlayersQuery,
} from '../sessions-repository';
import { getSetting, setSetting, THEME_PREFERENCE } from '../settings-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

function seed(db: AppDatabase) {
  const sessionId = createSession(db, 'Noite de jogos', ['Ana', 'Bia', 'Caio']);
  addDictionaryWords(db, [{ text: 'Praia', category: 'Lugares', hint: null, forbidden: ['mar'] }]);
  setSetting(db, THEME_PREFERENCE, 'dark');
  return sessionId;
}

/** Arquivo exportado, como texto e de volta, para mexer nos campos nos testes. */
function exported(db: AppDatabase): BackupFile {
  return JSON.parse(JSON.stringify(createBackup(db, '0.23.1'))) as BackupFile;
}

function expectRejected(file: unknown, message: RegExp) {
  expect(() => parseBackup(JSON.stringify(file))).toThrow(BackupError);
  expect(() => parseBackup(JSON.stringify(file))).toThrow(message);
}

describe('cópia de segurança (RF-15.9)', () => {
  it('inclui todas as tabelas do schema', () => {
    const tables = Object.values(schema).filter((value) => is(value, SQLiteTable));
    expect(new Set(BACKUP_TABLES)).toEqual(new Set(tables));
    expect(BACKUP_TABLES).toHaveLength(tables.length);
  });

  it('reflete as tabelas e colunas de cada versão das migrações', () => {
    const db = new Database(':memory:');
    const migrations = readMigrationFiles({
      migrationsFolder: path.resolve(__dirname, '../../../drizzle'),
    });
    try {
      for (const [idx, migration] of migrations.entries()) {
        for (const statement of migration.sql) db.exec(statement);
        const version = idx + 1;
        const names = db
          .prepare(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'",
          )
          .all() as { name: string }[];
        expect(names.map(({ name }) => name).sort()).toEqual(
          Object.keys(tableVersion)
            .filter((name) => tableVersion[name] <= version)
            .sort(),
        );
        for (const { name } of names) {
          const table = BACKUP_TABLES.find((table) => getTableName(table) === name)!;
          const columns = getTableColumns(table);
          const expected = Object.entries(columns)
            .filter(([key]) => (columnVersion[name]?.[key] ?? tableVersion[name]) <= version)
            .map(([, column]) => column.name)
            .sort();
          const actual = db.prepare('SELECT name FROM pragma_table_info(?)').all(name) as {
            name: string;
          }[];
          expect(actual.map((column) => column.name).sort()).toEqual(expected);
        }
      }
    } finally {
      db.close();
    }
  });

  it('mantém um validador para cada coluna JSON', () => {
    for (const table of BACKUP_TABLES) {
      for (const [key, column] of Object.entries(getTableColumns(table))) {
        if (column.columnType === 'SQLiteTextJson') {
          expect(hasBackupJsonValidator(getTableName(table), key)).toBe(true);
        }
      }
    }
  });

  it('exporta e importa os mesmos dados em outro aparelho', () => {
    const source = createTestDatabase();
    seed(source);
    const file = createBackup(source, '0.23.1', new Date('2026-12-10T12:00:00Z'));
    expect(file).toMatchObject({ app: 'auxiliar-de-jogos', banco: DATABASE_VERSION });

    const target = createTestDatabase();
    const parsed = parseBackup(JSON.stringify(file));
    expect(parsed.sessionCount).toBe(1);
    restoreBackup(target, parsed);

    const again = createBackup(target, '0.23.1', new Date('2026-12-10T12:00:00Z'));
    expect(again).toEqual(file);
    expect(getSetting(target, THEME_PREFERENCE)).toBe('dark');
  });

  it('restaura uma cópia da versão 41, anterior à tabela de Ordem Secreta', () => {
    const source = createTestDatabase();
    seed(source);
    const file = exported(source);
    file.banco = 41;
    delete file.tabelas.secret_order_rounds;
    delete file.tabelas.most_likely_games;
    delete file.tabelas.most_likely_questions;

    const target = createTestDatabase();
    restoreBackup(target, parseBackup(JSON.stringify(file)));
    const restored = exported(target);
    expect(restored.tabelas.sessions).toEqual(file.tabelas.sessions);
    expect(restored.tabelas.secret_order_rounds).toEqual([]);
    expect(restored.tabelas.most_likely_games).toEqual([]);
    expect(restored.tabelas.most_likely_questions).toEqual([]);
  });

  it('substitui tudo o que havia no aparelho, inclusive os presets de exemplo', () => {
    const source = createTestDatabase();
    source.delete(schema.presets).run();
    const sessionId = seed(source);
    const target = createTestDatabase();
    createSession(target, 'Outra sessão', ['Zé']);
    expect(listPresets(target).length).toBeGreaterThan(0);

    restoreBackup(target, parseBackup(JSON.stringify(createBackup(source, null))));

    expect(
      target
        .select()
        .from(schema.sessions)
        .all()
        .map((s) => s.name),
    ).toEqual(['Noite de jogos']);
    expect(
      sessionPlayersQuery(target, sessionId)
        .all()
        .map((p) => p.name),
    ).toEqual(['Ana', 'Bia', 'Caio']);
    expect(listPresets(target)).toEqual([]);
  });

  it('restaura Adivinhe a frase e recusa votos com formato inválido (FRA-01.3)', () => {
    const source = createTestDatabase();
    const sessionId = seed(source);
    const players = sessionPlayersQuery(source, sessionId).all();
    startPhraseGame(source, sessionId, 'ABCDE', players, players[0].id);
    const file = exported(source);
    const target = createTestDatabase();
    restoreBackup(target, parseBackup(JSON.stringify(file)));
    expect(exported(target).tabelas.phrase_games).toEqual(file.tabelas.phrase_games);

    const row = file.tabelas.phrase_games[0];
    row.state = { ...(row.state as object), phase: { kind: 'voting', phrases: [], votes: [{}] } };
    expectRejected(file, /danificado/);
  });

  it('restaura as Pérolas da partida e recusa frase com formato inválido (FRA-05.3)', () => {
    const source = createTestDatabase();
    const sessionId = seed(source);
    const players = sessionPlayersQuery(source, sessionId)
      .all()
      .map(({ id, name }) => ({ id, name }));
    const pearl = {
      turnId: players[0].id,
      turnName: players[0].name,
      authorId: players[1].id,
      authorName: players[1].name,
      text: 'Bora lá',
      votes: 2,
      elapsedMs: 12_000,
      guessed: true,
    };
    source
      .insert(schema.phraseResults)
      .values({ sessionId, players, pearls: [pearl] })
      .run();
    const file = exported(source);
    const target = createTestDatabase();
    restoreBackup(target, parseBackup(JSON.stringify(file)));
    expect(exported(target).tabelas.phrase_results).toEqual(file.tabelas.phrase_results);

    file.tabelas.phrase_results[0].pearls = [{ ...pearl, votes: 'dois' }];
    expectRejected(file, /danificado/);
  });

  it('restaura a colocação do Quem sou eu? e recusa posição com formato inválido (QSE-05.4)', () => {
    const source = createTestDatabase();
    const sessionId = seed(source);
    const [first, second] = sessionPlayersQuery(source, sessionId).all();
    const placement = [
      { playerId: first.id, name: first.name, character: 'Saci', position: 1 },
      { playerId: second.id, name: second.name, character: 'Shrek', position: null },
    ];
    source.insert(schema.qseResults).values({ sessionId, placement }).run();
    const file = exported(source);
    const target = createTestDatabase();
    restoreBackup(target, parseBackup(JSON.stringify(file)));
    expect(exported(target).tabelas.qse_results).toEqual(file.tabelas.qse_results);

    file.tabelas.qse_results[0].placement = [{ ...placement[0], position: 'primeiro' }];
    expectRejected(file, /danificado/);
  });

  it('continua numerando depois dos dados importados', () => {
    const source = createTestDatabase();
    seed(source);
    seed(source);
    const target = createTestDatabase();
    restoreBackup(target, parseBackup(JSON.stringify(createBackup(source, null))));
    const id = createSession(target, 'Nova', ['Duda']);
    expect(id).toBe(3);
  });

  it('preserva a cor dos jogadores removidos após restaurar (RF-01.15)', () => {
    const source = createTestDatabase();
    const sessionId = seed(source);
    const removed = sessionPlayersQuery(source, sessionId).all()[2];
    removePlayer(source, sessionId, removed.id);

    const target = createTestDatabase();
    restoreBackup(target, parseBackup(JSON.stringify(exported(source))));
    addPlayer(target, sessionId, removed.name);

    const newcomer = sessionPlayersQuery(target, sessionId).all()[2];
    expect(newcomer.id).toBeGreaterThan(removed.id);
    expect(playerColorsQuery(target, sessionId).all()).toEqual(
      expect.arrayContaining([
        { sessionId, playerId: removed.id, slot: 2 },
        { sessionId, playerId: newcomer.id, slot: 3 },
      ]),
    );
  });

  it('aceita cópia de versão mais antiga, sem tabelas e campos que vieram depois', () => {
    const source = createTestDatabase();
    seed(source);
    const file = exported(source);
    file.banco = 1;
    file.tabelas = { sessions: file.tabelas.sessions, players: file.tabelas.players };
    file.tabelas.players.reverse();
    for (const row of file.tabelas.sessions) {
      delete row.lastOpenedAt;
      delete row.lastGame;
      delete row.freeMatch;
    }
    const parsed = parseBackup(JSON.stringify(file));
    const target = createTestDatabase();
    restoreBackup(target, parsed);
    expect(target.select().from(schema.sessions).get()?.lastOpenedAt).toBeNull();
    expect(playerColorsQuery(target, 1).all()).toMatchObject([
      { playerId: 1, slot: 0 },
      { playerId: 2, slot: 1 },
      { playerId: 3, slot: 2 },
    ]);
  });

  it('cópia anterior à coluna kind separa a roleta dos dados pelo rótulo (RF-06.11)', () => {
    const source = createTestDatabase();
    const sessionId = seed(source);
    const wheel = { label: 'Roleta (Letras)', values: ['K'], summable: false };
    const die = { label: 'd6', values: ['3'], summable: true };
    saveRoll(source, sessionId, { groups: [wheel], total: null }, 'wheel');
    saveRoll(source, sessionId, { groups: [die], total: 3 });
    const file = exported(source);
    file.banco = 25;
    for (const [table, version] of Object.entries(tableVersion)) {
      if (version > file.banco) delete file.tabelas[table];
    }
    for (const row of file.tabelas.dice_rolls) delete row.kind;
    for (const row of file.tabelas.sessions) {
      delete row.lastGame;
      delete row.freeMatch;
    }
    const target = createTestDatabase();
    restoreBackup(target, parseBackup(JSON.stringify(file)));
    expect(rollHistoryQuery(target, sessionId, 'wheel').all()).toMatchObject([{ groups: [wheel] }]);
    expect(rollHistoryQuery(target, sessionId, 'dice').all()).toMatchObject([{ groups: [die] }]);
  });

  it('restaura o banco do grupo sem colocar palavras já sorteadas de volta', () => {
    const source = createTestDatabase();
    const sessionId = seed(source);
    replaceGroupWords(source, sessionId, ['Navio', 'Trem']);
    expect(drawGroupWord(source, sessionId, () => 0)).toBe('Navio');

    const target = createTestDatabase();
    restoreBackup(target, parseBackup(JSON.stringify(exported(source))));
    expect(groupWordCount(target, sessionId)).toEqual({ total: 2, remaining: 1 });
    expect(drawGroupWord(target, sessionId, () => 0)).toBe('Trem');
  });

  it('recusa arquivo que não é cópia do app', () => {
    expect(() => parseBackup('não é json')).toThrow(/não é uma cópia de segurança/);
    expectRejected({ app: 'outro', tipo: 'copia-de-seguranca' }, /não é uma cópia/);
    expectRejected([1, 2], /não é uma cópia/);
  });

  it('recusa cópia de versão mais nova do app', () => {
    const file = exported(createTestDatabase());
    file.banco = DATABASE_VERSION + 1;
    expectRejected(file, /versão mais nova/);
  });

  it('recusa tabela, campo, tipo ou opção desconhecidos', () => {
    const source = createTestDatabase();
    seed(source);
    const base = () => exported(source);

    const unknownTable = base();
    unknownTable.tabelas.sqlite_master = [];
    expectRejected(unknownTable, /danificado/);

    const unknownField = base();
    unknownField.tabelas.sessions[0].extra = 1;
    expectRejected(unknownField, /danificado/);

    const wrongType = base();
    wrongType.tabelas.players[0].position = '1; DROP TABLE players';
    expectRejected(wrongType, /danificado/);

    const wrongEnum = base();
    wrongEnum.tabelas.sessions[0].status = 'hacked';
    expectRejected(wrongEnum, /danificado/);

    const missing = base();
    delete missing.tabelas.players[0].name;
    expectRejected(missing, /danificado/);

    const nullRequired = base();
    nullRequired.tabelas.players[0].name = null;
    expectRejected(nullRequired, /danificado/);

    const longText = base();
    longText.tabelas.players[0].name = 'a'.repeat(20_001);
    expectRejected(longText, /danificado/);

    const deepJson = base();
    let nested: unknown = 'fundo';
    for (let i = 0; i < 40; i++) nested = [nested];
    deepJson.tabelas.dictionary_words[0].forbidden = nested;
    expectRejected(deepJson, /danificado/);
  });

  it('restaura uma cópia completa com todas as tabelas vazias', () => {
    const db = createTestDatabase();
    seed(db);
    const file = exported(db);
    for (const table of Object.keys(file.tabelas)) file.tabelas[table] = [];
    const backup = parseBackup(JSON.stringify(file));
    expect(backup.sessionCount).toBe(0);
    restoreBackup(db, backup);
    expect(exported(db).tabelas).toEqual(file.tabelas);
  });

  it('preserva o destino quando faltar tabela ou coluna da versão declarada', () => {
    const db = createTestDatabase();
    seed(db);
    const before = exported(db).tabelas;
    const missingTable = exported(db);
    delete missingTable.tabelas.players;
    const missingNullable = exported(db);
    delete missingNullable.tabelas.sessions[0].lastOpenedAt;
    const missingDefault = exported(db);
    delete missingDefault.tabelas.sessions[0].status;
    const emptyMap = { ...exported(db), tabelas: {} };
    for (const file of [missingTable, missingNullable, missingDefault, emptyMap]) {
      expect(() => restoreBackup(db, parseBackup(JSON.stringify(file)))).toThrow(/danificado/);
      expect(exported(db).tabelas).toEqual(before);
    }
  });

  it('valida os tipos internos do preset e do estado da partida, inclusive o desfazer', () => {
    const db = createTestDatabase();
    const sessionId = seed(db);
    const id = startMatch(db, sessionId, {
      config: DEFAULT_MATCH_CONFIG,
      players: [1, 2, 3],
      teams: [],
    });
    applyMatchAction(db, id, { type: 'addPoints', key: 'p:1', delta: 1 });
    const before = exported(db).tabelas;
    expect(() => parseBackup(JSON.stringify(exported(db)))).not.toThrow();

    const presetText = exported(db);
    presetText.tabelas.presets[0].config = 'texto';
    const presetNested = exported(db);
    presetNested.tabelas.presets[0].config = {
      ...(presetNested.tabelas.presets[0].config as object),
      match: { ...DEFAULT_MATCH_CONFIG, scoring: { ...DEFAULT_MATCH_CONFIG.scoring, win: [] } },
    };
    const undoNested = exported(db);
    const state = undoNested.tabelas.matches[0].state as {
      undo: { previous: { score: { rounds: unknown } } };
    };
    state.undo.previous.score.rounds = [{ 'p:1': 'ponto' }];

    for (const file of [presetText, presetNested, undoNested]) {
      expect(() => restoreBackup(db, parseBackup(JSON.stringify(file)))).toThrow(/danificado/);
      expect(exported(db).tabelas).toEqual(before);
    }
  });

  it('valida a roda e os índices da partida de Quem sou eu? e do desfazer', () => {
    const db = createTestDatabase();
    const sessionId = seed(db);
    const previous = createQse({
      players: sessionPlayersQuery(db, sessionId).all(),
      source: 'dicionario',
      turnSeconds: 90,
      characters: ['Astronauta', 'Cientista', 'Pianista'],
      oneDevice: true,
    });
    const state = {
      ...nextReveal(previous),
      round: 2,
      times: { [previous.players[0].id]: 1500 },
      guessedRounds: { [previous.players[0].id]: 1 },
    };
    db.insert(schema.qseGames).values({ sessionId, state, previous }).run();

    const before = exported(db).tabelas;
    const restored = createTestDatabase();
    restoreBackup(restored, parseBackup(JSON.stringify(exported(db))));
    expect(restored.select().from(schema.qseGames).get()).toEqual({ sessionId, state, previous });

    const invalidStates = [
      { ...state, players: [] },
      { ...state, players: state.players.slice(0, 1), step: 0 },
      { ...state, step: -1 },
      { ...state, step: state.players.length },
      { ...state, phase: 'jogo', turn: state.players.length },
      { ...state, finish: 'outro' },
      { ...state, turnSeconds: 0 },
      { ...state, turnSeconds: '90' },
      { ...state, showWritten: 'sim' },
      { ...state, times: { 1: 'x' } },
      { ...state, assignment: { mode: 'hidden', circle: [] } },
      {
        ...state,
        assignment: { mode: 'random', circle: state.players.map(() => state.players[0].id) },
      },
    ];
    for (const column of ['state', 'previous']) {
      for (const invalid of invalidStates) {
        const file = exported(db);
        file.tabelas.qse_games[0][column] = invalid;
        expect(() => restoreBackup(db, parseBackup(JSON.stringify(file)))).toThrow(/danificado/);
        expect(exported(db).tabelas).toEqual(before);
      }
    }
  });

  it('restaura o sorteio de destinatários do Quem sou eu? (QSE-01.7)', () => {
    const db = createTestDatabase();
    const sessionId = seed(db);
    const state = createQse({
      players: sessionPlayersQuery(db, sessionId).all(),
      source: 'jogadores',
      turnSeconds: null,
      recipient: 'random',
    });
    db.insert(schema.qseGames).values({ sessionId, state, previous: null }).run();

    const restored = createTestDatabase();
    restoreBackup(restored, parseBackup(JSON.stringify(exported(db))));
    expect(restored.select().from(schema.qseGames).get()?.state).toEqual(state);
  });

  it('não muda nada se a gravação falhar no meio', () => {
    const source = createTestDatabase();
    seed(source);
    const file = exported(source);
    // Jogador de uma sessão que não está no arquivo: a chave estrangeira recusa.
    file.tabelas.players[2].sessionId = 99;
    const parsed = parseBackup(JSON.stringify(file));

    const target = createTestDatabase();
    createSession(target, 'Fica', ['Zé']);
    expect(() => restoreBackup(target, parsed)).toThrow(BackupError);
    expect(
      target
        .select()
        .from(schema.sessions)
        .all()
        .map((s) => s.name),
    ).toEqual(['Fica']);
  });

  it('dá nome ao arquivo com a data do dia', () => {
    expect(backupFileName(new Date(2026, 11, 3, 23, 30))).toBe('auxiliar-de-jogos-2026-12-03.json');
  });
});
