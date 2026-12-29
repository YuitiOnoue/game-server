import { cacheReads } from '../read-cache';

/** Cliente falso: cada execução devolve uma linha com quantas vezes o banco foi lido. */
function fakeClient() {
  let reads = 0;
  const finalized: string[] = [];
  const prepareSync = jest.fn((source: string) => ({
    executeForRawResultSync: (_params: unknown[]) => ({ getAllSync: () => [[++reads]] }),
    finalizeSync: () => {
      finalized.push(source);
    },
  }));
  const client = cacheReads({ prepareSync });
  const read = (source: string, ...params: unknown[]) =>
    client.prepareSync(source).executeForRawResultSync(params).getAllSync();
  return { client, prepareSync, finalized, read, reads: () => reads };
}

describe('cacheReads (RF-10.14)', () => {
  it('lê o banco uma vez por consulta e parâmetros', () => {
    const { prepareSync, read, reads } = fakeClient();
    expect(read('select a where id = ?', 1)).toEqual([[1]]);
    expect(read('select a where id = ?', 1)).toEqual([[1]]);
    expect(read('select a where id = ?', 2)).toEqual([[2]]);
    expect(read('select b')).toEqual([[3]]);
    expect(reads()).toBe(3);
    expect(prepareSync).toHaveBeenCalledTimes(2);
  });

  it.each(['insert into a values (?)', 'update a set b = 1', 'delete from a', 'rollback'])(
    'lê de novo depois de "%s", sem preparar o SELECT outra vez',
    (write) => {
      const { client, prepareSync, read } = fakeClient();
      expect(read('select a')).toEqual([[1]]);
      client.prepareSync(write);
      expect(read('select a')).toEqual([[2]]);
      expect(prepareSync).toHaveBeenCalledTimes(2);
    },
  );

  it('não guarda uma leitura que falhou', () => {
    let fail = true;
    const client = cacheReads({
      prepareSync: (_source: string) => ({
        executeForRawResultSync: (_params: unknown[]) => ({
          getAllSync: () => {
            if (fail) throw new Error('Sync operation timeout');
            return [['ok']];
          },
        }),
        finalizeSync: () => {},
      }),
    });
    const read = () => client.prepareSync('select a').executeForRawResultSync([]).getAllSync();
    expect(read).toThrow('Sync operation timeout');
    fail = false;
    expect(read()).toEqual([['ok']]);
  });

  it('libera a consulta usada há mais tempo quando são muitas', () => {
    const { finalized, read } = fakeClient();
    for (let i = 0; i < 150; i++) read(`select ${i}`);
    read('select 0');
    expect(finalized).toEqual([]);
    read('select 150');
    expect(finalized).toEqual(['select 1']);
  });
});
