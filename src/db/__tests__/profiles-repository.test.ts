/**
 * @jest-environment node
 */
import Database from 'better-sqlite3';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import journal from '../../../drizzle/meta/_journal.json';
import { createBackup, parseBackup, restoreBackup } from '../backup';
import { tableVersion } from '../backup-versions';
import {
  deleteProfile,
  getProfile,
  listProfiles,
  mergeProfiles,
  profilesInSameSession,
  renameProfile,
  sessionProfileIds,
} from '../profiles-repository';
import * as schema from '../schema';
import {
  addOnlineGuest,
  addPlayer,
  archiveSession,
  createSession,
  deleteArchivedSession,
  removePlayer,
  renamePlayer,
  sessionPlayersQuery,
} from '../sessions-repository';
import { createTestDatabase } from '../testing/test-database';
import type { AppDatabase } from '../types';

let db: AppDatabase;

beforeEach(() => {
  db = createTestDatabase();
});

const summary = (database = db) =>
  listProfiles(database).map((p) => `${p.name}: ${p.sessionCount}`);
const playerId = (sessionId: number, name: string) =>
  sessionPlayersQuery(db, sessionId)
    .all()
    .find((p) => p.name === name)!.id;
const profileId = (name: string) => listProfiles(db).find((p) => p.name === name)!.id;

describe('ligação automática pelo nome (RF-18.2)', () => {
  it('o mesmo nome usa o mesmo perfil, sem diferenciar maiúsculas e acentos', () => {
    createSession(db, 'Uma', ['José', 'Ana']);
    const other = createSession(db, 'Duas', ['jose']);
    addPlayer(db, other, 'Bia');
    addOnlineGuest(db, other, 'ANA');
    expect(summary()).toEqual(['Ana: 2', 'José: 2', 'Bia: 1']);
  });

  it('quem sai e volta à sessão continua no mesmo perfil e conta uma sessão', () => {
    const id = createSession(db, 'Uma', ['Ana', 'Bia']);
    removePlayer(db, id, playerId(id, 'Ana'));
    addPlayer(db, id, 'Ana');
    expect(summary()).toEqual(['Ana: 1', 'Bia: 1']);
  });

  it('traz a data da sessão mais recente de cada um, reaberta ou nova (RF-18.3)', () => {
    const at = (name: string) => listProfiles(db).find((p) => p.name === name)!.lastSessionAt;
    const open = (id: number, ms: number | null) =>
      db
        .update(schema.sessions)
        .set({ createdAt: new Date(1000), lastOpenedAt: ms === null ? null : new Date(ms) })
        .where(eq(schema.sessions.id, id))
        .run();
    const one = createSession(db, 'Uma', ['Ana', 'Bia']);
    const two = createSession(db, 'Duas', ['Ana', 'Caio']);
    open(one, 5000);
    open(two, null);
    expect([at('Ana'), at('Bia'), at('Caio')]).toEqual([5000, 5000, 1000]);
    archiveSession(db, one);
    deleteArchivedSession(db, one);
    expect([at('Ana'), at('Bia'), at('Caio')]).toEqual([1000, null, 1000]);
  });

  it('excluir a sessão mantém o perfil', () => {
    const id = createSession(db, 'Uma', ['Ana']);
    archiveSession(db, id);
    deleteArchivedSession(db, id);
    expect(summary()).toEqual(['Ana: 0']);
  });

  it('dois jogadores da mesma sessão não dividem um perfil', () => {
    const id = createSession(db, 'Uma', ['Ana']);
    renameProfile(db, profileId('Ana'), 'Ana Paula');
    addPlayer(db, id, 'Ana Paula');
    expect(sessionProfileIds(db, id)).toEqual([profileId('Ana Paula')]);
  });
});

