import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, createSession, openHome, undoMove } from './helpers';

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true }).filter({ visible: true });
}

function value(page: Page, label: string) {
  return page.getByLabel(new RegExp(`^${label}: `)).filter({ visible: true });
}

/** A Fodinha começa pela Nova partida, como opção do seletor "Jogo" (FOD-01). */
async function openFodinha(page: Page) {
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Fodinha', exact: true }).click();
}

test.describe('Fodinha (FOD-01 a FOD-06)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio']);
  });

  test('apuração automática, cancelamento e desfazer', async ({ page }) => {
    await openFodinha(page);
    await button(page, 'Começar Fodinha').click();
    await button(page, 'Aumentar aposta de Ana').click();
    await button(page, 'Aumentar aposta de Ana').click();
    await button(page, 'Fechar rodada').click();
    await button(page, 'Aumentar rounds feitos de Ana').click();
    const dialog = page.getByRole('alert', { name: 'Fechar rodada?' });
    const ana = dialog.getByTestId('round-result-card').filter({ hasText: 'Ana' });
    await expect(ana.getByTestId('player-color-mark')).toBeVisible();
    await expect(ana.getByText('Aposta: 2', { exact: true })).toBeVisible();
    await expect(ana.getByText('Penalidade: −1 · Vidas: 5 → 4')).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(value(page, 'vidas de Ana')).toHaveText('5');
    await button(page, 'Fechar rodada').click();
    await expect(value(page, 'rounds feitos de Ana')).toHaveText('0');
    await button(page, 'Aumentar rounds feitos de Ana').click();
    await button(page, 'Aumentar rounds feitos de Bia').click();
    await dialog.getByRole('button', { name: 'Fechar rodada', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(value(page, 'vidas de Ana')).toHaveText('4');
    await expect(value(page, 'vidas de Bia')).toHaveText('4');
    await button(page, 'Rodadas').click();
    await expect(page.getByLabel('Ana: apostou 2, rounds feitos 1, vidas −1')).toBeVisible();
    await page.goBack();
    await undoMove(page, 'Desfazer fim da rodada');
    await expect(value(page, 'vidas de Ana')).toHaveText('5');
    await expect(value(page, 'aposta de Ana')).toHaveText('2');
  });

  test('vidas e apostas, fechar rodada, rodadas, desfazer e encerrar', async ({ page }) => {
    await openFodinha(page);
    await button(page, 'Diminuir vidas iniciais').click();
    await button(page, 'Diminuir vidas iniciais').click();
    await expect(value(page, 'vidas iniciais')).toHaveText('3');
    await button(page, 'Começar Fodinha').click();

    await expect(
      page.getByLabel('Rodada 1', { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await expect(value(page, 'vidas de Ana')).toHaveText('3');
    await expect(
      page.getByLabel('Fodinha de Ana', { exact: true }).getByTestId('player-color-mark'),
    ).toHaveCSS('background-color', 'rgb(37, 125, 224)');
    await expect(value(page, 'aposta de Ana')).toHaveText('0');

    await button(page, 'Ajustes').click();
    await page.getByRole('radio', { name: 'Manual', exact: true }).click();
    await button(page, 'Salvar').click();

    // Apostas e soma (FOD-02.4).
    await button(page, 'Aumentar aposta de Ana').click();
    await button(page, 'Aumentar aposta de Bia').click();
    await button(page, 'Aumentar aposta de Bia').click();
    await expect(value(page, 'Soma das apostas')).toHaveText('3');

    // O mestre tira as vidas à mão (FOD-02.2).
    await button(page, 'Diminuir vidas de Bia').click();
    await button(page, 'Diminuir vidas de Bia').click();
    await expect(value(page, 'vidas de Bia')).toHaveText('1');

    // Fechar rodada guarda e zera as apostas (FOD-03).
    await button(page, 'Fechar rodada').click();
    await expect(
      page.getByLabel('Rodada 2', { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await expect(value(page, 'aposta de Bia')).toHaveText('0');
    await expect(value(page, 'vidas de Bia')).toHaveText('1');

    // Desfazer volta o fechamento (FOD-05).
    await undoMove(page, 'Desfazer fim da rodada');
    await expect(
      page.getByLabel('Rodada 1', { exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await expect(value(page, 'aposta de Bia')).toHaveText('2');
    await button(page, 'Fechar rodada').click();

    // Tabela das rodadas (FOD-04).
    await button(page, 'Rodadas').click();
    await expect(
      page.getByLabel('Bia: apostou 2, vidas −2').filter({ visible: true }),
    ).toBeVisible();
    await expect(
      page.getByLabel('Ana: apostou 1, vidas 0').filter({ visible: true }),
    ).toBeVisible();
    await page.goBack();

    // Fica salvo e o menu oferece continuar (FOD-01.3, FOD-06.1).
    await page.reload();
    await expect(
      page.getByLabel('Rodada 2', { exact: true }).filter({ visible: true }),
    ).toBeVisible({ timeout: 60_000 });
    await page.goBack();
    await button(page, 'Continuar Fodinha').click();
    await expect(value(page, 'vidas de Bia')).toHaveText('1');

    // Encerrar descarta o jogo (FOD-06.2).
    await button(page, 'Encerrar Fodinha').click();
    await button(page, 'Encerrar').click();
    await expect(button(page, OFFLINE)).toBeVisible();
    await expect(button(page, 'Continuar Fodinha')).toHaveCount(0);
  });
});
