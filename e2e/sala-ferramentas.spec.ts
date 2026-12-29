import type { Page } from '@playwright/test';

import { expect, test, type NewContext } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';

test.skip(({ browserName }) => browserName !== 'chromium', 'Mesmo navegador dos testes da sala.');

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

/** Ana abre a sala; Bia e Caio entram. Duda fica sem aparelho. */
async function openRoom(page: Page, newContext: NewContext, baseURL: string | undefined) {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio', 'Duda']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
  const [bia, caio] = await Promise.all(
    ['Bia', 'Caio'].map(async (name) => {
      const guest = await (await newContext({ baseURL })).newPage();
      await guest.goto(`/s/${code}`);
      await button(guest, name).click();
      await expect(guest.getByText('Aguardando o anfitrião')).toBeVisible();
      return guest;
    }),
  );
  await page.goBack();
  return { bia, caio };
}

/** Texto da soma em destaque. */
const total = (page: Page) =>
  page
    .getByLabel(/^Soma: /)
    .filter({ visible: true })
    .getAttribute('aria-label');

test('RF-06.15: cada um rola os mesmos dados no próprio celular', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { bia, caio } = await openRoom(page, newContext, baseURL);
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Dados e moeda').click();
  await expect(visibleText(page, /^Os convidados da sala online acompanham/)).toBeVisible();
  await expect(bia.getByText('O host está escolhendo os dados.')).toBeVisible();
  await page.getByLabel('Aumentar quantidade de d20').click();
  await page.getByLabel('Aumentar quantidade de d100').click();
  await expect(bia.getByText('1×d20 + 1×d100')).toBeVisible();

  // Ninguém rolou: a primeira jogada é da Bia, e todos veem o mesmo resultado.
  await button(page, 'Cada um rola').click();
  await expect(caio.getByText('Ninguém rolou ainda')).toBeVisible();
  await button(bia, 'Rolar. 1×d20 + 1×d100').click();
  await expect(bia.getByText('Você rolou')).toBeVisible();
  await expect(visibleText(page, 'Bia rolou')).toBeVisible();
  await expect(caio.getByText('Bia rolou')).toBeVisible();
  const daBia = await total(bia);
  expect(await total(page)).toBe(daBia);
  expect(await total(caio)).toBe(daBia);

  // A jogada da Bia continua embaixo, para comparar.
  await button(caio, 'Rolar. 1×d20 + 1×d100').click();
  await expect(caio.getByText('Você rolou')).toBeVisible();
  for (const tela of [page, bia, caio]) {
    await expect(visibleText(tela, 'Jogadas anteriores')).toBeVisible();
    await expect(
      visibleText(tela, new RegExp(`^Bia: d20: .*\\(soma ${/\d+/.exec(daBia!)![0]}\\)$`)),
    ).toBeVisible();
  }

  // RF-14.5: Duda está sem aparelho e rola no celular do host.
  await page.getByRole('radio', { name: 'Duda', exact: true }).click();
  await button(page, 'Rolar de novo').click();
  await expect(bia.getByText('Duda rolou')).toBeVisible();
  const daDuda = await total(page);
  await page.reload();
  await expect(visibleText(page, 'Duda rolou')).toBeVisible();
  await expect(bia.getByText('Duda rolou')).toBeVisible();
  expect(await total(bia)).toBe(daDuda);

  // Ao sair da ferramenta, os convidados voltam para a espera.
  await openHome(page);
  await expect(bia.getByText('Aguardando o anfitrião')).toBeVisible();
});

