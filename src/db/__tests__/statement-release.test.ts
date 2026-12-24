import BetterSqlite from 'better-sqlite3';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { drizzle as drizzleTest } from 'drizzle-orm/better-sqlite3';
import type { SQLiteDatabase } from 'expo-sqlite';
import path from 'node:path';

import * as schema from '../schema';
import { releaseStatements } from '../statement-release';

/** Imita o expo-sqlite sobre um SQLite de verdade, contando os comandos ainda não liberados. */
function fakeExpoDatabase() {
  const sqlite = new BetterSqlite(':memory:');
  migrate(drizzleTest(sqlite), { migrationsFolder: path.resolve(__dirname, '../../../drizzle') });
  const stats = { open: 0, prepared: 0 };
  const prepareSync = (source: string) => {
    const statement = sqlite.prepare(source);
    let failed = false;
    stats.open++;
    stats.prepared++;
    const execute = (raw: boolean) => (params: unknown[]) => {
      try {
        if (statement.reader) {
          const rows = statement.raw(raw).all(...params);
          return { changes: 0, lastInsertRowId: 0, getAllSync: () => rows };
        }
        const { changes, lastInsertRowid } = statement.run(...params);
        return {
          changes,
          lastInsertRowId: Number(lastInsertRowid),
          getAllSync: () => {
            throw new Error('Comando sem linhas não pode ser lido.');
          },
        };
      } catch (error) {
        failed = true;
        throw error;
      }
    };
    return {
      executeSync: execute(false),
      executeForRawResultSync: execute(true),
      finalizeSync: () => {
        stats.open--;
        // Como no SQLite: liberar um comando que falhou devolve a falha dele.
        if (failed) throw new Error('Error finalizing statement');
      },
    };
  };
  return { stats, database: { prepareSync } as unknown as SQLiteDatabase };
}

describe('releaseStatements (RNF-04)', () => {
  it('libera os comandos de gravação, leitura e transação', () => {
    const { stats, database } = fakeExpoDatabase();
    const db = drizzle(releaseStatements(database), { schema });

    const { id } = db
      .insert(schema.sessions)
      .values({ name: 'Domingo' })
      .returning({ id: schema.sessions.id })
      .get();
    db.transaction((tx) => {
      tx.update(schema.sessions).set({ name: 'Sábado' }).where(eq(schema.sessions.id, id)).run();
    });
    const query = db.select({ name: schema.sessions.name }).from(schema.sessions);
    expect(query.all()).toEqual([{ name: 'Sábado' }]);
    expect(query.get()).toEqual({ name: 'Sábado' });
    expect(db.select().from(schema.players).get()).toBeUndefined();

    expect(stats.prepared).toBeGreaterThan(0);
    expect(stats.open).toBe(0);
  });

  it('permite rodar de novo a mesma consulta preparada', () => {
    const { stats, database } = fakeExpoDatabase();
    const db = drizzle(releaseStatements(database), { schema });
    const query = db.select({ name: schema.sessions.name }).from(schema.sessions).prepare();

    expect(query.all()).toEqual([]);
    db.insert(schema.sessions).values({ name: 'Domingo' }).run();
    expect(query.all()).toEqual([{ name: 'Domingo' }]);
    expect(stats.open).toBe(0);
  });

  it('libera o comando que falhou e mantém o erro original', () => {
    const { stats, database } = fakeExpoDatabase();
    const db = drizzle(releaseStatements(database), { schema });
    const values = { key: 'tema', value: 'claro' };
    db.insert(schema.appSettings).values(values).run();

    let failure: unknown;
    try {
      db.insert(schema.appSettings).values(values).run();
    } catch (error) {
      failure = error;
    }
    const cause = failure instanceof Error ? (failure.cause ?? failure) : failure;
    expect(String(cause)).toMatch(/UNIQUE/);
    expect(stats.open).toBe(0);
  });
});
