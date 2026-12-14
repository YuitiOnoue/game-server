/**
 * Quando uma transação falha e o ROLLBACK também falha, o Drizzle joga só o erro do
 * ROLLBACK ("Failed to run the query 'rollback'") e o erro que causou a falha some.
 * Aqui o erro original volta a ser o lançado, com o do ROLLBACK guardado junto
 * (RF-15.14).
 */

type Transactional = {
  transaction: (...args: never[]) => unknown;
};

/** Erro da transação com a falha do ROLLBACK que veio depois dele. */
export type TransactionError = Error & { rollbackError?: unknown };

/** Faz `db.transaction` lançar o erro original quando o ROLLBACK também falha. */
export function keepOriginalTransactionError<T extends Transactional>(db: T): T {
  const original = db.transaction.bind(db) as (
    fn: (tx: unknown) => unknown,
    ...rest: unknown[]
  ) => unknown;
  const transaction = (fn: (tx: unknown) => unknown, ...rest: unknown[]) => {
    let failure = null as { error: unknown } | null;
    try {
      return original(
        (tx) => {
          try {
            return fn(tx);
          } catch (error) {
            failure = { error };
            throw error;
          }
        },
        ...rest,
      );
    } catch (error) {
      if (failure && failure.error !== error) {
        const cause = failure.error;
        if (cause instanceof Error) {
          (cause as TransactionError).rollbackError = error;
          throw cause;
        }
      }
      throw error;
    }
  };
  db.transaction = transaction as unknown as T['transaction'];
  return db;
}

/** Mensagem da causa mais funda de um erro, sem o SQL que o Drizzle põe na mensagem. */
export function errorDetail(error: unknown): string {
  let current = error;
  while (current instanceof Error && current.cause instanceof Error) current = current.cause;
  return current instanceof Error ? current.message : String(current);
}
