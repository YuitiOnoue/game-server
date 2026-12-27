import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, ONLINE, createSession, openHome, openMenuTab, visibleText } from './helpers';
import { hold, swipe } from './swipe';

test.skip(({ browserName }) => browserName !== 'chromium', 'Mesmo navegador dos testes da sala.');

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
const role = (page: Page) => visibleText(page, /^(Lobisomem|Vidente|Médico)$/);

/** Segura o cartão, lê a função e solta. */
const verFuncao = async (page: Page) => {
  await expect(role(page)).toHaveCount(0);
  await hold(page);
  const texto = (await role(page).textContent())!;
  await page.mouse.up();
  await expect(role(page)).toHaveCount(0);
  return texto;
};

test('RF-07.8: cada um vê a própria função no celular, e o host só vê quem falta', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const entrar = async (code: string, name: string) => {
    const guest = await (await newContext({ baseURL })).newPage();
    await guest.goto(`/s/${code}`);
    await button(guest, name).click();
    await expect(guest.getByRole('heading', { name })).toBeVisible();
    return guest;
  };
  const distribuir = () => button(page, 'Distribuir').click();

  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
  const bia = await entrar(code, 'Bia');
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Funções secretas', exact: true }).click();
  await page.getByLabel('Função 1', { exact: true }).fill('Lobisomem');
  await button(page, 'Adicionar função').click();
  await page.getByLabel('Função 2', { exact: true }).fill('Vidente');
  await page.getByRole('textbox', { name: 'Função dos demais jogadores' }).fill('Médico');
  await distribuir();

  // Bia vê no próprio celular antes de Ana; Caio, sem aparelho, usa o do host (RF-14.5).
  const funcaoDeBia = await verFuncao(bia);
  await expect(bia.getByText('Esperando os outros verem a função.')).toBeVisible();
  await expect(page.getByText('Sua vez', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ana', exact: true })).toBeVisible();
  const funcaoDeAna = await verFuncao(page);
  await swipe(page);
  await expect(page.getByRole('heading', { name: 'Caio', exact: true })).toBeVisible();
  const funcaoDeCaio = await verFuncao(page);
  await swipe(page);
  expect([funcaoDeAna, funcaoDeBia, funcaoDeCaio].sort()).toEqual([
    'Lobisomem',
    'Médico',
    'Vidente',
  ]);

  // RF-07.5: Bia vê de novo no dela, mesmo depois de recarregar; o host não abre a de Bia.
  await expect(visibleText(page, 'Todos já viram')).toBeVisible();
  await expect(button(page, 'Bia. Vê no próprio celular')).toBeDisabled();
  await expect(bia.getByText('Todos já viram. Podem jogar!')).toBeVisible();
  await bia.reload();
  expect(await verFuncao(bia)).toBe(funcaoDeBia);

  // RF-07.6: ao mostrar todas, elas aparecem também nos aparelhos.
  await button(page, 'Mostrar todas').click();
  await button(page, 'Mostrar').click();
  for (const device of [page, bia]) {
    for (const [name, funcao] of [
      ['Ana', funcaoDeAna],
      ['Bia', funcaoDeBia],
      ['Caio', funcaoDeCaio],
    ]) {
      await expect(device.getByLabel(`${name}: ${funcao}`, { exact: true })).toBeVisible();
    }
  }

  // Com Caio e Bia na sala, o host vê a dele e espera; quem caiu pode ver no celular do host.
  await button(page, 'Distribuir de novo').click();
  await expect(bia.getByText('Aguardando o anfitrião')).toBeVisible();
  const caio = await entrar(code, 'Caio');
  await distribuir();
  await verFuncao(page);
  await swipe(page);
  await expect(visibleText(page, '1 de 3 já viram')).toBeVisible();
  await expect(page.getByLabel('Faltam: Bia, Caio')).toBeVisible();
  await verFuncao(caio);
  await expect(visibleText(page, '2 de 3 já viram')).toBeVisible();
  await bia.context().close();
  await button(page, 'Mostrar neste celular').click();
  await expect(page.getByRole('heading', { name: 'Bia', exact: true })).toBeVisible();
  await verFuncao(page);
  await swipe(page);
  await expect(visibleText(page, 'Todos já viram')).toBeVisible();
  await expect(button(page, 'Bia. Ver de novo')).toBeEnabled();

  // RF-19.5: a sala tem um jogo por vez. Encerrar devolve o convidado para a espera.
  await button(page, 'Encerrar').click();
  await page
    .getByRole('alert', { name: 'Encerrar a distribuição?' })
    .getByRole('button', { name: 'Encerrar' })
    .click();
  await expect(caio.getByText('Aguardando o anfitrião')).toBeVisible();
});

test('RF-14.9: a função vista com o host fora chega quando ele volta', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
  const bia = await (await newContext({ baseURL })).newPage();
  await bia.goto(`/s/${code}`);
  await button(bia, 'Bia').click();
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Funções secretas', exact: true }).click();
  await page.getByLabel('Função 1', { exact: true }).fill('Lobisomem');
  await page.getByRole('textbox', { name: 'Função dos demais jogadores' }).fill('Vidente');
  await button(page, 'Distribuir').click();
  await verFuncao(page);
  await swipe(page);
  await expect(visibleText(page, '1 de 2 já viram')).toBeVisible();

  const endereco = page.url();
  await page.goto('about:blank');
  await expect(bia.getByText(/^Aguardando o anfitrião voltar\./)).toBeVisible();
  await verFuncao(bia);
  await expect(bia.getByText(/Sua jogada está guardada/)).toBeVisible();
  await page.goto(endereco);
  await expect(visibleText(page, 'Todos já viram')).toBeVisible();
  await expect(bia.getByText('Todos já viram. Podem jogar!')).toBeVisible();

  // RF-19.5: com a distribuição na sala, a Campainha fica só neste celular.
  await page.goto(endereco.replace(/funcoes.*/, 'campainha'));
  await expect(
    page.getByRole('radio', { name: 'Cada um no seu celular. Na sala agora: Funções secretas' }),
  ).toBeDisabled();

  // RF-14.16: pela Partida offline, a distribuição fica só no celular do host.
  await page.goto(endereco.replace(/funcoes.*/, 'funcoes'));
  await button(page, 'Encerrar').click();
  await page
    .getByRole('alert', { name: 'Encerrar a distribuição?' })
    .getByRole('button', { name: 'Encerrar' })
    .click();
  await page.goto(endereco.replace(/\/funcoes.*/, ''));
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Funções secretas', exact: true }).click();
  await button(page, 'Distribuir').click();
  await expect(bia.getByText('Aguardando o anfitrião')).toBeVisible();
  for (const name of ['Ana', 'Bia']) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await verFuncao(page);
    await swipe(page);
  }
  await expect(button(page, 'Bia. Ver de novo')).toBeEnabled();
  await expect(bia.getByText('Aguardando o anfitrião')).toBeVisible();
});
