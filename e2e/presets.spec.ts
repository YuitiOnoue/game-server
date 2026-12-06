import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, visibleText } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

test.describe('Presets (RF-10)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
  });

  test('cria, duplica e exclui um preset; os exemplos já vêm no app', async ({ page }) => {
    await page.getByText('Presets').click();
    for (const name of ['Truco', 'Tranca', 'Copas', 'Mímica', 'Partida livre']) {
      await expect(button(page, name)).toBeVisible();
    }

    await button(page, 'Novo preset').click();
    await page.getByLabel('Nome do jogo').fill('truco');
    await button(page, 'Salvar').click();
    await expect(visibleText(page, 'Já existe um preset com esse nome.')).toBeVisible();

    await page.getByLabel('Nome do jogo').fill('Buraco');
    await page.getByRole('checkbox', { name: 'Permitir pontuação negativa' }).click();
    await page.getByRole('checkbox', { name: 'Roleta' }).click();
    await page.getByLabel('Aumentar peso de pontos').click();
    await button(page, 'Salvar').click();
    await expect(button(page, 'Buraco')).toBeVisible();

    await button(page, 'Buraco').click();
    await expect(page.getByRole('checkbox', { name: 'Roleta' })).toBeChecked();

    // Compartilhar por QR code (RF-10.7).
    await button(page, 'Compartilhar por QR code').click();
    await expect(page.getByLabel('QR code do preset Buraco')).toBeVisible();
    await button(page, 'Voltar').click();
    await button(page, 'Duplicar').click();
    await expect(page.getByLabel('Nome do jogo').filter({ visible: true })).toHaveValue(
      'Buraco (2)',
    );
    await button(page, 'Excluir').click();
    await button(page, 'Excluir').last().click();
    await expect(button(page, 'Buraco (2)')).toHaveCount(0);
    await expect(button(page, 'Buraco')).toBeVisible();
  });

  test('partida a partir de um preset, com atalho e ajustes (RF-10.4, RF-10.5)', async ({
    page,
  }) => {
    await createSession(page, 'Noite', ['Ana', 'Bruno']);
    await page.getByText('Nova partida').click();
    await page.getByRole('radio', { name: 'Partida livre' }).click();
    await expect(page.getByLabel('Nome do jogo')).toHaveValue('Partida livre');
    await button(page, 'Começar partida').click();

    // Atalho de dados do preset de exemplo.
    await button(page, 'Dados e moeda').click();
    await expect(button(page, 'Jogar')).toBeVisible();
    await page.goBack();

    // Ajustes: liga o timer e salva também no preset.
    await button(page, 'Ajustes').click();
    await page.getByRole('checkbox', { name: 'Usar timer por turno' }).click();
    await page.getByRole('checkbox', { name: 'Salvar também no preset Partida livre' }).click();
    await button(page, 'Salvar').click();
    await expect(page.getByLabel('Vez de Ana')).toBeVisible();
    await expect(page.getByLabel(/^Tempo restante:/).filter({ visible: true })).toBeVisible();
  });
});
