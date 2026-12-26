import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, createSession, openHome, openMenuTab, visibleText } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

test.describe('Histórico de partidas (RF-09)', () => {
  test('partida e Fodinha encerradas aparecem no histórico da sessão, com filtro', async ({
    page,
  }) => {
    await openHome(page);
    await createSession(page, 'Noite', ['Ana', 'Bruno', 'Carla']);

    // Partida livre: Bruno faz 2 pontos e o grupo encerra.
    await page.getByText('Partida offline').click();
    await button(page, 'Começar partida').click();
    await page.getByLabel('Dar 1 ponto a Bruno').click();
    await page.getByLabel('Dar 1 ponto a Bruno').click();
    await button(page, 'Encerrar partida').click();
    await button(page, 'Encerrar').click();
    await expect(visibleText(page, 'Bruno venceu')).toBeVisible();
    await button(page, 'Voltar ao menu').click();

    // Fodinha: Ana perde uma vida, rodada fechada, encerrada (RF-09.4).
    await button(page, OFFLINE).click();
    await page.getByRole('radio', { name: 'Fodinha', exact: true }).click();
    await button(page, 'Começar Fodinha').click();
    await button(page, 'Diminuir vidas de Ana').click();
    await button(page, 'Fechar rodada').click();
    const dialog = page.getByRole('alert', { name: 'Fechar rodada?' });
    await dialog.getByRole('button', { name: 'Fechar rodada', exact: true }).click();
    await expect(dialog).toBeHidden();
    await button(page, 'Encerrar Fodinha').click();
    await button(page, 'Encerrar').click();

    // Histórico da sessão, na aba Sessão (RF-09.3).
    await openMenuTab(page, 'Sessão');
    await button(page, 'Histórico de partidas').click();
    await expect(page.getByLabel(/^Partida livre, /).filter({ visible: true })).toBeVisible();
    await expect(visibleText(page, 'Bruno venceu')).toBeVisible();
    await expect(
      page
        .getByLabel('1º Bruno (2) · 2º Ana (0) · 2º Carla (0)', { exact: true })
        .filter({ visible: true }),
    ).toBeVisible();
    await expect(
      page.getByLabel('Empate: Bruno e Carla', { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await expect(visibleText(page, '1 rodada')).toBeVisible();
    // Sem partida do Impostor, o placar dele não aparece (IMP-07.2).
    await expect(
      page.getByRole('button', { name: /^Placar do Impostor/ }).filter({ visible: true }),
    ).toHaveCount(0);

    // Filtro por jogo.
    await page.getByRole('radio', { name: 'Fodinha', exact: true }).click();
    await expect(
      page.getByLabel('Empate: Bruno e Carla', { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await expect(visibleText(page, 'Bruno venceu')).toHaveCount(0);
    await page.getByRole('radio', { name: 'Todos', exact: true }).click();
    await expect(visibleText(page, 'Bruno venceu')).toBeVisible();
  });
});

test.describe('Encerrar sem vencedor (RF-05.11)', () => {
  test('partida e Fodinha encerradas no meio ficam no histórico sem vencedor', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Noite', ['Ana', 'Bruno', 'Carla']);

    // Partida: Bruno na frente, mas alguém foi embora.
    await page.getByText('Partida offline').click();
    await button(page, 'Começar partida').click();
    await page.getByLabel('Dar 1 ponto a Bruno').click();
    await button(page, 'Encerrar partida').click();
    await button(page, 'Encerrar sem vencedor').click();
    await expect(visibleText(page, 'Partida interrompida')).toBeVisible();
    await expect(visibleText(page, 'Placar ao encerrar')).toBeVisible();
    await button(page, 'Voltar ao menu').click();

    // Fodinha encerrada sem nenhuma jogada também fica registrada.
    await button(page, OFFLINE).click();
    await page.getByRole('radio', { name: 'Fodinha', exact: true }).click();
    await button(page, 'Começar Fodinha').click();
    await button(page, 'Encerrar Fodinha').click();
    await button(page, 'Encerrar sem vencedor').click();

    await openMenuTab(page, 'Sessão');
    await button(page, 'Histórico de partidas').click();
    await expect(visibleText(page, 'Sem vencedor (interrompida)')).toHaveCount(2);
    await expect(
      page
        .getByLabel('Placar: Bruno 1 · Ana 0 · Carla 0', { exact: true })
        .filter({ visible: true }),
    ).toBeVisible();
    await expect(visibleText(page, '0 rodadas')).toBeVisible();
  });
});
