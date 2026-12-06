import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

test.describe('Histórico de partidas (RF-09)', () => {
  test('vazio na tela inicial', async ({ page }) => {
    await openHome(page);
    await button(page, 'Histórico de partidas').click();
    await expect(visibleText(page, 'Nenhuma partida ainda')).toBeVisible();
  });

  test('partida e Fodinha encerradas aparecem na sessão e na tela inicial, com filtro', async ({
    page,
  }) => {
    await openHome(page);
    await createSession(page, 'Noite', ['Ana', 'Bruno', 'Carla']);

    // Partida livre: Bruno faz 2 pontos e o grupo encerra.
    await page.getByText('Nova partida').click();
    await button(page, 'Começar partida').click();
    await page.getByLabel('Dar 1 ponto a Bruno').click();
    await page.getByLabel('Dar 1 ponto a Bruno').click();
    await button(page, 'Encerrar partida').click();
    await button(page, 'Encerrar').click();
    await expect(visibleText(page, 'Bruno venceu')).toBeVisible();
    await button(page, 'Voltar ao menu').click();

    // Fodinha: Ana perde uma vida, rodada fechada, encerrada (RF-09.4).
    await button(page, 'Nova partida').click();
    await page.getByRole('radio', { name: 'Fodinha', exact: true }).click();
    await button(page, 'Começar Fodinha').click();
    await button(page, 'Diminuir vidas de Ana').click();
    await button(page, 'Fechar rodada').click();
    await button(page, 'Encerrar Fodinha').click();
    await button(page, 'Encerrar').click();

    // Partidas da sessão (aba Sessão).
    await openMenuTab(page, 'Sessão');
    await button(page, 'Partidas da sessão').click();
    await expect(page.getByLabel(/^Partida livre, /).filter({ visible: true })).toBeVisible();
    await expect(visibleText(page, 'Bruno venceu')).toBeVisible();
    await expect(visibleText(page, '1º Bruno (2) · 2º Ana (0) · 2º Carla (0)')).toBeVisible();
    await expect(visibleText(page, 'Empate: Bruno e Carla')).toBeVisible();
    await expect(visibleText(page, '1 rodada')).toBeVisible();

    // Tela inicial: todas as sessões, com o nome da sessão e filtro por jogo (RF-09.3).
    await page.goto('/historico');
    await expect(visibleText(page, 'Noite · Ana, Bruno e Carla').first()).toBeVisible({
      timeout: 60_000,
    });
    await page.getByRole('radio', { name: 'Fodinha', exact: true }).click();
    await expect(visibleText(page, 'Empate: Bruno e Carla')).toBeVisible();
    await expect(visibleText(page, 'Bruno venceu')).toHaveCount(0);
    await page.getByRole('radio', { name: 'Todos', exact: true }).click();
    await expect(visibleText(page, 'Bruno venceu')).toBeVisible();
  });
});
