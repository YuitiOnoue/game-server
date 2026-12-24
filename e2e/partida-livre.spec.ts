import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, createSession, openAppList, openHome, openRules, visibleText } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
const summary = (page: Page, text: string) =>
  page.getByText(text, { exact: true }).filter({ visible: true });
const DEFAULT = 'Por jogador · maior vence · fim manual';

/** RF-10.16: resumo das regras, ajustes recolhidos e a última configuração da sessão. */
test.describe('resumo das regras (RF-10.16)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Noite', ['Ana', 'Bruno']);
  });

  test('a Partida livre abre com as regras da última e volta às regras padrão', async ({
    page,
  }) => {
    await button(page, OFFLINE).click();
    await expect(summary(page, DEFAULT)).toBeVisible();
    await expect(visibleText(page, 'Atalhos: Dados e moeda')).toBeVisible();
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await expect(button(page, 'Voltar às regras padrão')).toHaveCount(0);

    await openRules(page);
    await page.getByRole('checkbox', { name: 'Usar timer por turno' }).click();
    await page.getByRole('radio', { name: 'Sortear' }).click();
    await page.getByLabel('Nome do jogo').fill('Uno');
    // Ajustar sem começar não conta.
    await page.goBack();
    await button(page, OFFLINE).click();
    await expect(summary(page, DEFAULT)).toBeVisible();

    await openRules(page);
    await page.getByRole('checkbox', { name: 'Usar timer por turno' }).click();
    await page.getByRole('radio', { name: 'Sortear' }).click();
    await page.getByLabel('Nome do jogo').fill('Uno');
    await button(page, 'Recolher regras').click();
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await button(page, 'Começar partida').click();
    await expect(page.getByLabel('Tempo restante: 1:00').filter({ visible: true })).toBeVisible();
    await page.goBack();

    await button(page, OFFLINE).click();
    await expect(summary(page, `${DEFAULT} · timer de 1 min`)).toBeVisible();
    await expect(visibleText(page, 'Iguais às da última Partida livre.')).toBeVisible();
    // O nome fica em branco, para os pontos não irem para o ranking do jogo errado.
    await expect(page.getByLabel('Nome do jogo')).toHaveValue('');

    // Passar por um preset não troca as regras da Partida livre.
    await page.getByRole('radio', { name: 'Copas' }).click();
    await expect(summary(page, 'Por jogador · menor vence · até 100 pontos')).toBeVisible();
    await expect(button(page, 'Voltar às regras padrão')).toHaveCount(0);
    await page.getByRole('radio', { name: 'Partida livre' }).click();
    await openRules(page);
    await expect(page.getByRole('radio', { name: 'Sortear' })).toBeChecked();

    await button(page, 'Voltar às regras padrão').click();
    await expect(summary(page, DEFAULT)).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Ordem da lista' })).toBeChecked();
    await expect(button(page, 'Voltar às regras padrão')).toHaveCount(0);
  });

  test('uma meta inválida deixa as regras abertas', async ({ page }) => {
    await button(page, OFFLINE).click();
    await openRules(page);
    await page.getByRole('radio', { name: 'Ao atingir pontos' }).click();
    const target = page.getByLabel('Pontos para acabar');
    await target.fill('');
    await expect(button(page, 'Recolher regras')).toBeDisabled();
    await expect(button(page, 'Começar partida')).toBeDisabled();
    await target.fill('30');
    await expect(summary(page, 'Por jogador · maior vence · até 30 pontos')).toBeVisible();
    await button(page, 'Recolher regras').click();
    await expect(target).toHaveCount(0);
  });

  test('o editor de presets mostra o mesmo resumo', async ({ page }) => {
    await openAppList(page, 'Presets');
    await button(page, 'Tranca').click();
    await expect(summary(page, 'Por time · maior vence · até 3000 pontos')).toBeVisible();
    await expect(visibleText(page, 'Pesos do ranking')).toBeVisible();
    await expect(visibleText(page, 'De quem é a vez')).toHaveCount(0);
    await openRules(page);
    await page.getByLabel('Pontos para acabar').fill('1500');
    await button(page, 'Salvar').click();
    await button(page, 'Tranca').click();
    await expect(summary(page, 'Por time · maior vence · até 1500 pontos')).toBeVisible();
  });
});
