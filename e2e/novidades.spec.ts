import { expect, test } from './fixtures';

import appConfig from '../app.json';
import { createSession, openHome, visibleText } from './helpers';

test('tocar na versão abre as Novidades; não abre sozinha na primeira vez (RNF-10)', async ({
  page,
}) => {
  await openHome(page);
  // Primeira instalação: a tela Novidades não abre sozinha.
  await expect(page.getByRole('button', { name: 'Iniciar sessão' })).toBeVisible();
  await expect(page.getByText('Novo', { exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: /^Novidades da versão/ }).click();
  await expect(visibleText(page, `v${appConfig.expo.version}`).first()).toBeVisible();
  await expect(visibleText(page, 'v0.5.0')).toBeVisible();
  await expect(visibleText(page, 'Novo jogo: Fodinha, com vidas e apostas.')).toBeVisible();

  // Depois de usar o app, abrir de novo a mesma versão não mostra as Novidades.
  await page.goto('/');
  await createSession(page, 'Noite', ['Ana']);
  await openHome(page);
  await expect(page.getByRole('button', { name: /^Novidades da versão/ })).toBeVisible();
  await expect(visibleText(page, 'Novo jogo: Fodinha, com vidas e apostas.')).toHaveCount(0);
});
