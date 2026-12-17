/**
 * @jest-environment node
 */
import { is } from 'drizzle-orm';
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
import { rollHistoryQuery, saveRoll } from '../dice-repository';
import { addDictionaryWords } from '../dictionary-repository';
import { listPresets } from '../presets-repository';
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
    delete file.tabelas.character_lists;
    delete file.tabelas.player_colors;
    file.tabelas.players.reverse();
    for (const row of file.tabelas.sessions) delete row.lastOpenedAt;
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
    for (const row of file.tabelas.dice_rolls) delete row.kind;
    const target = createTestDatabase();
    restoreBackup(target, parseBackup(JSON.stringify(file)));
    expect(rollHistoryQuery(target, sessionId, 'wheel').all()).toMatchObject([{ groups: [wheel] }]);
    expect(rollHistoryQuery(target, sessionId, 'dice').all()).toMatchObject([{ groups: [die] }]);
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
