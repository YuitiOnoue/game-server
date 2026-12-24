import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { openHome, visibleText } from './helpers';

/**
 * RF-15.14: no Safari, uma gravação que precisa de mais espaço só anda com a página livre, mas a
 * página fica ocupada esperando a gravação. Aqui o Chromium faz o mesmo quando `travar` é chamado:
 * a próxima gravação no arquivo só termina depois que a página voltar a rodar os seus timers.
 */
async function simulateBlockedWrites(page: Page) {
  await page.addInitScript(() => {
    const view = new Int32Array(new SharedArrayBuffer(8));
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.postMessage({ trava: view });
      }
    };
    setInterval(() => {
      Atomics.store(view, 0, 1);
      Atomics.notify(view, 0);
    }, 20);
    Object.assign(window, { travar: () => Atomics.store(view, 1, 1) });
  });
  await page.route(/worker/, async (route) => {
    const response = await route.fetch();
    const block = `(() => {
      let view;
      self.addEventListener('message', (event) => {
        if (!event.data?.trava) return;
        view = event.data.trava;
        event.stopImmediatePropagation();
      });
      const write = FileSystemSyncAccessHandle.prototype.write;
      FileSystemSyncAccessHandle.prototype.write = function (...args) {
        if (view && Atomics.compareExchange(view, 1, 1, 0) === 1) {
          Atomics.store(view, 0, 0);
          Atomics.wait(view, 0, 0);
        }
        return write.apply(this, args);
      };
    })();\n`;
    await route.fulfill({ response, body: block + (await response.text()) });
  });
}

async function fillSession(page: Page) {
  await page.getByText('Nova sessão').click();
  await page.getByLabel('Nome da sessão').fill('Mesa da sala');
  const input = page.getByLabel('Nome do novo jogador');
  await input.fill('Ana');
  await input.press('Enter');
  await expect(input).toHaveValue('');
}

/** Toca em "Começar sessão" e mede quanto tempo a página fica presa: é o que esquenta o celular. */
async function startMeasuring(page: Page, block = false) {
  const start = page.getByRole('button', { name: 'Começar sessão' });
  const blockedMs = await start.evaluate(async (button: HTMLElement, travar) => {
    if (travar) (window as unknown as { travar: () => void }).travar();
    const before = performance.now();
    button.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
    return performance.now() - before;
  }, block);
  return { start, blockedMs };
}

async function expectSavedAfterReload(page: Page) {
  await expect(page.getByRole('tab', { name: 'Jogar' }).filter({ visible: true })).toBeVisible();
  await page.reload();
  await expect(visibleText(page, 'Mesa da sala')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Retomar sessão' })).toBeVisible();
}

test('gravação travada para no limite, sem repetir a espera, e o app volta a salvar (RF-15.14)', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'No WebKit, interceptar o worker falha ao carregar.');
  await simulateBlockedWrites(page);
  await openHome(page);
  await fillSession(page);

  const { start, blockedMs } = await startMeasuring(page, true);
  await expect(page.getByText(/Não foi possível salvar a sessão/)).toBeVisible();
  expect(blockedMs).toBeLessThan(8000);

  // A transação que falhou não fica aberta: a próxima gravação vale e continua lá ao recarregar.
  await start.click();
  await expectSavedAfterReload(page);
});

/**
 * O mesmo no Safari, sem simular nada: um gatilho no banco faz a criação da sessão gravar bem mais
 * que os 4 MB reservados na abertura, e o WebKit só concede esse espaço com a página livre.
 */
test('gravação maior que a reserva volta a salvar no Safari (RF-15.14)', async ({
  page,
  browserName,
}) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    window.Worker = class extends NativeWorker {
      postMessage(message: unknown, transfer?: unknown) {
        const { type, data } = message as { type?: string; data?: { nativeDatabaseId?: number } };
        if (type === 'open') {
          const encher = () =>
            new Promise<void>((resolve, reject) => {
              const id = -1;
              const done = (event: MessageEvent) => {
                if (event.data?.id !== id) return;
                this.removeEventListener('message', done);
                if (event.data.error) reject(new Error(event.data.error));
                else resolve();
              };
              this.addEventListener('message', done);
              super.postMessage({
                type: 'exec',
                id,
                isSync: false,
                data: {
                  nativeDatabaseId: data?.nativeDatabaseId,
                  source: `CREATE TABLE lastro (dados BLOB);
                    CREATE TRIGGER encher AFTER INSERT ON sessions BEGIN
                      INSERT INTO lastro VALUES (zeroblob(${12 * 1024 * 1024}));
                    END;`,
                },
              });
            });
          Object.assign(window, { encher });
        }
        super.postMessage(message, transfer as StructuredSerializeOptions);
      }
    };
  });
  await openHome(page);
  await page.evaluate(() => (window as unknown as { encher: () => Promise<void> }).encher());
  await fillSession(page);

  const { start, blockedMs } = await startMeasuring(page);
  const saveError = page.getByText(/Não foi possível salvar a sessão/);
  const menu = page.getByRole('tab', { name: 'Jogar' }).filter({ visible: true });
  await expect(saveError.or(menu)).toBeVisible();
  const stalled = await saveError.isVisible();
  test.info().annotations.push({ type: 'página presa', description: `${blockedMs} ms` });
  console.log(`${browserName}: página presa por ${Math.round(blockedMs)} ms, travou: ${stalled}`);
  expect(blockedMs).toBeLessThan(8000);
  if (browserName === 'webkit') expect(stalled).toBe(true);
  if (stalled) await start.click();
  await expectSavedAfterReload(page);
});
