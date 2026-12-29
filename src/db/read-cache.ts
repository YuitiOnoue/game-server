/**
 * Na web, cada leitura faz de três a quatro idas e voltas ao worker do banco com a página parada.
 * Abrir a Partida online lê 30 vezes, quase sempre os mesmos dados, e em celular lento os toques
 * seguidos se acumulavam até a página parar de responder (RF-10.14). Aqui uma leitura repetida
 * devolve o resultado guardado, até a próxima gravação, e reaproveita a consulta já preparada.
 */

/** A parte da consulta do expo-sqlite que o Drizzle e este arquivo usam. */
type Statement = {
  executeForRawResultSync: (params: never) => { getAllSync: () => unknown[] };
  finalizeSync: () => void;
};
type Client<S extends Statement> = { prepareSync: (source: string) => S };

const MAX_STATEMENTS = 150;
const MAX_RESULTS = 150;

/**
 * Guarda as leituras feitas por `client`. Só vale com todas as gravações passando por ele: qualquer
 * comando que não seja SELECT, inclusive ROLLBACK, descarta os resultados. O Drizzle prepara e
 * executa cada comando em seguida, e monta objetos novos a cada leitura a partir das linhas.
 */
export function cacheReads<S extends Statement, C extends Client<S>>(client: C & Client<S>): C {
  const prepare = client.prepareSync.bind(client);
  const statements = new Map<string, S>();
  const results = new Map<string, unknown[]>();

  const cachedStatement = (source: string): S => {
    const statement = prepare(source);
    const execute = statement.executeForRawResultSync.bind(statement);
    statement.executeForRawResultSync = (params) => ({
      getAllSync: () => {
        const key = JSON.stringify([source, params]);
        let rows = results.get(key);
        if (!rows) {
          rows = execute(params).getAllSync();
          if (results.size >= MAX_RESULTS) results.clear();
          results.set(key, rows);
        }
        return rows;
      },
    });
    return statement;
  };

  client.prepareSync = (source) => {
    if (!/^\s*select\b/i.test(source)) {
      results.clear();
      return prepare(source);
    }
    const statement = statements.get(source) ?? cachedStatement(source);
    // Volta para o fim da fila: a que sai é a usada há mais tempo.
    statements.delete(source);
    statements.set(source, statement);
    if (statements.size > MAX_STATEMENTS) {
      const [oldest, unused] = statements.entries().next().value!;
      statements.delete(oldest);
      unused.finalizeSync();
    }
    return statement;
  };
  return client;
}
