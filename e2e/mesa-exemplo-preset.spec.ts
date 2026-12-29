import { expect, test } from './fixtures';
import { createSession, OFFLINE, openHome, openRules } from './helpers';

test('RF-21 · salvar o exemplo com uma pessoa mantém a mesa e o aviso', async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana']);
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true });
  await button(OFFLINE).click();
  await openRules(page);
  await button('Usar exemplo').click();
  await button('Usar Fodinha').click();
  await button('Salvar como preset').click();
  await page.getByLabel('Nome do preset').fill('Baralho da turma');
  await button('Criar preset').click();
  await expect(page.getByRole('radio', { name: /^Baralho da turma/ })).toBeDisabled();
  await expect(page.getByRole('radio', { name: 'Partida livre', exact: true })).toBeChecked();
  await expect(page.getByText('Precisa de 2 jogadores.', { exact: true })).toBeVisible();
  await expect(page.getByText(/Preset "Baralho da turma" salvo/)).toBeVisible();
  await expect(button('Começar partida')).toBeDisabled();
});
