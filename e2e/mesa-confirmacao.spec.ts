import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, OFFLINE, openAppList, openHome, openMenuTab, openRules } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

async function examplePreset(page: Page, name: string) {
  await openAppList(page, 'Presets');
  await button(page, 'Novo preset').click();
  await page.getByLabel('Nome do jogo', { exact: true }).fill(name);
  await openRules(page);
  await button(page, 'Usar exemplo').click();
  await button(page, 'Usar Fodinha').click();
}

async function choosePreset(page: Page, name: string) {
  await button(page, 'Criar preset').click();
  await expect(button(page, name)).toBeVisible();
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name, exact: true }).click();
}

test('RF-21.3, RF-21.4: prévia ao vivo e rolagem da apuração com oito jogadores em 320 px', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 320, height: 740 });
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana', 'Bia', 'Caio', 'Duda', 'Eva', 'Fábio', 'Gabi', 'Hugo']);
  await examplePreset(page, 'Mesa de cartas');
  await choosePreset(page, 'Mesa de cartas');
  await button(page, 'Começar partida').click();
  await button(page, 'Fechar rodada').click();

  const dialog = page.getByRole('alert', { name: 'Fechar rodada?' });
  const cards = dialog.getByTestId('round-result-card');
  const ana = cards.filter({ has: page.getByText('Ana', { exact: true }) });
  const confirm = dialog.getByRole('button', { name: 'Fechar rodada', exact: true });
  const cancel = dialog.getByRole('button', { name: 'Cancelar', exact: true });
  const input = ana.getByRole('textbox', { name: 'vazas realizadas de Ana' });
  await expect(cards).toHaveCount(8);
  await expect(ana.getByTestId('player-color-mark')).toHaveCSS(
    'background-color',
    'rgb(37, 125, 224)',
  );
  await expect(ana.getByText('Aposta: 0', { exact: true })).toBeVisible();
  const zeroPenalty = ana.getByText('Penalidade: 0 · Vidas: 5 → 5');
  await expect(zeroPenalty).toHaveCSS('color', 'rgb(16, 35, 61)');
  await ana.getByRole('button', { name: 'Aumentar vazas realizadas de Ana' }).click();
  await expect(input).toHaveValue('1');
  const penalty = ana.getByText('Penalidade: −1 · Vidas: 5 → 4');
  await expect(penalty).toHaveCSS('color', 'rgb(196, 38, 45)');
  await input.fill('100');
  await expect(confirm).toBeDisabled();
  await expect(ana.getByText('Informe um número inteiro de 0 a 99.')).toBeVisible();
  await input.fill('1');
  await expect(confirm).toBeEnabled();

  const last = dialog.getByRole('textbox', { name: 'vazas realizadas de Hugo' });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
  const lastBox = (await last.boundingBox())!;
  expect(lastBox.x).toBeGreaterThanOrEqual(0);
  expect(lastBox.x + lastBox.width).toBeLessThanOrEqual(320);
  await last.fill('2');
  await cancel.scrollIntoViewIfNeeded();
  await expect(cancel).toBeInViewport();
  await cancel.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel('vidas de Ana: 5', { exact: true })).toBeVisible();

  await button(page, 'Fechar rodada').click();
  await expect(input).toHaveValue('0');
  await expect(last).toHaveValue('0');
  await input.fill('1');
  await confirm.scrollIntoViewIfNeeded();
  await expect(confirm).toBeInViewport();
  await confirm.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByLabel('vidas de Ana: 4', { exact: true })).toBeVisible();
});

test('RF-21.3: apuração manual conserva resultados de jogador, time e mesa', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ colorScheme: 'dark' });
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana', 'Bia', 'Caio', 'Duda']);
  await examplePreset(page, 'Mesa mista');
  for (const [name, scope] of [
    ['Distância', 'Jogador'],
    ['Resultado coletivo', 'Time'],
    ['Saldo', 'Mesa'],
  ]) {
    await button(page, 'Adicionar componente').click();
    await page.getByRole('radio', { name: 'Resultado', exact: true }).click();
    await page.getByLabel('Nome do componente').fill(name);
    await page
      .getByRole('radiogroup', { name: 'Controlar por' })
      .getByRole('radio', { name: scope, exact: true })
      .click();
    await page.getByLabel('Mínimo', { exact: true }).fill('-9999');
    await page.getByLabel('Máximo', { exact: true }).fill('9999');
    await button(page, 'Adicionar à mesa').click();
  }
  await choosePreset(page, 'Mesa mista');
  await button(page, 'Sortear times').click();
  await button(page, 'Sortear').click();
  await button(page, 'Voltar para Partida offline').click();
  await button(page, 'Começar partida').click();
  await button(page, 'Fechar rodada').click();
  const dialog = page.getByRole('alert', { name: 'Fechar rodada?' });
  const cards = dialog.getByTestId('round-result-card');
  const ana = cards.filter({ has: page.getByText('Ana', { exact: true }) });
  const team = cards.filter({ has: page.getByText('Time 1', { exact: true }) });
  const mesa = cards.filter({ has: page.getByText('Mesa', { exact: true }) });
  await expect(ana.getByRole('textbox')).toHaveCount(2);
  await expect(ana.getByText('Penalidade: 0 · Vidas: 5 → 5')).toBeVisible();
  await expect(team.getByTestId('player-color-mark')).toHaveCSS(
    'background-color',
    'rgb(51, 140, 237)',
  );
  await expect(mesa.getByTestId('player-color-mark')).toHaveCount(0);
  await expect(team.getByText(/Penalidade:/)).toHaveCount(0);
  await expect(mesa.getByText(/Penalidade:/)).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Cancelar' }).click();

  await button(page, 'Ajustes').click();
  await page.getByRole('checkbox', { name: 'Apuração automática' }).click();
  await button(page, 'Salvar').click();
  await button(page, 'Fechar rodada').click();
  await expect(dialog.getByText(/Penalidade:/)).toHaveCount(0);
  await expect(ana.getByRole('textbox', { name: 'vazas realizadas de Ana' })).toHaveCount(0);
  await ana.getByRole('textbox', { name: 'distância de Ana' }).fill('-9999');
  await team.getByRole('textbox', { name: 'resultado coletivo de Time 1' }).fill('9999');
  await mesa.getByRole('textbox', { name: 'saldo de Mesa' }).fill('10000');
  const confirm = dialog.getByRole('button', { name: 'Fechar rodada', exact: true });
  await expect(confirm).toBeDisabled();
  await mesa.getByRole('textbox', { name: 'saldo de Mesa' }).fill('9999');
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(dialog).toHaveCount(0);
  await button(page, 'Rodadas').click();
  await expect(page.getByText('Ana · Distância -9999', { exact: true })).toBeVisible();
  await expect(page.getByText('Time 1 · Resultado coletivo 9999', { exact: true })).toBeVisible();
  await expect(page.getByText('Mesa · Saldo 9999', { exact: true })).toBeVisible();
});
