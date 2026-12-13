import { expect, test } from './fixtures';

import { openHome } from './helpers';

test('tema escolhido na tela inicial vale para o app e fica salvo (RNF-11)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openHome(page);
  const title = page.getByText('Auxiliar de Jogos', { exact: true });
  await expect(page.getByRole('radio', { name: 'Automático' })).toBeChecked();
  await expect(title).toHaveCSS('color', 'rgb(0, 0, 0)');

  const note = page.getByText(/^\*[a-z]/);
  const initialNote = await note.innerText();
  await page.getByRole('radio', { name: 'Escuro' }).click();
  await expect(title).toHaveCSS('color', 'rgb(255, 255, 255)');

  await expect(note).toHaveText(initialNote);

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

test('tela inicial cabe e rola em celular pequeno, sem o título atrás dos botões', async ({
  page,
}) => {
  // Chrome no Android com barras visíveis: sobra pouca altura.
  await page.setViewportSize({ width: 360, height: 560 });
  await openHome(page);
  const title = await page.getByText('Auxiliar de Jogos', { exact: true }).boundingBox();
  const subtitle = page.getByText(
    'Sorteio de times, rolagem de dados, roleta e mais para sua mesa*',
  );
  const note = await page.getByText(/^\*[a-z]/).boundingBox();
  const subtitleBox = await subtitle.boundingBox();
  const newSession = await page.getByRole('button', { name: 'Nova sessão' }).boundingBox();
  expect(title!.y).toBeGreaterThanOrEqual(0);
  expect(subtitleBox!.y + subtitleBox!.height).toBeLessThanOrEqual(note!.y);
  expect(note!.y + note!.height).toBeLessThanOrEqual(newSession!.y);

  // O fim da tela (versão e Novidades) aparece rolando.
  const novidades = page.getByRole('button', { name: /Novidades da versão/ });
  await novidades.scrollIntoViewIfNeeded();
  await expect(novidades).toBeInViewport();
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
