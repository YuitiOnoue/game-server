import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';

/**
 * RF-14.9: depois de um tempo em segundo plano, a conexão com a sala pode parecer aberta sem
 * funcionar. O navegador de teste não congela a página, então a rota segura as mensagens.
 */

/** `morrer()` corta as conexões abertas até ali sem fechá-las; as próximas funcionam. */
async function conexoesDaSala(page: Page) {
  let total = 0;
  let mortas = 0;
  await page.routeWebSocket(/\/api\/sala\//, (ws) => {
    const numero = ++total;
    const sala = ws.connectToServer();
    ws.onMessage((m) => {
      if (numero > mortas) sala.send(m);
    });
    sala.onMessage((m) => {
      if (numero > mortas) ws.send(m);
    });
  });
  return {
    total: () => total,
    morrer: () => {
      mortas = total;
    },
  };
}

const voltarParaPagina = (page: Page) =>
  page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

test('host e convidado trocam a conexão morta ao voltar para a página (RF-14.9)', async ({
  page,
  newContext,
  baseURL,
}) => {
  const doHost = await conexoesDaSala(page);
  await openHome(page);
  await createSession(page, 'Volta', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await page.getByRole('button', { name: 'Sala online', exact: true }).click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await page.getByRole('button', { name: 'Abrir sala' }).click();
  const codigo = visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/);
  await expect(codigo).toBeVisible();

  const outro = await newContext({ baseURL });
  const convidado = await outro.newPage();
  const doConvidado = await conexoesDaSala(convidado);
  await convidado.goto(`/s/${await codigo.textContent()}`);
  const bia = convidado.getByRole('button', { name: 'Bia', exact: true });
  await expect(bia).toBeVisible();

  // Host com a conexão morta: a escolha do convidado só chega depois da troca.
  doHost.morrer();
  await voltarParaPagina(page);
  await expect.poll(doHost.total).toBe(2);
  await bia.click();
  await expect(page.getByLabel('Bia: Conectado')).toBeVisible();
  await expect(convidado.getByRole('heading', { name: 'Bia' })).toBeVisible();

  doConvidado.morrer();
  await voltarParaPagina(convidado);
  await expect.poll(doConvidado.total).toBe(2);
  await expect(convidado.getByRole('heading', { name: 'Bia' })).toBeVisible();
  await expect(page.getByLabel('Bia: Conectado')).toBeVisible();

  // Conexão boa continua a mesma.
  await voltarParaPagina(convidado);
  await convidado.waitForTimeout(3500);
  expect(doConvidado.total()).toBe(2);
});
