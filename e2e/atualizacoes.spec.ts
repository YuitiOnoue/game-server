import { expect, test } from './fixtures';

test('Novidades oferece busca manual de atualizações (RF-15.8)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Novidades da versão/ }).click();
  await expect(page.getByRole('button', { name: 'Buscar atualizações' })).toBeVisible();
  await expect(page.getByText('Versão em uso:', { exact: false })).toBeVisible();
});
