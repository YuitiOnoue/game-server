import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

async function openRoom(page: Page, host: string) {
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: host, exact: true }).click();
  await button(page, 'Abrir sala').click();
}

for (const result of ['sucesso', 'erro'] as const) {
  test(`abertura atrasada com ${result} preserva a próxima sala (RF-14.6, RF-14.10)`, async ({
    page,
  }) => {
    let release = () => {};
    const delay = new Promise<void>((resolve) => {
      release = resolve;
    });
    let requests = 0;
    let lateRoomClosed = false;
    await page.route('**/api/sala', async (route) => {
      const first = ++requests === 1;
      if (first) await delay;
      await route.fulfill({
        status: first && result === 'erro' ? 200 : 201,
        json: { codigo: first ? 'ABCDE' : 'FGHJK', chaveHost: 'a'.repeat(32) },
        headers: { 'Access-Control-Allow-Origin': '*' },
      });
    });
    await page.routeWebSocket(/\/api\/sala\/(ABCDE|FGHJK)$/, (socket) => {
      socket.onMessage((raw) => {
        const { t } = JSON.parse(String(raw)) as { t: string };
        if (t === 'ola-host') socket.send(JSON.stringify({ t: 'pronto-host', aparelhos: [] }));
        if (t === 'fechar' && socket.url().endsWith('/ABCDE')) {
          lateRoomClosed = true;
          socket.close();
        }
      });
    });

    await openHome(page);
    await createSession(page, 'Primeira', ['Ana', 'Bia']);
    await openRoom(page, 'Ana');
    await expect(visibleText(page, 'Abrindo a sala…')).toBeVisible();
    await expect.poll(() => requests).toBe(1);

    try {
      await page.goBack();
      await openMenuTab(page, 'Sessão');
      await button(page, 'Encerrar sessão').click();
      await button(page, 'Encerrar').click();
      await expect(visibleText(page, 'Resumo da sessão')).toBeVisible();

      await page.goBack();
      await expect(visibleText(page, 'Nova sessão')).toBeVisible();
      await createSession(page, 'Segunda', ['Caio', 'Duda']);
      await openRoom(page, 'Caio');
      await expect(visibleText(page, /^FGHJK$/)).toBeVisible();
      const response = page.waitForResponse((r) => r.url().endsWith('/api/sala'));
      release();
      await (await response).finished();
      if (result === 'sucesso') {
        await expect.poll(() => lateRoomClosed).toBe(true);
      }
      await expect(visibleText(page, /^FGHJK$/)).toBeVisible();
      const record = await page.evaluate(() => sessionStorage.getItem('sala-host-v1'));
      expect(JSON.parse(record ?? 'null')).toMatchObject({ codigo: 'FGHJK' });
    } finally {
      release();
    }
  });
}

test('voltar ao menu não cancela uma abertura na sessão atual (RF-14.6)', async ({ page }) => {
  let release = () => {};
  const delay = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/sala', async (route) => {
    await delay;
    await route.fulfill({
      status: 201,
      json: { codigo: 'ABCDE', chaveHost: 'a'.repeat(32) },
      headers: { 'Access-Control-Allow-Origin': '*' },
    });
  });
  await page.routeWebSocket('**/api/sala/ABCDE', (socket) => {
    socket.onMessage(() => socket.send(JSON.stringify({ t: 'pronto-host', aparelhos: [] })));
  });
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana', 'Bia']);
  await openRoom(page, 'Ana');
  await expect(visibleText(page, 'Abrindo a sala…')).toBeVisible();
  try {
    await page.goBack();
    await openMenuTab(page, 'Sessão');
    release();
    await expect(button(page, 'Sala online (ABCDE)')).toBeVisible();
  } finally {
    release();
  }
});
