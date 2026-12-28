import { test, expect } from './fixtures';
import { openHome, createSession, OFFLINE, openRules } from './helpers';

test.beforeEach(async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana', 'Bia', 'Caio']);
  await page.getByRole('button', { name: OFFLINE }).click();
  await openRules(page);
});
test('RF-21 · mesa sem placar, contador próprio e retomada', async ({ page }) => {
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true });
  await page.getByRole('radio', { name: 'Sem turno', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Usar placar' }).click();
  await button('Adicionar componente').click();
  await page.getByLabel('Nome do componente').fill('Banco');
  await page.getByRole('radio', { name: 'Mesa', exact: true }).click();
  await page.getByLabel('Passo', { exact: true }).fill('3');
  await button('Adicionar à mesa').click();
  await button('Começar partida').click();
  await button('Aumentar banco de Mesa').click();
  await expect(page.getByLabel('banco de Mesa: 3', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('banco de Mesa: 3', { exact: true })).toBeVisible();
});

test('RF-21 · impede iniciar uma mesa sem nenhum recurso', async ({ page }) => {
  await page.getByRole('radio', { name: 'Sem turno', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Dados e moeda', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Usar placar' }).click();
  await expect(page.getByText('Escolha pelo menos um componente.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Começar partida', exact: true })).toBeDisabled();
});
