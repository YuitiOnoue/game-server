import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

test('RF-19: cada um aperta no próprio aparelho, todos veem a mesma ordem e o host zera', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await openHome(page);
  await createSession(page, 'Campainha', ['Ana', 'Bia', 'Caio']);

  // RF-19.1: sem sala aberta, só a campainha de um celular.
  await openMenuTab(page, 'Ferramentas');
  await expect(button(page, 'Campainha')).toBeVisible();
  await expect(button(page, 'Campainha online')).toHaveCount(0);

  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const codigo = await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent();

  const entrar = async (nome: string) => {
    const contexto = await newContext({ baseURL });
    const aparelho = await contexto.newPage();
    await aparelho.goto(`/s/${codigo}`);
    await button(aparelho, nome).click();
    return aparelho;
  };
  const bia = await entrar('Bia');
  await expect(bia.getByRole('heading', { name: 'Bia' })).toBeVisible();

  await page.goBack();
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Campainha online').click();
  await expect(page.getByText('1 convidado conectado.')).toBeVisible();
  await expect(button(page, 'Zerar')).toBeDisabled();
  await expect(button(bia, 'Apertar a campainha')).toBeEnabled();
  // Quem entra com a campainha aberta já cai nela.
  const caio = await entrar('Caio');
  await expect(button(caio, 'Apertar a campainha')).toBeEnabled();

  // RF-19.2: vale ao encostar o dedo, antes de soltar.
  await button(bia, 'Apertar a campainha').hover();
  await bia.mouse.down();
  for (const aparelho of [page, bia, caio]) {
    await expect(aparelho.getByLabel('Bia venceu!')).toBeVisible();
  }
  await expect(button(bia, 'Você venceu!')).toBeDisabled();
  await button(page, 'Apertar a campainha').click();
  await expect(caio.getByLabel('2º Ana')).toBeVisible();
  await button(caio, 'Apertar a campainha').click();
  for (const aparelho of [page, bia, caio]) {
    await expect(aparelho.getByLabel('2º Ana')).toBeVisible();
    await expect(aparelho.getByLabel('3º Caio')).toBeVisible();
  }
  await expect(button(page, 'Você foi o 2º')).toBeDisabled();

  // Recarregar mantém o lugar na ordem (RF-14.9).
  await caio.reload();
  await expect(button(caio, 'Você foi o 3º')).toBeVisible();

  // RF-19.4: rodada nova para todos; o dedo que ficou na tela não conta.
  await button(page, 'Zerar').click();
  for (const aparelho of [page, bia, caio]) {
    await expect(button(aparelho, 'Apertar a campainha')).toBeEnabled();
  }
  await bia.mouse.up();
  await button(page, 'Apertar a campainha').click();
  for (const aparelho of [page, bia, caio]) {
    await expect(aparelho.getByLabel('Ana venceu!')).toBeVisible();
  }
  await expect(page.getByLabel(/^2º/)).toHaveCount(0);

  // Ao sair, os convidados voltam para a espera e a próxima abertura começa vazia.
  await page.goBack();
  await expect(bia.getByText('O host vai começar o próximo jogo.')).toBeVisible();
  await button(page, 'Campainha online').click();
  await expect(button(bia, 'Apertar a campainha')).toBeEnabled();
  await expect(bia.getByLabel('Ana venceu!')).toHaveCount(0);
});

test('RF-19.5: com um Impostor em andamento, a campainha online espera a partida acabar', async ({
  page,
}) => {
  await openHome(page);
  await createSession(page, 'Um jogo por vez', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  await expect(visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/)).toBeVisible();
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, 'Nova partida').click();
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await page.getByRole('radio', { name: 'Dicionário', exact: true }).click();
  await button(page, 'Começar Impostor').click();
  await expect(page).toHaveURL(/impostor-partida/);
  await page.goBack();
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Campainha online').click();
  await expect(page.getByText(/^Impostor está em andamento na sala\./)).toBeVisible();
  await expect(button(page, 'Apertar a campainha')).toHaveCount(0);
});

test('RF-19.5: com Quem sou eu? em andamento, a campainha online espera o jogo acabar', async ({
  page,
}) => {
  await openHome(page);
  await createSession(page, 'Um jogo por vez', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  await expect(visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/)).toBeVisible();
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, 'Nova partida').click();
  await page.getByRole('radio', { name: 'Quem sou eu?', exact: true }).click();
  await page.getByRole('radio', { name: 'Os jogadores escrevem' }).click();
  await button(page, 'Começar Quem sou eu?').click();
  await expect(button(page, 'Encerrar')).toBeVisible();
  await page.goBack();
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Campainha online').click();
  await expect(page.getByText(/^Quem sou eu\? está em andamento na sala\./)).toBeVisible();
  await expect(button(page, 'Apertar a campainha')).toHaveCount(0);
});

test('RF-19.5: com Meu top 5 em andamento, a campainha online espera a partida acabar', async ({
  page,
}) => {
  await openHome(page);
  await createSession(page, 'Um jogo por vez', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  await expect(visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/)).toBeVisible();
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, 'Meu top 5').click();
  await page.getByRole('textbox', { name: 'Tema', exact: true }).fill('Frutas');
  await button(page, 'Começar Meu top 5').click();
  await expect(button(page, 'Encerrar')).toBeVisible();
  await page.goBack();
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Campainha online').click();
  await expect(page.getByText(/^Meu top 5 está em andamento na sala\./)).toBeVisible();
  await expect(button(page, 'Apertar a campainha')).toHaveCount(0);
});
