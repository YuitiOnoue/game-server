import { expect, test } from './fixtures';
import { createSession, OFFLINE, openAppList, openHome, openMenuTab, openRules } from './helpers';

test('RF-21.6: Fodinha 2 nasce escondido e exige duas pessoas', async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana']);
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const example = page.getByRole('radio', { name: /^Fodinha 2/ });
  await button(OFFLINE).click();
  await expect(example).toHaveCount(0);
  await openRules(page);
  await expect(page.getByText('Componentes da mesa', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Usar placar' })).toHaveCount(0);
  await page.getByRole('radio', { name: 'Truco', exact: true }).click();
  await openRules(page);
  await expect(page.getByText('Componentes da mesa', { exact: true })).toHaveCount(0);
  await page.goBack();

  await openAppList(page, 'Presets');
  const visible = page.getByRole('checkbox', { name: 'Fodinha 2', exact: true });
  await expect(visible).not.toBeChecked();
  await expect(button('Fodinha 2')).toBeVisible();
  await visible.click();
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(OFFLINE).click();
  await expect(example).toBeDisabled();
  await expect(example).toHaveAccessibleName(/Precisa de 2 jogadores/);
});
