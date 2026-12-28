import { test, expect } from './fixtures';
import { openHome, createSession, OFFLINE, openRules } from './helpers';

test.beforeEach(async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana', 'Bia', 'Caio']);
  await page.getByRole('button', { name: OFFLINE }).click();
  await openRules(page);
});
test('RF-21 · impede iniciar uma mesa sem nenhum recurso', async ({ page }) => {
  await page.getByRole('radio', { name: 'Sem turno', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Dados e moeda', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Usar placar' }).click();
  await expect(page.getByText('Escolha pelo menos um componente.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Começar partida', exact: true })).toBeDisabled();
});
