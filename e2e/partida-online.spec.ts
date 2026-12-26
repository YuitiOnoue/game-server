import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, ONLINE, createSession, openHome, openMenuTab, visibleText } from './helpers';
import { hold, swipe } from './swipe';

test.skip(({ browserName }) => browserName !== 'chromium', 'Mesmo navegador dos testes da sala.');

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
const game = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
const START = /^(Começar|Distribuir|Escrever palavras)/;

test('RF-14.16: a Partida online só começa com a sala aberta e um convidado conectado', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const verFuncao = async (device: Page) => {
    await hold(device);
    await device.mouse.up();
  };
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio', 'Duda']);

  // Sem sala, nenhum jogo começa: o botão leva a abrir a sala.
  await button(page, ONLINE).click();
  for (const name of [
    'Local secreto',
    'Impostor',
    'Quem sou eu?',
    'Stop',
    'Palavra proibida',
    'Funções secretas',
    'Adivinhe a frase',
    'Meu top 5',
  ]) {
    await game(page, name).click();
    await expect(game(page, name)).toBeChecked();
    await expect(button(page, 'Abrir sala online')).toBeVisible();
    await expect(button(page, START)).toHaveCount(0);
  }

  // Sala aberta, mas sem ninguém: ainda não começa.
  await game(page, 'Funções secretas').click();
  await button(page, 'Abrir sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
  await expect(visibleText(page, 'Espere alguém entrar.')).toBeVisible();
  await expect(button(page, 'Escolher o jogo')).toBeDisabled();
  await page.goBack();
  await expect(visibleText(page, /^Para começar, alguém precisa entrar na sala/)).toBeVisible();
  await expect(button(page, 'Ver sala online')).toBeVisible();
  await expect(button(page, START)).toHaveCount(0);
  await button(page, 'Ver sala online').click();

  const bia = await (await newContext({ baseURL })).newPage();
  await bia.goto(`/s/${code}`);
  await button(bia, 'Bia').click();
  // "Escolher o jogo" volta para esta mesma Partida online, com o jogo já escolhido.
  await button(page, 'Escolher o jogo').click();
  await expect(game(page, 'Funções secretas')).toBeChecked();
  await page.getByLabel('Função 1', { exact: true }).fill('Lobisomem');
  await page.getByRole('textbox', { name: 'Função dos demais jogadores' }).fill('Aldeão');
  await button(page, 'Distribuir').click();
  await verFuncao(bia);
  for (const name of ['Ana', 'Caio', 'Duda']) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await verFuncao(page);
    await swipe(page);
  }
  await button(page, 'Mostrar todas').click();
  await button(page, 'Mostrar').click();

  // Sem ninguém conectado, "Distribuir de novo" também não vira passa e repassa.
  await bia.context().close();
  await button(page, 'Distribuir de novo').click();
  await expect(button(page, 'Ver sala online')).toBeVisible();
  await expect(button(page, START)).toHaveCount(0);
});

test('RF-14.16: uma partida offline não segue pela Partida online', async ({
  page,
  newContext,
  baseURL,
}) => {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
  const bia = await (await newContext({ baseURL })).newPage();
  await bia.goto(`/s/${code}`);
  await button(bia, 'Bia').click();
  await expect(bia.getByText('Aguardando o anfitrião')).toBeVisible();
  // Vindo do menu, "Escolher o jogo" abre a Partida online, e a seta volta ao menu.
  await button(page, 'Escolher o jogo').click();
  await expect(page).toHaveURL(/partida-nova\?modo=online/);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, OFFLINE).click();
  await game(page, 'Quem sou eu?').click();
  await button(page, 'Começar Quem sou eu?').click();
  await expect(page).toHaveURL(/quem-sou-eu/);
  await page.goBack();

  await button(page, ONLINE).click();
  await game(page, 'Quem sou eu?').click();
  await expect(
    visibleText(page, /^Quem sou eu\? está em andamento na Partida offline\./),
  ).toBeVisible();
  // Os outros jogos continuam livres para a sala.
  await game(page, 'Impostor').click();
  await expect(button(page, 'Começar Impostor')).toBeVisible();
});
