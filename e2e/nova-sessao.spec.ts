import { expect, test } from '@playwright/test';

import { openHome } from './helpers';

test.describe('Nova sessão (RF-01.1, RF-01.2, RF-01.9, RF-01.10)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await page.getByText('Iniciar sessão').click();
    await expect(page.getByLabel('Nome do novo jogador')).toBeVisible();
  });

  test('exige pelo menos 1 jogador para começar', async ({ page }) => {
    const start = page.getByRole('button', { name: 'Começar sessão' });
    await expect(start).toBeDisabled();
    const input = page.getByLabel('Nome do novo jogador');
    await input.fill('Ana');
    await input.press('Enter');
    await expect(start).toBeEnabled();
  });

  test('recusa nome repetido ignorando maiúsculas, acentos e espaços', async ({ page }) => {
    const input = page.getByLabel('Nome do novo jogador');
    await input.fill('José');
    await input.press('Enter');
    await input.fill('  jose ');
    await input.press('Enter');
    await expect(page.getByText('Já existe um jogador com esse nome.')).toBeVisible();
    await expect(page.getByText('Jogadores (1)')).toBeVisible();
  });

  test('edita, reordena e remove jogadores e salva a sessão', async ({ page }) => {
    await page.getByLabel('Nome da sessão').fill('Noite de Truco');
    const input = page.getByLabel('Nome do novo jogador');
    for (const name of ['Ana', 'Bruno', 'Carla']) {
      await input.fill(name);
      await input.press('Enter');
    }

    await page.getByLabel('Mover Carla para cima').click();
    await page.getByText('Bruno', { exact: true }).click();
    const edit = page.getByLabel('Editar nome de Bruno');
    await edit.fill('Bruno M');
    await edit.press('Enter');
    await page.getByLabel('Remover Ana').click();

    await page.getByRole('button', { name: 'Começar sessão' }).click();
    await expect(page.getByText('Noite de Truco')).toBeVisible();
    await expect(page.getByText('Jogadores (2)')).toBeVisible();
    await expect(page.getByText('Carla')).toBeVisible();
    await expect(page.getByText('Bruno M')).toBeVisible();

    // Persistência: recarregar mantém os dados (RF-01.6).
    await page.reload();
    await expect(page.getByText('Bruno M')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('Ana', { exact: true })).toHaveCount(0);
  });

  test('usa data e hora como nome quando vazio', async ({ page }) => {
    const input = page.getByLabel('Nome do novo jogador');
    await input.fill('Ana');
    await input.press('Enter');
    await page.getByRole('button', { name: 'Começar sessão' }).click();
    await expect(page.getByText(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/)).toBeVisible();
  });
});
