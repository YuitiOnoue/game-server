import type { SQLiteDatabase } from 'expo-sqlite';

type MigrationBundle = {
  journal: { entries: readonly { idx: number; tag: string; when: number }[] };
  migrations: Readonly<Record<string, string>>;
};

/**
 * Aplica as migrações empacotadas antes de expor o banco à interface (RF-15.3).
 * Mantém a tabela do Drizzle para reutilizar os bancos existentes. No WebKit, ampliar
 * arquivos do OPFS precisa da thread principal livre durante as gravações.
 */
export async function migrateWebDatabase(
  db: Pick<SQLiteDatabase, 'execAsync' | 'getFirstAsync' | 'runAsync' | 'withTransactionAsync'>,
  bundle: MigrationBundle,
): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS "__drizzle_migrations" (
      id SERIAL PRIMARY KEY,
      hash text NOT NULL,
      created_at numeric
    )
  `);
  const latest = await db.getFirstAsync<{ created_at: number }>(
    'SELECT created_at FROM "__drizzle_migrations" ORDER BY created_at DESC LIMIT 1',
  );
  const pending = bundle.journal.entries.filter(
    ({ when }) => !latest || Number(latest.created_at) < when,
  );
  if (pending.length === 0) return;

  // O banco ainda não é usado por outras telas durante esta transação.
  await db.withTransactionAsync(async () => {
    for (const entry of pending) {
      const script = bundle.migrations[`m${String(entry.idx).padStart(4, '0')}`];
      if (!script) throw new Error(`Migração ausente: ${entry.tag}`);
      for (const statement of script.split('--> statement-breakpoint')) {
        if (statement.trim()) await db.execAsync(statement);
      }
      await db.runAsync(
        'INSERT INTO "__drizzle_migrations" (hash, created_at) VALUES (?, ?)',
        '',
        entry.when,
      );
    }
  });
}
