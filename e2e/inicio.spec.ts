import { expect, test } from './fixtures';

import appConfig from '../app.json';
import { openHome } from './helpers';

test('tela inicial mostra a versão do app (RNF-09)', async ({ page }) => {
  await openHome(page);
  // Na prévia web não há número de build: aparece só a versão do app.json.
  await expect(page.getByText(`v${appConfig.expo.version}`, { exact: true })).toBeVisible();
});

test('tema escolhido na tela inicial vale para o app e fica salvo (RNF-11)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openHome(page);
  const title = page.getByText('Auxiliar de Jogos', { exact: true });
  await expect(page.getByRole('radio', { name: 'Automático' })).toBeChecked();
  await expect(title).toHaveCSS('color', 'rgb(0, 0, 0)');

  await page.getByRole('radio', { name: 'Escuro' }).click();
  await expect(title).toHaveCSS('color', 'rgb(255, 255, 255)');

  // Continua escuro depois de reabrir, mesmo com o aparelho no modo claro.
  await openHome(page);
  await expect(page.getByRole('radio', { name: 'Escuro' })).toBeChecked();
  await expect(title).toHaveCSS('color', 'rgb(255, 255, 255)');

  // Automático volta a seguir o aparelho.
  await page.getByRole('radio', { name: 'Automático' }).click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(title).toHaveCSS('color', 'rgb(255, 255, 255)');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(title).toHaveCSS('color', 'rgb(0, 0, 0)');
});

test.describe('aparelho no modo escuro desde o início', () => {
  test.use({ colorScheme: 'dark' });

  test('abre escuro sem aviso de hidratação no console (RNF-11)', async ({ page }) => {
    // O HTML do servidor de desenvolvimento sai no tema claro; a fixture falha se a
    // hidratação reclamar da diferença ("A tree hydrated but some attributes…").
    await openHome(page);
    const title = page.getByText('Auxiliar de Jogos', { exact: true });
    await expect(title).toHaveCSS('color', 'rgb(255, 255, 255)');
  });
});
