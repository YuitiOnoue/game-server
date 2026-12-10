import { expect, test } from './fixtures';

import appConfig from '../app.json';
import { createSession, openHome, visibleText } from './helpers';

test('mostra a versão e abre as Novidades ao tocar; não abre sozinha na primeira vez (RNF-09, RNF-10)', async ({
  page,
}) => {
  await openHome(page);
  // O rodapé mostra a versão (RNF-09); na prévia web não há número de build.
  await expect(page.getByText(`v${appConfig.expo.version}`, { exact: true })).toBeVisible();
  // Primeira instalação: a tela Novidades não abre sozinha.
  await expect(page.getByRole('button', { name: 'Nova sessão' })).toBeVisible();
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
