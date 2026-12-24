// Por `requireActual` para o typecheck do app não conferir também o código do expo-sqlite.
const { invokeWorkerSync, markSQLiteWebWorkerReady, runWhenNotStalled, workerMessageHandler } =
  jest.requireActual<{
    invokeWorkerSync: (worker: unknown, type: string, data: object) => unknown;
    markSQLiteWebWorkerReady: (state: 'ready') => void;
    runWhenNotStalled: (callback: () => void) => void;
    workerMessageHandler: (event: { data: object }) => void;
  }>('../../../node_modules/expo-sqlite/web/WorkerChannel');

/** RF-15.14: o ajuste em `patches/` limita a espera por um banco que não responde na web. */
describe('banco da web que não responde (RF-15.14)', () => {
  const data = { nativeDatabaseId: 1, nativeStatementId: 2 };

  it('espera o limite uma vez e depois só um instante por chamada', () => {
    jest.useFakeTimers();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    let now = 0;
    jest.spyOn(performance, 'now').mockImplementation(() => (now += 10));
    const posted: { type: string; id: number; data: object; isSync: boolean }[] = [];
    const worker = { postMessage: (message: (typeof posted)[number]) => posted.push(message) };
    const waited = () => {
      const start = now;
      expect(() => invokeWorkerSync(worker, 'reset', data)).toThrow('Sync operation timeout');
      return now - start;
    };
    markSQLiteWebWorkerReady('ready');

    expect(waited()).toBeGreaterThanOrEqual(5000);
    // Depois do comando parado, a limpeza: sem ela, a transação ficaria aberta.
    expect(posted.slice(1).map(({ type, isSync }) => [type, isSync])).toEqual([
      ['reset', false],
      ['exec', false],
    ]);
    expect(posted[2].data).toEqual({ nativeDatabaseId: 1, source: 'ROLLBACK' });

    // Na mesma vez (ex.: o ROLLBACK do Drizzle), falha na hora e não manda mais nada.
    expect(waited()).toBeLessThan(100);
    for (let turn = 0; turn < 20; turn++) {
      jest.runAllTimers();
      expect(waited()).toBeLessThan(700);
      expect(waited()).toBeLessThan(100);
    }
    expect(posted).toHaveLength(3);

    // Os avisos de dados alterados esperam a limpeza: as telas consultam o banco ao recebê-los.
    const changed = jest.fn();
    runWhenNotStalled(changed);
    expect(changed).not.toHaveBeenCalled();
    workerMessageHandler({ data: { id: posted[2].id, isSync: false } });
    expect(changed).toHaveBeenCalledTimes(1);
    runWhenNotStalled(changed);
    expect(changed).toHaveBeenCalledTimes(2);
  });
});
