import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import path from 'node:path';

import * as schema from '../schema';
import type { AppDatabase } from '../types';

/**
 * Banco SQLite em memória com as mesmas migrações do app (pasta drizzle/).
 * Usado nos testes de integração da camada de dados.
 */
export function createTestDatabase(): AppDatabase {
  const sqlite = new Database(':memory:');
  sqlite.pragma('foreign_keys = ON');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.resolve(__dirname, '../../../drizzle') });
  return db;
}
