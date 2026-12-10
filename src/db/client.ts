import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import migrations from '../../drizzle/migrations';
import * as schema from './schema';

export type Database = ExpoSQLiteDatabase<typeof schema>;

const DATABASE_NAME = 'auxiliar-de-jogos.db';

async function openAndMigrate(): Promise<Database> {
  // `enableChangeListener` habilita o useLiveQuery do Drizzle.
  const expoDb = await openDatabaseAsync(DATABASE_NAME, { enableChangeListener: true });
  // Ajustes de conexão ficam fora da transação de migração.
  // WAL melhora o desempenho; chaves estrangeiras (ON DELETE CASCADE) precisam ser ligadas por conexão.
  // Na web (RF-15.2) o diário volta ao padrão (DELETE; o modo fica gravado no arquivo, então
  // precisa ser explícito para bancos criados com WAL): com WAL, depois de recarregar a página
  // o Safari deixava a conexão nova ler mas não gravar, até a antiga soltar o arquivo.
  await expoDb.execAsync(
    Platform.OS === 'web'
      ? 'PRAGMA journal_mode = DELETE; PRAGMA foreign_keys = ON;'
      : 'PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;',
  );
  const db = drizzle(expoDb, { schema });
  await migrate(db, migrations);
  if (Platform.OS === 'web') releaseOnPageHide(expoDb);
  return db;
}

/**
 * Versão web (RF-15.2): o arquivo do banco no navegador (OPFS) só aceita uma conexão por vez.
 * Ao recarregar ou sair da página, o Safari pode demorar a soltar a conexão da página antiga
 * (ou guardá-la no cache de voltar), e a página nova fica esperando até dar erro. Fechar o
 * banco ao esconder a página solta o arquivo na hora; se o navegador trouxer a página de volta
 * do cache, ela recarrega para abrir o banco de novo.
 */
function releaseOnPageHide(expoDb: SQLiteDatabase) {
  if (typeof window === 'undefined') return;
  window.addEventListener(
    'pagehide',
    () => {
      databasePromise = null;
      void expoDb.closeAsync().catch(() => {});
    },
    { once: true },
  );
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) window.location.reload();
  });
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
