import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';

import type * as schema from './schema';

/**
 * Banco síncrono do Drizzle com o schema do app, independente do driver.
 * No app é o expo-sqlite; nos testes de integração, o better-sqlite3.
 */
export type AppDatabase = BaseSQLiteDatabase<'sync', unknown, typeof schema>;
