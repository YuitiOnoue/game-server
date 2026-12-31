import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, OFFLINE, openAppList, openHome, openMenuTab, openRules } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
const text = (page: Page, name: string) =>
  page.getByText(name, { exact: true }).filter({ visible: true });
const mark = (page: Page, name: string) =>
  page
    .getByTestId('table-owner')
    .filter({ has: page.getByText(name, { exact: true }) })
    .getByTestId('player-color-mark');

async function newPreset(page: Page, name: string) {
  await openAppList(page, 'Presets');
  await button(page, 'Novo preset').click();
  await page.getByLabel('Nome do jogo').fill(name);
  await openRules(page);
}

async function choosePreset(page: Page, name: string) {
  await button(page, 'Criar preset').click();
  await expect(button(page, name)).toBeVisible();
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name, exact: true }).click();
}

for (const colorScheme of ['light', 'dark'] as const) {
  test(`RF-21.4: cores e Rodadas sem placar (${colorScheme})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 320, height: 740 });
    await openHome(page);
    await createSession(page, 'Mesa', ['Ana', 'Bia', 'Caio', 'Duda']);
    const blue = colorScheme === 'light' ? 'rgb(37, 125, 224)' : 'rgb(51, 140, 237)';
    const green = colorScheme === 'light' ? 'rgb(0, 184, 148)' : 'rgb(0, 168, 136)';
    // Um preset com componentes, independente da migração da issue #442.
    const title = 'Baralho'.repeat(5) + ' jogo';
    await newPreset(page, title);
    await button(page, 'Usar exemplo').click();
    await button(page, 'Usar Fodinha').click();
    await page
      .getByRole('radiogroup', { name: 'Eliminar ao zerar' })
      .getByRole('radio', { name: 'Vidas', exact: true })
      .click();
    await choosePreset(page, title);
    await button(page, 'Começar partida').click();

    const heading = page.getByRole('heading', { name: title, exact: true });
    const rounds = button(page, 'Rodadas');
    await expect(heading).toBeVisible();
    await expect(rounds).toBeVisible();
    const headBox = (await heading.boundingBox())!;
    const undoBox = (await button(page, 'Desfazer').boundingBox())!;
    expect(headBox.x + headBox.width).toBeLessThanOrEqual(undoBox.x);
    await expect(heading).toHaveCSS('text-overflow', 'ellipsis');
    expect(headBox.x + headBox.width).toBeLessThanOrEqual(320);
    await rounds.click();
    const history = page.getByRole('alert', { name: 'Rodadas' });
    await expect(history).toContainText('No fim de cada mão, toque em “Fechar rodada”.');
    await history.getByRole('button', { name: 'Voltar', exact: true }).click();

    await expect(mark(page, 'Ana')).toHaveCSS('background-color', blue);
    await expect(mark(page, 'Caio')).toHaveCSS('background-color', green);
    await expect(page.getByLabel('vidas de Ana: 5', { exact: true })).toBeVisible();
    for (let i = 0; i < 5; i++) await button(page, 'Aumentar aposta de Ana').click();
    await button(page, 'Fechar rodada').click();
    await page
      .getByRole('alert', { name: 'Fechar rodada?' })
      .getByRole('button', { name: 'Fechar rodada', exact: true })
      .click();
    await expect(mark(page, 'Ana · Eliminado')).toHaveCSS('background-color', blue);
    await rounds.click();
    const ana = history.getByText('Ana · Vidas 0 (-5)', { exact: true });
    const anaMark = ana.locator('..').getByTestId('player-color-mark');
    await expect(anaMark).toHaveCSS('background-color', blue);
    const eliminated = history.getByTestId('table-round-eliminated');
    await expect(eliminated).toContainText('Eliminados ·');
    await expect(eliminated).toContainText('Ana');
    const dot = eliminated.getByTestId('inline-player-color-mark');
    await expect(dot).toHaveCount(1);
    await expect(dot).toHaveCSS('color', blue);
    await history.getByRole('button', { name: 'Voltar', exact: true }).click();

    await page.goBack();
    await openMenuTab(page, 'Sessão');
    await button(page, 'Jogadores').click();
    await page.getByLabel('Remover Caio').click();
    await page
      .getByRole('alert', { name: 'Remover Caio?' })
      .getByRole('button', { name: 'Remover', exact: true })
      .click();
    await expect(text(page, 'Jogadores (3)')).toBeVisible();
    await page.goBack();
    await openMenuTab(page, 'Jogar');
    await button(page, 'Continuar ' + title).click();
    await rounds.click();
    const caio = history.getByText(/^Caio · Vidas 5(?: \(0\))?$/);
    const caioMark = caio.locator('..').getByTestId('player-color-mark');
    await expect(caioMark).toHaveCSS('background-color', green);
    await history.getByRole('button', { name: 'Voltar', exact: true }).click();

    await button(page, 'Encerrar partida').click();
    await button(page, 'Encerrar sem vencedor').click();
    await expect(rounds).toBeVisible();
    await rounds.click();
    await expect(history).toContainText('Rodada 1');
  });
}

test('RF-21.4: placar por time mantém cores e Rodadas no cartão', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ colorScheme: 'light' });
  await openHome(page);
  await createSession(page, 'Mesa de cartas', ['Ana', 'Bia', 'Caio', 'Duda']);
  await newPreset(page, 'Mesa mista');
  await page.getByRole('radio', { name: 'Sem turno', exact: true }).click();
  await page.getByRole('radio', { name: 'Por time', exact: true }).click();
  const fichas = ['Fichas', 'Jogador'];
  const bonus = ['Bônus', 'Time'];
  const banco = ['Banco', 'Mesa'];
  const components = [fichas, bonus, banco];
  for (const [name, scope] of components) {
    await button(page, 'Adicionar componente').click();
    await page.getByLabel('Nome do componente').fill(name);
    await page
      .getByRole('radiogroup', { name: 'Controlar por' })
      .getByRole('radio', { name: scope, exact: true })
      .click();
    await button(page, 'Adicionar à mesa').click();
  }
  await choosePreset(page, 'Mesa mista');
  await button(page, 'Sortear times').click();
  await button(page, 'Sortear').click();
  await button(page, 'Voltar para Partida offline').click();
  await button(page, 'Começar partida').click();
  await expect(button(page, 'Ver evolução do placar')).toBeVisible();
  await expect(mark(page, 'Ana')).toHaveCSS('background-color', 'rgb(37, 125, 224)');
  await expect(mark(page, 'Time 1')).toHaveCSS('background-color', 'rgb(37, 125, 224)');
  await expect(mark(page, 'Mesa')).toHaveCount(0);
  await button(page, 'Fechar rodada').click();
  await button(page, 'Rodadas').click();
  const history = page.getByRole('alert', { name: 'Rodadas' });
  const ana = history.getByText(/^Ana · Fichas/);
  const team = history.getByText(/^Time 1 · Bônus/);
  const table = history.getByText(/^Mesa · Banco/);
  const anaMark = ana.locator('..').getByTestId('player-color-mark');
  const teamMark = team.locator('..').getByTestId('player-color-mark');
  const tableMark = table.locator('..').getByTestId('player-color-mark');
  await expect(anaMark).toHaveCSS('background-color', 'rgb(37, 125, 224)');
  await expect(teamMark).toHaveCSS('background-color', 'rgb(37, 125, 224)');
  await expect(tableMark).toHaveCount(0);
});

test('RF-10.4: título da partida com e sem nome', async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana', 'Bia']);
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Copas', exact: true }).click();
  await button(page, 'Começar partida').click();
  await expect(page.getByRole('heading', { name: 'Copas', exact: true })).toBeVisible();
  await page.goBack();
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Partida livre', exact: true }).click();
  await button(page, 'Começar partida').click();
  await expect(page.getByRole('heading', { name: 'Partida', exact: true })).toBeVisible();
});