describe('troca de nome na sessão (RF-18.2)', () => {
  it('corrigir o nome de um perfil novo corrige o perfil', () => {
    const id = createSession(db, 'Uma', ['Aan']);
    renamePlayer(db, id, playerId(id, 'Aan'), 'Ana');
    expect(summary()).toEqual(['Ana: 1']);
  });

  it('corrigir para o nome de um perfil existente liga a ele e descarta o errado', () => {
    createSession(db, 'Uma', ['Ana']);
    const id = createSession(db, 'Duas', ['Aan']);
    renamePlayer(db, id, playerId(id, 'Aan'), 'Ana');
    expect(summary()).toEqual(['Ana: 2']);
  });

  it('a correção vale também para quem saiu e voltou à sessão', () => {
    createSession(db, 'Uma', ['Ana']);
    const id = createSession(db, 'Duas', ['Aan', 'Biia']);
    for (const [wrong, right] of [
      ['Aan', 'Ana'],
      ['Biia', 'Bia'],
    ]) {
      removePlayer(db, id, playerId(id, wrong));
      addPlayer(db, id, wrong);
      renamePlayer(db, id, playerId(id, wrong), right);
    }
    expect(summary()).toEqual(['Ana: 2', 'Bia: 1']);
    const links = db.select().from(schema.playerProfiles).all();
    expect(links.filter((l) => l.profileId === profileId('Ana'))).toHaveLength(3);
    expect(links.filter((l) => l.profileId === profileId('Bia'))).toHaveLength(2);
  });

  it('não tira o perfil de quem ganha o nome do perfil de outro presente', () => {
    const id = createSession(db, 'Uma', ['Ana', 'Bia']);
    renameProfile(db, profileId('Ana'), 'Ana Paula');
    renamePlayer(db, id, playerId(id, 'Bia'), 'Ana Paula');
    expect(summary()).toEqual(['Ana Paula: 1', 'Bia: 1']);
  });

  it('trocar por outra pessoa não mexe no perfil usado em outra sessão', () => {
    createSession(db, 'Uma', ['Ana']);
    const id = createSession(db, 'Duas', ['Ana']);
    renamePlayer(db, id, playerId(id, 'Ana'), 'Bia');
    expect(summary()).toEqual(['Ana: 1', 'Bia: 1']);
  });

  it('não apaga o perfil que veio de uma sessão já excluída', () => {
    const old = createSession(db, 'Uma', ['Ana']);
    archiveSession(db, old);
    deleteArchivedSession(db, old);
    db.update(schema.profiles)
      .set({ createdAt: new Date(0) })
      .run();
    const id = createSession(db, 'Duas', ['Ana']);
    renamePlayer(db, id, playerId(id, 'Ana'), 'Bia');
    expect(summary()).toEqual(['Bia: 1', 'Ana: 0']);
  });

  it('o perfil renomeado à mão continua ligado', () => {
    const id = createSession(db, 'Uma', ['Ana']);
    renameProfile(db, profileId('Ana'), 'Ana Paula');
    renamePlayer(db, id, playerId(id, 'Ana'), 'Aninha');
    expect(summary()).toEqual(['Ana Paula: 1']);
  });
});

describe('editar e excluir (RF-18.5)', () => {
  it('renomeia sem mudar o jogador da sessão e recusa nome repetido', () => {
    const id = createSession(db, 'Uma', ['Ana', 'Bia']);
    expect(renameProfile(db, profileId('Ana'), 'bia')).toBe('duplicate');
    expect(renameProfile(db, profileId('Ana'), '  Ana   Paula ')).toBeNull();
    expect(getProfile(db, profileId('Ana Paula'))).toMatchObject({ sessionCount: 1 });
    expect(playerId(id, 'Ana')).toBeDefined();
  });

  it('exclui só o perfil', () => {
    const id = createSession(db, 'Uma', ['Ana', 'Bia']);
    deleteProfile(db, profileId('Ana'));
    expect(summary()).toEqual(['Bia: 1']);
    expect(sessionPlayersQuery(db, id).all()).toHaveLength(2);
  });
});

