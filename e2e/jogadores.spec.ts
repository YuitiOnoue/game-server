import { expect, test } from './fixtures';

import { createSession, openHome, openMenuTab, visibleText } from './helpers';

test.describe('Jogadores da sessão (RF-01.7)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Truco', ['Ana', 'Bruno']);
    await openMenuTab(page, 'Sessão');
    await page.getByText('Jogadores', { exact: true }).click();
    await expect(page.getByLabel('Nome do novo jogador')).toBeVisible();
  });

  test('adiciona, renomeia, reordena e remove refletindo no menu', async ({ page }) => {
    const input = page.getByLabel('Nome do novo jogador');
    await input.fill('Carla');
    await input.press('Enter');
    await expect(visibleText(page, 'Jogadores (3)')).toBeVisible();

    await input.fill('ana');
    await input.press('Enter');
    await expect(visibleText(page, 'Já existe um jogador com esse nome.')).toBeVisible();
    await input.fill('');

    await page.getByRole('button', { name: 'Bruno', exact: true }).click();
    const edit = page.getByLabel('Editar nome de Bruno');
    await edit.fill('Beto');
    await edit.press('Enter');
    await page.getByLabel('Mover Carla para cima').click();
    await page.getByLabel('Remover Ana').click();
    await expect(visibleText(page, 'Jogadores (2)')).toBeVisible();

    await page.goBack();
    await openMenuTab(page, 'Jogar');
    const chips = visibleText(page, /^(Carla|Beto)$/);
    await expect(chips).toHaveText(['Carla', 'Beto']);
    await expect(visibleText(page, 'Jogadores (2)')).toBeVisible();
  });

  test('não permite remover o último jogador e esconde "Sortear times" com 1', async ({ page }) => {
    await page.getByLabel('Remover Ana').click();
    await expect(page.getByLabel('Remover Bruno')).toBeDisabled();
    await expect(visibleText(page, 'A sessão precisa de pelo menos 1 jogador.')).toBeVisible();
    await page.goBack();
    await expect(visibleText(page, 'Trocar sessão')).toBeVisible();
    await expect(visibleText(page, 'Sortear times')).toHaveCount(0);
  });
});
