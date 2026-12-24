import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';

/** Sorteia times com a configuração salva e volta ao menu. */
async function drawTeams(page: Page) {
  await page.getByRole('button', { name: 'Sortear', exact: true }).click();
  await page.getByText('Voltar ao menu').click();
  await expect(visibleText(page, 'Último sorteio')).toBeVisible();
}

test.describe('Resultado de jogo fora do app (RF-02.10)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Domingo', ['Ana', 'Bruno', 'Carla', 'Duda']);
  });

  test('registra, desfaz, sorteia de novo e entra no resumo', async ({ page }) => {
    await page.getByText('Sortear times').click();
    await drawTeams(page);

    // Registrar com nome do jogo; o atalho de novo sorteio pode ser recusado.
    await page.getByRole('button', { name: 'Informar resultado' }).click();
    await page.getByLabel('Nome do jogo').fill('Futebol');
    await page.getByRole('button', { name: 'Time 2 venceu' }).click();
    await expect(page.getByText('Sortear novos times?')).toBeVisible();
    await page.getByRole('button', { name: 'Agora não' }).click();
    await expect(page.getByLabel('Resultado: Futebol, Time 2 venceu')).toBeVisible();

    await page.getByRole('button', { name: 'Informar novo resultado' }).click();
    // Envie os dois cliques ao mesmo botão para não atingir o diálogo que abre por cima.
    await page.getByRole('button', { name: 'Time 1 venceu' }).evaluate((button) => {
      if (!(button instanceof HTMLElement)) throw new Error('Botão de vitória inválido');
      button.click();
      button.click();
    });
    await page.getByRole('button', { name: 'Agora não' }).click();
    await expect(page.getByLabel('Resultado: Jogo fora do app, Time 1 venceu')).toBeVisible();
    await page.getByRole('button', { name: 'Desfazer resultado' }).click();
    await expect(page.getByLabel('Resultado: Futebol, Time 2 venceu')).toBeVisible();

    await page.getByRole('button', { name: 'Desfazer resultado' }).click();
    await expect(page.getByLabel(/^Resultado:/)).toHaveCount(0);

    // Empate sem nome e atalho para sortear de novo.
    await page.getByRole('button', { name: 'Informar resultado' }).click();
    await page.getByRole('button', { name: 'Empate' }).click();
    await page.getByRole('button', { name: 'Sortear', exact: true }).first().click();
    // Espera o aviso fechar: durante a animação, o botão dele ainda está na tela.
    await expect(page.getByText('Sortear novos times?')).toHaveCount(0);
    await drawTeams(page);
    // Novo sorteio: o resultado anterior fica na sessão, e o card aceita outro.
    await expect(page.getByLabel(/^Resultado:/)).toHaveCount(0);

    await page.getByRole('button', { name: 'Informar resultado' }).click();
    await page.getByLabel('Nome do jogo').fill('Vôlei');
    await page.getByRole('button', { name: 'Time 1 venceu' }).click();
    await page.getByRole('button', { name: 'Agora não' }).click();

    await openMenuTab(page, 'Sessão');
    await page.getByText('Encerrar sessão').click();
    await page.getByRole('button', { name: 'Encerrar', exact: true }).click();
    await expect(page.getByText('Resumo da sessão')).toBeVisible();
    await expect(page.getByLabel('Partida 1: Jogo fora do app: Empate')).toBeVisible();
    await expect(page.getByLabel('Partida 2: Vôlei: Time 1 venceu')).toBeVisible();
    await expect(page.getByText('Futebol')).toHaveCount(0);
  });

  test('não registra com partida em andamento', async ({ page }) => {
    await page.getByText('Sortear times').click();
    await drawTeams(page);
    await page.getByText('Partida offline').click();
    await page.getByRole('button', { name: 'Começar partida' }).click();
    await expect(visibleText(page, 'Passar a vez')).toBeVisible();
    await page.goBack();
    await expect(
      visibleText(page, 'Há uma partida em andamento: o vencedor sai do placar dela.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Informar resultado' })).toHaveCount(0);
  });
});
