import { sessions } from '../schema';
import { createTestDatabase } from '../testing/test-database';
import {
  errorDetail,
  keepOriginalTransactionError,
  type TransactionError,
} from '../transaction-error';

/** Imita o Drizzle no expo-sqlite: BEGIN, a função, COMMIT ou ROLLBACK (RF-15.14). */
function fakeDatabase(rollbackFails: boolean) {
  return {
    transaction<T>(fn: (tx: string) => T): T {
      try {
        return fn('tx');
      } catch (error) {
        if (rollbackFails) {
          throw new Error("Failed to run the query 'rollback'", {
            cause: new Error('Sync operation timeout'),
          });
        }
        throw error;
      }
    },
  };
}

describe('keepOriginalTransactionError (RF-15.14)', () => {
  it('lança o erro original quando o ROLLBACK também falha', () => {
    const db = keepOriginalTransactionError(fakeDatabase(true));
    const original = new Error("Failed to run the query 'insert'", {
      cause: new Error('Sync operation timeout'),
    });

    let thrown: unknown;
    try {
      db.transaction(() => {
        throw original;
      });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBe(original);
    expect(((thrown as TransactionError).rollbackError as Error).message).toBe(
      "Failed to run the query 'rollback'",
    );
  });

  it('mantém o resultado e os erros de uma transação comum', () => {
    const db = keepOriginalTransactionError(fakeDatabase(false));
    expect(db.transaction((tx) => `${tx} ok`)).toBe('tx ok');
    expect(() =>
      db.transaction(() => {
        throw new Error('nome repetido');
      }),
    ).toThrow('nome repetido');
  });

  it('continua desfazendo a transação no banco de verdade', () => {
    const db = keepOriginalTransactionError(createTestDatabase());
    expect(() =>
      db.transaction((tx) => {
        tx.insert(sessions).values({ name: 'Desfeita', lastOpenedAt: new Date() }).run();
        throw new Error('falhou no meio');
      }),
    ).toThrow('falhou no meio');
    expect(db.select().from(sessions).all()).toHaveLength(0);
  });
});

describe('errorDetail', () => {
  it('mostra a causa mais funda, sem o SQL', () => {
    const error = new Error("Failed to run the query 'insert into sessions ...'", {
      cause: new Error('Sync operation timeout'),
    });
    expect(errorDetail(error)).toBe('Sync operation timeout');
    expect(errorDetail('texto')).toBe('texto');
  });
});