describe('juntar perfis (RF-18.7)', () => {
  it('soma as sessões no perfil que fica e apaga o outro, sem mudar o nome na sessão', () => {
    createSession(db, 'Uma', ['Beatriz', 'Ana']);
    const id = createSession(db, 'Duas', ['Bia', 'Ana']);
    expect(mergeProfiles(db, profileId('Beatriz'), profileId('Bia'))).toBe(true);
    expect(summary()).toEqual(['Ana: 2', 'Beatriz: 2']);
    expect(playerId(id, 'Bia')).toBeDefined();
  });

  it('recusa perfis da mesma sessão, até de quem já saiu dela', () => {
    const id = createSession(db, 'Uma', ['Ana', 'Bia']);
    createSession(db, 'Duas', ['Caio']);
    removePlayer(db, id, playerId(id, 'Bia'));
    expect(profilesInSameSession(db, profileId('Ana'))).toEqual(new Set([profileId('Bia')]));
    expect(mergeProfiles(db, profileId('Ana'), profileId('Bia'))).toBe(false);
    expect(mergeProfiles(db, profileId('Ana'), profileId('Ana'))).toBe(false);
    expect(mergeProfiles(db, profileId('Ana'), 999)).toBe(false);
    expect(summary()).toEqual(['Ana: 1', 'Bia: 1', 'Caio: 1']);
  });

  it('o perfil que fica guarda a data do mais antigo', () => {
    createSession(db, 'Uma', ['Bia']);
    db.update(schema.profiles)
      .set({ createdAt: new Date(0) })
      .run();
    createSession(db, 'Duas', ['Beatriz']);
    mergeProfiles(db, profileId('Beatriz'), profileId('Bia'));
    expect(db.select().from(schema.profiles).all()).toMatchObject([
      { name: 'Beatriz', createdAt: new Date(0) },
    ]);
  });
});

it('a cópia de segurança leva os perfis, e a anterior a eles liga pelo nome (RF-15.9)', () => {
  createSession(db, 'Uma', ['Ana', 'Bia']);
  createSession(db, 'Duas', ['ana']);
  renameProfile(db, profileId('Bia'), 'Beatriz');
  const file = createBackup(db, null);

  const same = createTestDatabase();
  restoreBackup(same, parseBackup(JSON.stringify(file)));
  expect(summary(same)).toEqual(['Ana: 2', 'Beatriz: 1']);

  file.banco = 31;
  for (const [table, version] of Object.entries(tableVersion)) {
    if (version > file.banco) delete file.tabelas[table];
  }
  for (const row of file.tabelas.sessions) {
    delete row.lastGame;
    delete row.freeMatch;
  }
  const old = createTestDatabase();
  restoreBackup(old, parseBackup(JSON.stringify(file)));
  expect(summary(old)).toEqual(['Ana: 2', 'Bia: 1']);
});

it('a migração cria os perfis de quem já estava nas sessões', () => {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const run = (tag: string) =>
    sqlite.exec(readFileSync(path.resolve(__dirname, `../../../drizzle/${tag}.sql`), 'utf8'));
  const tags = journal.entries.map((e) => e.tag);
  const index = tags.findIndex((tag) => tag.endsWith('_profiles'));
  tags.slice(0, index).forEach(run);
  sqlite.exec(`INSERT INTO sessions (name) VALUES ('Uma'), ('Duas');
    INSERT INTO players (session_id, name, position)
    VALUES (1, 'Érica', 0), (1, 'Ana', 1), (2, 'ERICA', 0), (2, 'João', 1);`);
  tags.slice(index).forEach(run);

  const migrated = drizzle(sqlite, { schema });
  expect(summary(migrated)).toEqual(['ERICA: 2', 'Ana: 1', 'João: 1']);
  createSession(migrated, 'Três', ['érica', 'joao', 'Novo']);
  expect(summary(migrated)).toEqual(['ERICA: 3', 'João: 2', 'Ana: 1', 'Novo: 1']);
});
