import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';
import { swipe } from './swipe';

test.skip(({ browserName }) => browserName !== 'chromium', 'Mesmo navegador dos testes da sala.');

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

async function write(page: Page, author: string) {
  for (let i = 1; i <= 5; i++) {
    await page.getByRole('textbox', { name: `Item ${i}` }).fill(`${author} ${i}`);
  }
  await button(page, 'Enviar itens').click();
}

/** Toca nos itens do autor pela numeração, na ordem dada. */
async function order(page: Page, places: number[], submit: string) {
  await expect(button(page, submit)).toBeDisabled();
  for (const n of places) {
    await page.getByRole('button', { name: new RegExp(`^\\S+ ${n}, sem posição$`) }).click();
  }
  await button(page, submit).click();
}

const points = (page: Page, name: string, value: string) =>
  expect(
    page.getByLabel(`${name}: ${value}`, { exact: true }).filter({ visible: true }),
  ).toBeVisible();

test('TOP-01 a TOP-05: host, convidado e jogador sem aparelho jogam até o fim', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(130_000);
  await openHome(page);
  await createSession(page, 'Top', ['Ana', 'Bruno', 'Carla']);
  // TOP-01.1: sem sala aberta, o jogo não aparece.
  await expect(button(page, 'Stop')).toBeVisible();
  await expect(button(page, 'Meu top 5')).toHaveCount(0);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent();

  const context = await newContext({ baseURL: baseURL! });
  const bruno = await context.newPage();
  await bruno.goto(`/s/${code}`);
  await button(bruno, 'Bruno').click();
  await expect(bruno.getByRole('heading', { name: 'Bruno' })).toBeVisible();

  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, 'Meu top 5').click();
  await expect(button(page, 'Começar Meu top 5')).toBeDisabled();
  await page.getByRole('radio', { name: 'Comidas favoritas' }).click();
  await page.getByRole('radio', { name: '30 s' }).click();
  await button(page, 'Começar Meu top 5').click();

  // TOP-02: cada um escreve; Carla usa o celular do host (RF-14.5).
  await write(bruno, 'Bruno');
  await expect(bruno.getByText('Itens enviados.', { exact: false })).toBeVisible();
  await swipe(page);
  await write(page, 'Ana');
  await expect(page.getByRole('heading', { name: 'Carla' })).toBeVisible();
  await swipe(page);
  await page.getByRole('textbox', { name: 'Item 1' }).fill('Igual');
  await page.getByRole('textbox', { name: 'Item 2' }).fill('igual');
  await expect(visibleText(page, 'Há itens repetidos.')).toBeVisible();
  await write(page, 'Carla');

  // Vez de Ana: ela ordena, e a ordem não chega ao convidado (RF-14.8).
  await expect(bruno.getByText('O tempo começa quando a ordem for enviada.')).toBeVisible();
  await swipe(page);
  await expect(page.getByText(/^Ana \d$/).filter({ visible: true })).toHaveCount(0);
  await order(page, [1, 2, 3, 4, 5], 'Enviar ordem');
  await expect(bruno.getByLabel(/^Tempo restante:/)).toBeVisible();
  // RF-14.9: recarregar no meio mantém a vez nos dois aparelhos.
  await bruno.reload();
  await expect(bruno.getByText('Qual é o top 5 de Ana?')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Carla' })).toBeVisible();
  await swipe(page);
  await order(page, [1, 2, 3, 5, 4], 'Enviar palpite');
  await order(bruno, [1, 2, 3, 4, 5], 'Enviar palpite');
  await expect(bruno.getByText('Você acertou 5 de 5')).toBeVisible();
  for (const device of [page, bruno]) {
    await points(device, 'Ana', '8 pontos');
    await points(device, 'Bruno', '5 pontos');
    await points(device, 'Carla', '3 pontos');
  }

  // FRA-01.4: o Impostor não começa com o Meu top 5 em andamento.
  await page.goBack();
  await button(page, 'Nova partida').click();
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await expect(button(page, 'Começar Impostor')).toHaveCount(0);
  await button(page, 'Continuar Meu top 5').click();
  await button(page, 'Próxima vez').click();

  // Vez de Bruno, no aparelho dele; só Carla não envia e o tempo revela a ordem (TOP-03.4).
  await expect(bruno.getByRole('heading', { name: 'Sua vez' })).toBeVisible();
  await swipe(page);
  await order(page, [5, 4, 3, 2, 1], 'Enviar palpite');
  await order(bruno, [5, 4, 3, 2, 1], 'Enviar ordem');
  await expect(bruno.getByText('Ordem enviada.', { exact: false })).toBeVisible();
  await expect(button(page, 'Próxima vez')).toBeVisible({ timeout: 40_000 });
  await points(bruno, 'Bruno', '5 pontos');
  await points(bruno, 'Carla', '0 pontos');

  // TOP-05: encerrar mostra a colocação para todos, e desfazer volta para a revelação.
  await button(page, 'Encerrar').click();
  await page
    .getByRole('alert', { name: 'Encerrar partida?' })
    .getByRole('button', { name: 'Encerrar', exact: true })
    .click();
  await expect(visibleText(page, 'Ana venceu!')).toBeVisible();
  await points(page, '1º Ana', '13 pontos');
  await points(bruno, '2º Bruno', '10 pontos');
  await button(page, 'Desfazer').click();
  await button(page, 'Próxima vez').click();
  await expect(bruno.getByText('Qual é o top 5 de Carla?')).toBeVisible();
  await context.close();
});
