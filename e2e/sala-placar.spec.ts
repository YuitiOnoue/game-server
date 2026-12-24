import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, createSession, openHome, openMenuTab, visibleText } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

test('acompanha vez, pontos e cronômetro da partida do host ao recarregar (RF-14.14)', async ({
  page,
  newContext,
  baseURL,
}) => {
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana', 'Bia']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/);
  await expect(code).toBeVisible();

  const context = await newContext({ baseURL });
  const guest = await context.newPage();
  const link = `/s/${await code.textContent()}`;
  await guest.goto(link);
  await button(guest, 'Bia').click();
  await expect(guest.getByText('Aguardando o host')).toBeVisible();

  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, OFFLINE).click();
  await page.getByRole('checkbox', { name: 'Usar timer por turno' }).click();
  await button(page, 'Começar partida').click();

  await expect(guest.getByText('Vez de Ana', { exact: true })).toBeVisible();
  await expect(guest.getByLabel('Tempo restante: 1:00')).toBeVisible();
  await expect(button(guest, 'Começar')).toHaveCount(0);
  await button(page, 'Começar').click();
  await expect(guest.getByLabel(/^Tempo restante: 0:/)).toBeVisible();
  await button(page, 'Pausar').click();
  await page.getByLabel('Dar 1 ponto a Ana').click();
  await expect(guest.getByLabel('Pontos de Ana: 1', { exact: true })).toBeVisible();

  await button(page, 'Passar a vez').click();
  await expect(guest.getByText('Vez de Bia', { exact: true })).toBeVisible();
  await guest.reload();
  await expect(guest.getByText('Vez de Bia', { exact: true })).toBeVisible();
  await expect(guest.getByLabel('Pontos de Ana: 1', { exact: true })).toBeVisible();
  await expect(button(guest, 'Passar a vez')).toHaveCount(0);
  // RF-14.5: com todos conectados, o host não passa o celular.
  await expect(visibleText(page, 'Passe o celular para')).toHaveCount(0);
  await expect(guest.getByLabel('Tempo restante: 1:00')).toBeVisible();

  // A Bia caiu: a próxima vez volta a pedir para passar o celular.
  await guest.close();
  await button(page, 'Passar a vez').click();
  await expect(visibleText(page, 'Passe o celular para')).toBeVisible();
  await button(page, 'Pronto').click();
  const back = await context.newPage();
  await back.goto(link);
  await expect(back.getByText('Vez de Ana', { exact: true })).toBeVisible();
  await button(page, 'Passar a vez').click();
  await expect(back.getByText('Vez de Bia', { exact: true })).toBeVisible();
  await expect(visibleText(page, 'Passe o celular para')).toHaveCount(0);

  // RF-14.14: com o host no menu, a espera diz que a partida continua.
  await page.goBack();
  await expect(
    back.getByText('Tem uma partida em andamento. Ela volta quando o host abrir.'),
  ).toBeVisible();
  await button(page, 'Continuar partida').click();
  await expect(back.getByText('Vez de Bia', { exact: true })).toBeVisible();

  await button(page, 'Encerrar partida').click();
  await button(page, 'Encerrar').click();
  await expect(back.getByText('O host vai começar o próximo jogo.')).toBeVisible();
});
