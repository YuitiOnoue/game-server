import { expect, test } from './fixtures';
import { createSession, OFFLINE, openHome, openRules } from './helpers';

test('RF-21 · contador que começa em zero pode decidir a vitória e fica indisponível para eliminação', async ({
  page,
}) => {
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana']);
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true }).click();
  await click(OFFLINE);
  await openRules(page);
  await page.getByRole('checkbox', { name: 'Usar placar' }).click();
  await click('Adicionar componente');
  await page.getByLabel('Nome do componente').fill('Energia');
  await click('Adicionar à mesa');
  const victory = page.getByRole('radiogroup', { name: 'Maior valor vence' });
  await expect(victory.getByRole('radio', { name: 'Energia' })).toBeEnabled();
  const elimination = page.getByRole('radiogroup', { name: 'Eliminar ao zerar' });
  await expect(
    elimination.getByRole('radio', { name: /Energia.*começar acima de zero/ }),
  ).toBeDisabled();
});
