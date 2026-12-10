import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseAsync } from 'expo-sqlite';

import migrations from '../../drizzle/migrations';
import * as schema from './schema';

export type Database = ExpoSQLiteDatabase<typeof schema>;

const DATABASE_NAME = 'auxiliar-de-jogos.db';

async function openAndMigrate(): Promise<Database> {
  // `enableChangeListener` habilita o useLiveQuery do Drizzle.
  const expoDb = await openDatabaseAsync(DATABASE_NAME, { enableChangeListener: true });
  // Ajustes de conexão ficam fora da transação de migração.
  // WAL melhora o desempenho; chaves estrangeiras (ON DELETE CASCADE) precisam ser ligadas por conexão.
  await expoDb.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const db = drizzle(expoDb, { schema });
  await migrate(db, migrations);
  return db;
}

let databasePromise: Promise<Database> | null = null;

/**
 * Abre o banco local (RNF-04) e aplica as migrações uma única vez.
 * Chamadas repetidas reutilizam a mesma conexão.
 */
export function getDatabase(): Promise<Database> {
  if (!databasePromise) {
    databasePromise = openAndMigrate().catch((error: unknown) => {
      databasePromise = null; // permite tentar de novo
      throw error;
    });
  }
  return databasePromise;
}
