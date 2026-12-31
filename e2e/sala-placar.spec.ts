import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import {
  OFFLINE,
  createSession,
  openAppList,
  openHome,
  openMenuTab,
  openRules,
  visibleText,
} from './helpers';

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
  await openRules(page);
  await page.getByRole('checkbox', { name: 'Usar timer por turno' }).click();
  await button(page, 'Começar partida').click();

  await expect(guest.getByText('Vez de Ana', { exact: true })).toBeVisible();
  await expect(guest.getByText('Você é o próximo', { exact: true })).toBeVisible();
  await expect(guest.getByLabel('Pontos de Bia (você): 0', { exact: true })).toBeVisible();
  await expect(guest.getByLabel('Tempo restante: 1:00')).toBeVisible();
  await expect(button(guest, 'Começar')).toHaveCount(0);
  await button(page, 'Começar').click();
  await expect(guest.getByLabel(/^Tempo restante: 0:/)).toBeVisible();
  await button(page, 'Pausar').click();
  await page.getByLabel('Dar 1 ponto a Ana').click();
  await expect(guest.getByLabel('Pontos de Ana: 1', { exact: true })).toBeVisible();

  await button(page, 'Passar a vez').click();
  await expect(guest.getByText('Sua vez, Bia!', { exact: true })).toBeVisible();
  // A vez é um painel na cor da Bia, e o placar tem o peão de cada um, como no host (RF-05.14).
  await expect(guest.getByText('Sua vez, Bia!', { exact: true }).locator('..')).toHaveCSS(
    'background-color',
    'rgb(194, 65, 12)',
  );
  await expect(guest.getByLabel('Pontos de Ana: 1').getByTestId('player-pawn')).toHaveCSS(
    'background-color',
    'rgb(29, 78, 216)',
  );
  await expect(guest.getByText('Próximo: Ana', { exact: true })).toBeVisible();
  await guest.reload();
  await expect(guest.getByText('Sua vez, Bia!', { exact: true })).toBeVisible();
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
  await expect(back.getByText('Sua vez, Bia!', { exact: true })).toBeVisible();
  await expect(visibleText(page, 'Passe o celular para')).toHaveCount(0);

  // RF-14.14: com o host no menu, a espera diz que a partida continua.
  await page.goBack();
  await expect(
    back.getByText('Tem uma partida em andamento. Ela volta quando o host abrir.'),
  ).toBeVisible();
  await button(page, 'Continuar partida').click();
  await expect(back.getByText('Sua vez, Bia!', { exact: true })).toBeVisible();

  await button(page, 'Encerrar partida').click();
  await button(page, 'Encerrar').click();
  await expect(back.getByText('O host vai começar o próximo jogo.')).toBeVisible();
});

test('na vez por time, avisa o time inteiro e não mostra o próximo com a ordem oculta (RF-14.14)', async ({
  page,
  newContext,
  baseURL,
}) => {
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana', 'Bia', 'Caio', 'Davi']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/);
  await expect(code).toBeVisible();

  const guest = await (await newContext({ baseURL })).newPage();
  await guest.goto(`/s/${await code.textContent()}`);
  await button(guest, 'Bia').click();
  await expect(guest.getByText('Aguardando o host')).toBeVisible();

  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, OFFLINE).click();
  await openRules(page);
  await page.getByRole('radio', { name: 'Time', exact: true }).click();
  await button(page, 'Sortear times').click();
  await button(page, 'Sortear').click();
  await button(page, 'Voltar para Partida offline').click();
  await button(page, 'Começar partida').click();

  // O sorteio decide o time da Bia: a vez passa pelos dois, e um deles é o dela.
  const own = guest.getByText('Vez do seu time!', { exact: true });
  const other = guest.getByText(/^Vez de Time [12]$/);
  await expect(own.or(other)).toBeVisible();
  const startsWithOwn = await own.isVisible();
  await expect(
    guest.getByText(startsWithOwn ? /^Próximo: Time 2$/ : 'Seu time é o próximo'),
  ).toBeVisible();
  await button(page, 'Passar a vez').click();
  await expect(startsWithOwn ? other : own).toBeVisible();

  // Caio e Davi não têm aparelho: a troca de vez ainda passa o celular (RF-14.5).
  await button(page, 'Pronto').click();
  await button(page, 'Ajustes').click();
  await page.getByRole('radio', { name: 'Ocultar', exact: true }).click();
  await button(page, 'Salvar').click();
  await expect(own.or(other)).toBeVisible();
  await expect(guest.getByText(/próximo/i)).toHaveCount(0);
});

test('RF-14.14: reconhece quem participa de uma mesa sem placar na espera', async ({
  page,
  newContext,
  baseURL,
}) => {
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana', 'Bia']);
  await openAppList(page, 'Presets');
  const example = page.getByRole('checkbox', { name: 'Fodinha 2', exact: true });
  await expect(example).not.toBeChecked();
  await example.click();
  await page.goBack();
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent();
  const guest = await (await newContext({ baseURL })).newPage();
  await guest.goto(`/s/${code}`);
  await button(guest, 'Bia').click();
  await expect(guest.getByText('Aguardando o host')).toBeVisible();

  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Fodinha 2', exact: true }).click();
  await button(page, 'Começar partida').click();

  await expect(
    guest.getByText('Tem uma partida em andamento. Ela volta quando o host abrir.'),
  ).toBeVisible();
});
