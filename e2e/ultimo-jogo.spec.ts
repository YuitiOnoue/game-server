import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, OFFLINE, ONLINE, openHome, openMenuTab } from './helpers';
import { seeSharedRole } from './swipe';

const PLAYERS = ['Ana', 'Bruno', 'Carla', 'Davi'];

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
const game = (page: Page, name: string) =>
  page
    .getByRole('radiogroup', { name: 'Jogo', exact: true })
    .getByRole('radio', { name, exact: true });

/** RF-10.15: a Partida offline e a online abrem no último jogo começado na sessão. */
test.describe('último jogo da sessão (RF-10.15)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
  });

  test('Impostor: a próxima partida começa em um toque, offline ou online', async ({ page }) => {
    await button(page, OFFLINE).click();
    await expect(game(page, 'Partida livre')).toBeChecked();
    // Só escolher, sem começar, não conta.
    await game(page, 'Stop').click();
    await page.goBack();
    await button(page, OFFLINE).click();
    await expect(game(page, 'Partida livre')).toBeChecked();

    await game(page, 'Impostor').click();
    await button(page, 'Começar Impostor').click();
    await expect(page).toHaveURL(/impostor-partida/);
    for (const name of PLAYERS) {
      await expect(
        page.getByRole('heading', { name, exact: true }).filter({ visible: true }),
      ).toBeVisible();
      await seeSharedRole(page);
    }
    await button(page, 'Encerrar partida').click();
    await page.getByRole('alert').getByRole('button', { name: 'Encerrar', exact: true }).click();

    await openMenuTab(page, 'Jogar');
    await button(page, ONLINE).click();
    await expect(game(page, 'Impostor')).toBeChecked();
    await page.goBack();
    await button(page, OFFLINE).click();
    await expect(game(page, 'Impostor')).toBeChecked();
    await button(page, 'Começar Impostor').click();
    await expect(page).toHaveURL(/impostor-partida/);
  });

  test('preset: abre com a configuração dele, e a online abre no primeiro dela', async ({
    page,
  }) => {
    await button(page, OFFLINE).click();
    await game(page, 'Copas').click();
    await button(page, 'Começar partida').click();
    await expect(page).toHaveURL(/partida\?/);
    await page.goBack();

    await button(page, OFFLINE).click();
    await expect(game(page, 'Copas')).toBeChecked();
    await expect(page.getByLabel('Nome do jogo')).toHaveValue('Copas');
    await expect(button(page, 'Continuar Copas')).toBeVisible();
    await page.goBack();

    // O Copas não tem versão online.
    await button(page, ONLINE).click();
    await expect(game(page, 'Local secreto')).toBeChecked();
  });
});
