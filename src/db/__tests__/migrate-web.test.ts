/** @jest-environment node */
import SQLite from 'better-sqlite3';

import { migrateWebDatabase } from '../migrate-web';

const firstMigration = {
  idx: 0,
  tag: '0000_sessoes',
  when: 100,
};
const secondMigration = { idx: 1, tag: '0001_rodadas', when: 200 };
const bundle = {
  journal: { entries: [firstMigration, secondMigration] },
  migrations: {
    m0000: 'CREATE TABLE sessoes (id INTEGER PRIMARY KEY, nome TEXT NOT NULL);',
    m0001:
      'CREATE TABLE rodadas (pontos INTEGER);--> statement-breakpoint\n' +
      'ALTER TABLE sessoes ADD COLUMN rodada INTEGER NOT NULL DEFAULT 1;',
  },
};

function openDatabase() {
  const sqlite = new SQLite(':memory:');
  const db: Parameters<typeof migrateWebDatabase>[0] = {
    execAsync: async (sql) => {
      sqlite.exec(sql);
    },
    getFirstAsync: async <T>(sql: string) => (sqlite.prepare(sql).get() as T | undefined) ?? null,
    runAsync: async (sql: string, ...params: unknown[]) => {
      const result = sqlite.prepare(sql).run(...params);
      return { changes: result.changes, lastInsertRowId: Number(result.lastInsertRowid) };
    },
    withTransactionAsync: async (task) => {
      sqlite.exec('BEGIN');
      try {
        await task();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { db, sqlite };
}

test('reaplica apenas as migrações novas e mantém os dados registrados pelo Drizzle', async () => {
  const { db, sqlite } = openDatabase();
  sqlite.exec(`
    CREATE TABLE "__drizzle_migrations" (id SERIAL PRIMARY KEY, hash TEXT NOT NULL, created_at NUMERIC);
    INSERT INTO "__drizzle_migrations" (hash, created_at) VALUES ('', 100);
    ${bundle.migrations.m0000}
    INSERT INTO sessoes (nome) VALUES ('Sexta de jogos');
  `);
  try {
    await migrateWebDatabase(db, bundle);
    await migrateWebDatabase(db, bundle);

    expect(sqlite.prepare('SELECT nome, rodada FROM sessoes').all()).toEqual([
      { nome: 'Sexta de jogos', rodada: 1 },
    ]);
    expect(
      sqlite.prepare('SELECT created_at FROM "__drizzle_migrations" ORDER BY created_at').all(),
    ).toEqual([{ created_at: 100 }, { created_at: 200 }]);
  } finally {
    sqlite.close();
  }
});

test('reverte as alterações e as marcas da migração quando um comando falha', async () => {
  const { db, sqlite } = openDatabase();
  try {
    await expect(
      migrateWebDatabase(db, {
        ...bundle,
        migrations: { ...bundle.migrations, m0001: 'INSERT INTO inexistente VALUES (1);' },
      }),
    ).rejects.toThrow('inexistente');
    expect(sqlite.prepare('SELECT created_at FROM "__drizzle_migrations"').all()).toEqual([]);
    expect(sqlite.prepare("SELECT name FROM sqlite_master WHERE name = 'sessoes'").all()).toEqual(
      [],
    );
  } finally {
    sqlite.close();
  }
});