test('RF-06.16: a roleta gira e para igual em todos', async ({ page, newContext, baseURL }) => {
  test.setTimeout(120_000);
  const { bia, caio } = await openRoom(page, newContext, baseURL);
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Roleta').click();
  await expect(bia.getByLabel('Roleta com 4 opções')).toBeVisible();
  await expect(bia.getByText('O host vai girar a roleta.')).toBeVisible();
  await page.getByRole('checkbox', { name: /^Retirar da roleta a opção sorteada/ }).click();
  await button(page, 'Girar').click();
  await expect(bia.getByText('Girando…')).toBeVisible();
  const resultado = (tela: Page) =>
    tela.getByLabel(/^Resultado da roleta: /).filter({ visible: true });
  await expect(resultado(page)).toBeVisible();
  const saiu = (await resultado(page).getAttribute('aria-label'))!;
  for (const guest of [bia, caio])
    await expect(resultado(guest)).toHaveAttribute('aria-label', saiu);
  await expect(bia.getByText('Restam 3 de 4 opções.')).toBeVisible();
  // Quem recarrega vê o resultado, sem girar de novo.
  await bia.reload();
  await expect(resultado(bia)).toHaveAttribute('aria-label', saiu);
});

/** O host escolhe a Bia no diálogo do pedido. */
async function askBia(page: Page, question: string) {
  await button(page, 'Pedir a um jogador').click();
  await expect(visibleText(page, question)).toBeVisible();
  await expect(visibleText(page, /^Quem está sem aparelho joga/)).toBeVisible();
  await button(page, 'Bia').click();
}

test('RF-06.17: o host pede a uma jogadora que role os dados', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { bia, caio } = await openRoom(page, newContext, baseURL);
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Dados e moeda').click();
  await page.getByLabel('Aumentar quantidade de d20').click();
  await askBia(page, 'Quem vai rolar?');
  await expect(bia.getByRole('heading', { name: 'Sua vez, Bia!' })).toBeVisible();
  await expect(bia.getByText('Ana pediu para você rolar.')).toBeVisible();
  for (const tela of [page, caio]) {
    await expect(visibleText(tela, 'Aguardando Bia rolar')).toBeVisible();
  }
  // Só a Bia rola, e o pedido continua valendo se o host recarrega.
  await expect(button(caio, 'Rolar. 1×d20')).toHaveCount(0);
  await page.reload();
  await expect(visibleText(page, 'Aguardando Bia rolar')).toBeVisible();
  await button(bia, 'Rolar. 1×d20').click();
  await expect(bia.getByText('Você rolou')).toBeVisible();
  await expect(visibleText(page, 'Bia rolou')).toBeVisible();
  await expect(caio.getByText('Bia rolou')).toBeVisible();
  // Atendido o pedido, todos podem rolar de novo.
  await expect(button(caio, 'Rolar. 1×d20')).toBeVisible();

  // Com o pedido aberto, a jogada da Bia desce para as anteriores. Cancelar a traz de volta.
  await askBia(page, 'Quem vai rolar?');
  await expect(visibleText(caio, /^Bia: d20: /)).toBeVisible();
  await button(page, 'Cancelar pedido').click();
  await expect(caio.getByText('Bia rolou')).toBeVisible();

  // Com a Bia fora da sala, o host rola no lugar dela.
  await askBia(page, 'Quem vai rolar?');
  await bia.close();
  await expect(visibleText(page, 'Bia está sem conexão com a sala.')).toBeVisible();
  await button(page, 'Rolar por Bia').click();
  await expect(visibleText(page, 'Bia rolou')).toBeVisible();
  await expect(visibleText(caio, 'Jogadas anteriores')).toBeVisible();
});

