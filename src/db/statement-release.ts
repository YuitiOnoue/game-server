import type { SQLiteDatabase, SQLiteStatement } from 'expo-sqlite';

type Params = Parameters<SQLiteStatement['executeSync']>[0];
type Execution = { changes: number; lastInsertRowId: number; getAllSync: () => unknown[] };

/** Comandos que devolvem linhas; os outros não podem ser lidos sem rodar de novo. */
const RETURNS_ROWS = /^\s*(select|with|pragma|values)\b|\breturning\b/i;

/**
 * O Drizzle prepara um comando novo a cada consulta e nunca o libera: na web ele fica no worker do
 * SQLite até a página fechar, e a memória cresce com o uso (RNF-04). Aqui o comando é preparado só
 * na hora de rodar, as linhas são lidas de uma vez, como o Drizzle já faz, e ele é liberado.
 */
export function releaseStatements<T extends Pick<SQLiteDatabase, 'prepareSync'>>(database: T): T {
  const execute = (source: string, run: (statement: SQLiteStatement) => Execution) => {
    const statement = database.prepareSync(source);
    try {
      const result = run(statement);
      const rows = RETURNS_ROWS.test(source) ? result.getAllSync() : [];
      return {
        changes: result.changes,
        lastInsertRowId: result.lastInsertRowId,
        getAllSync: () => rows,
        getFirstSync: () => rows[0] ?? null,
      };
    } finally {
      try {
        statement.finalizeSync();
      } catch {
        // Depois de um comando que falhou, liberar repete a falha dele: vale o erro original.
      }
    }
  };
  const prepareSync = (source: string) => ({
    executeSync: (params: Params) =>
      execute(source, (statement) => statement.executeSync<unknown>(params)),
    executeForRawResultSync: (params: Params) =>
      execute(source, (statement) => statement.executeForRawResultSync<object>(params)),
  });
  // O resto (ex.: execAsync) continua no banco original, que os métodos do Expo usam por dentro.
  return Object.create(database, { prepareSync: { value: prepareSync } }) as T;
}
