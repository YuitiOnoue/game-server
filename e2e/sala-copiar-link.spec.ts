import { expect, test } from './fixtures';

import { createSession, openHome, openMenuTab, visibleText } from './helpers';

/** Tocar no link de convite copia o link da sala (RF-14.2). */
test.skip(
  ({ browserName }) => browserName !== 'chromium',
  'A fixture concede clipboard-read e clipboard-write, permissões disponíveis no Chromium.',
);

test('tocar no link da sala copia o convite', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openHome(page);
  await createSession(page, 'Online', ['Ana', 'Bia']);
  await openMenuTab(page, 'Sessão');
  await page.getByRole('button', { name: 'Sala online', exact: true }).click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await page.getByRole('button', { name: 'Abrir sala' }).click();

  const codigoTexto = visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/);
  await expect(codigoTexto).toBeVisible();
  const codigo = (await codigoTexto.textContent()) as string;
  await expect(visibleText(page, 'Toque no link para copiar.')).toBeVisible();

  await page.getByRole('button', { name: /^Copiar o link: / }).click();
  await expect(visibleText(page, 'Link copiado')).toBeVisible();
  const copiado = await page.evaluate(() => navigator.clipboard.readText());
  expect(copiado).toMatch(new RegExp(`^https?://.+/s/${codigo}$`));

  // O aviso some sozinho.
  await expect(visibleText(page, 'Toque no link para copiar.')).toBeVisible({ timeout: 6000 });

  await page.getByRole('button', { name: 'Fechar sala' }).click();
  await page.getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Abrir sala' })).toBeVisible();
});
