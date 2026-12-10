import { expect, test } from './fixtures';

import { createSession, leaveSession, openHome } from './helpers';

/**
 * Versão web, uma aba por vez (RF-15.12): a segunda aba do app oferece "Usar aqui", a primeira
 * fica pausada e pode pegar a vez de volta, sem perder os dados.
 */
test('segunda aba usa o app com "Usar aqui" e a primeira fica pausada (RF-15.12)', async ({
  page,
  context,
}) => {
  await openHome(page);
  await createSession(page, 'Mesa da sala', ['Ana']);
  await leaveSession(page);

  const second = await context.newPage();
  await second.goto('/');
  await expect(second.getByText('O app está aberto em outra aba')).toBeVisible({
    timeout: 60_000,
  });

  await second.getByRole('button', { name: 'Usar aqui' }).click();
  await expect(second.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText('O app foi aberto em outra aba')).toBeVisible({ timeout: 60_000 });

  // A aba nova enxerga e grava os dados.
  await second.goto('/sessoes');
  await expect(second.getByText('Mesa da sala')).toBeVisible();

  // A primeira aba pega a vez de volta.
  await page.getByRole('button', { name: 'Usar aqui' }).click();
  await expect(page.getByText('Nova sessão')).toBeVisible({ timeout: 60_000 });
  await expect(second.getByText('O app foi aberto em outra aba')).toBeVisible({
    timeout: 60_000,
  });
  await createSession(page, 'Mesa da cozinha', ['Bia']);

  // Recarregar a aba que está com o app não mostra "aberto em outra aba".
  await page.reload();
  await expect(page.getByText('Mesa da cozinha')).toBeVisible({ timeout: 60_000 });
});
