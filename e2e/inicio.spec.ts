import { expect, test } from './fixtures';

import { openAppSettings, openHome } from './helpers';

test('tema escolhido nos Ajustes vale para o app e fica salvo (RNF-11)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openHome(page);
  const title = page.getByText('Auxiliar de Jogos', { exact: true });
  await expect(page.getByRole('radio', { name: 'Automático' })).toHaveCount(0);
  await expect(title).toHaveCSS('color', 'rgb(16, 35, 61)');

  const note = page.getByText(/^\*[a-z]/);
  const initialNote = await note.innerText();
  await openAppSettings(page);
  await expect(page.getByRole('radio', { name: 'Automático' })).toBeChecked();
  await page.getByRole('radio', { name: 'Escuro' }).click();
  await page.goBack();
  await expect(title).toHaveCSS('color', 'rgb(255, 255, 255)');

  await expect(note).toHaveText(initialNote);

  // Continua escuro depois de reabrir, mesmo com o aparelho no modo claro.
  await openHome(page);
  await expect(title).toHaveCSS('color', 'rgb(255, 255, 255)');
  await openAppSettings(page);
  await expect(page.getByRole('radio', { name: 'Escuro' })).toBeChecked();

  // Automático volta a seguir o aparelho.
  await page.getByRole('radio', { name: 'Automático' }).click();
  await page.goBack();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(title).toHaveCSS('color', 'rgb(255, 255, 255)');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(title).toHaveCSS('color', 'rgb(16, 35, 61)');
});

test('tela inicial cabe e rola em celular pequeno, sem o título atrás dos botões', async ({
  page,
}) => {
  // Chrome no Android com barras visíveis: sobra pouca altura.
  await page.setViewportSize({ width: 360, height: 560 });
  await openHome(page);
  const title = await page.getByText('Auxiliar de Jogos', { exact: true }).boundingBox();
  const subtitle = page.getByText('Times, dados, roleta e jogos pra sua mesa*');
  const note = await page.getByText(/^\*[a-z]/).boundingBox();
  const subtitleBox = await subtitle.boundingBox();
  const newSession = await page.getByRole('button', { name: 'Nova sessão' }).boundingBox();
  expect(title!.y).toBeGreaterThanOrEqual(0);
  expect(subtitleBox!.y + subtitleBox!.height).toBeLessThanOrEqual(note!.y);
  expect(note!.y + note!.height).toBeLessThanOrEqual(newSession!.y);

  // Nesta altura não sobra lugar para o dado e as fichas; em tela normal, eles aparecem.
  await expect(page.getByTestId('home-pieces')).toHaveCount(0);
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(page.getByTestId('home-pieces')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Nova sessão' })).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 360, height: 560 });

  // O fim da tela (versão e Novidades) aparece rolando.
  const novidades = page.getByRole('button', { name: /Novidades da versão/ });
  await novidades.scrollIntoViewIfNeeded();
  await expect(novidades).toBeInViewport();
});

test.describe('aparelho no modo escuro desde o início', () => {
  test.use({ colorScheme: 'dark' });

  test('abre escuro sem erro no console (RNF-11)', async ({ page }) => {
    await openHome(page);
    const title = page.getByText('Auxiliar de Jogos', { exact: true });
    await expect(title).toHaveCSS('color', 'rgb(255, 255, 255)');
  });
});