test('RF-06.17: o host pede a uma jogadora que gire a roleta', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { bia, caio } = await openRoom(page, newContext, baseURL);
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Roleta').click();
  await askBia(page, 'Quem vai girar?');
  await expect(bia.getByRole('heading', { name: 'Sua vez, Bia!' })).toBeVisible();
  for (const tela of [page, caio]) {
    await expect(visibleText(tela, 'Aguardando Bia girar')).toBeVisible();
  }
  await expect(button(caio, 'Girar')).toHaveCount(0);
  await expect(button(page, 'Nova lista')).toHaveCount(0);

  await button(page, 'Cancelar pedido').click();
  await expect(button(bia, 'Girar')).toHaveCount(0);
  await askBia(page, 'Quem vai girar?');
  await button(bia, 'Girar').click();
  await expect(bia.getByRole('heading', { name: 'Você girou' })).toBeVisible();
  const resultado = (tela: Page) =>
    tela.getByLabel(/^Resultado da roleta: /).filter({ visible: true });
  await expect(resultado(page)).toBeVisible();
  const saiu = (await resultado(page).getAttribute('aria-label'))!;
  for (const guest of [bia, caio])
    await expect(resultado(guest)).toHaveAttribute('aria-label', saiu);
  await expect(visibleText(page, 'Bia girou')).toBeVisible();
  await expect(caio.getByRole('heading', { name: 'Bia girou' })).toBeVisible();

  await askBia(page, 'Quem vai girar?');
  await button(page, 'Girar por Bia').click();
  await expect(caio.getByRole('heading', { name: 'Bia girou' })).toBeVisible();
  await expect(resultado(caio)).toBeVisible();
});

test('RF-02.11, RF-16.8: cada um vê o próprio time e o próprio personagem', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { bia, caio } = await openRoom(page, newContext, baseURL);
  await openMenuTab(page, 'Jogar');
  await button(page, 'Sortear times').click();
  await button(page, 'Sortear').click();
  for (const [guest, name] of [
    [bia, 'Bia'],
    [caio, 'Caio'],
  ] as const) {
    const titulo = guest.getByRole('heading', { name: /^Você está no Time [12]$/ });
    await expect(titulo).toBeVisible();
    const time = /Time \d/.exec((await titulo.textContent())!)![0];
    await expect(guest.getByLabel(new RegExp(`^${time}: .*${name}`))).toBeVisible();
    await expect(
      page.getByLabel(new RegExp(`^${time}: .*${name}`)).filter({ visible: true }),
    ).toBeVisible();
  }
  // Fora da tela do sorteio, os times continuam na espera, também para quem recarrega.
  const time = await bia.getByRole('heading', { name: /^Você está no Time/ }).textContent();
  await button(page, 'Voltar ao menu').click();
  await expect(bia.getByText('Aguardando o anfitrião')).toBeVisible();
  await expect(bia.getByText('Último sorteio')).toBeVisible();
  await bia.reload();
  await expect(bia.getByRole('heading', { name: time!, exact: true })).toBeVisible();
  await expect(bia.getByText('Último sorteio')).toBeVisible();

  await button(page, 'Sortear personagens').click();
  await button(page, 'Nova lista').click();
  await page.getByLabel('Nome da lista').filter({ visible: true }).fill('Valorant');
  await page
    .getByLabel('Personagens de cada jogador')
    .filter({ visible: true })
    .fill('Ana; sage\nBia; jett\nCaio; omen\nDuda; raze');
  await button(page, 'Criar lista').click();
  await button(page, 'Sortear personagens').click();
  await expect(bia.getByRole('heading', { name: 'Seu personagem: jett' })).toBeVisible();
  await expect(caio.getByRole('heading', { name: 'Seu personagem: omen' })).toBeVisible();
  await expect(bia.getByLabel('Duda: raze')).toBeVisible();
});

test('com um jogo na sala, a ferramenta fica só no celular do host (FRA-01.4)', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { bia } = await openRoom(page, newContext, baseURL);
  await openMenuTab(page, 'Jogar');
  await button(page, 'Partida online. Cada um no próprio celular').click();
  await page.getByRole('radio', { name: 'Stop', exact: true }).click();
  await button(page, 'Começar Stop').click();
  await expect(bia.getByText('Como se joga')).toBeVisible();
  await page.goBack();
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Roleta').click();
  await expect(visibleText(page, /^Tem um jogo na sala online/)).toBeVisible();
  await expect(bia.getByLabel(/^Roleta com/)).toHaveCount(0);
});
