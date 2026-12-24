import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseAsync } from 'expo-sqlite';
import { Platform } from 'react-native';

import migrations from '../../drizzle/migrations';
import { migrateWebDatabase } from './migrate-web';
import * as schema from './schema';
import { releaseStatements } from './statement-release';
import { setTemporaryDatabase } from './temporary-mode';
import { keepOriginalTransactionError } from './transaction-error';

export type Database = ExpoSQLiteDatabase<typeof schema>;

const DATABASE_NAME = 'auxiliar-de-jogos.db';

/** Banco só na memória, quando o navegador não deixa abrir os dados salvos (RF-15.13). */
const TEMPORARY_DATABASE_NAME = ':memory:';

async function openAndMigrate(name: string): Promise<Database> {
  // `enableChangeListener` habilita o useLiveQuery do Drizzle.
  const expoDb = await openDatabaseAsync(name, { enableChangeListener: true });
  // Ajustes de conexão ficam fora da transação de migração.
  // WAL melhora o desempenho; chaves estrangeiras (ON DELETE CASCADE) precisam ser ligadas por conexão.
  await expoDb.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const db = keepOriginalTransactionError(drizzle(releaseStatements(expoDb), { schema }));
  if (Platform.OS === 'web') await migrateWebDatabase(expoDb, migrations);
  else await migrate(db, migrations);
  return db;
}

let databasePromise: Promise<Database> | null = null;

/**
 * Abre o banco local (RNF-04) e aplica as migrações uma única vez.
 * Chamadas repetidas reutilizam a mesma conexão.
 */
export function getDatabase(): Promise<Database> {
  if (!databasePromise) {
    databasePromise = openAndMigrate(DATABASE_NAME).catch((error: unknown) => {
      databasePromise = null; // permite tentar de novo
      throw error;
    });
  }
  return databasePromise;
}

let temporaryPromise: Promise<Database> | null = null;

/**
 * Banco vazio só na memória da página, para usar o app quando o navegador não deixa abrir
 * os dados salvos (RF-15.13). Tudo some ao fechar ou recarregar a página.
 */
export function getTemporaryDatabase(): Promise<Database> {
  if (!temporaryPromise) {
    setTemporaryDatabase(true);
    temporaryPromise = openAndMigrate(TEMPORARY_DATABASE_NAME).catch((error: unknown) => {
      setTemporaryDatabase(false);
      temporaryPromise = null;
      throw error;
    });
  }
  return temporaryPromise;
}
