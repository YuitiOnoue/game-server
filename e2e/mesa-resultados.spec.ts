import { expect, test } from './fixtures';
import { createSession, openHome } from './helpers';
import { openTablePreset, startTablePreset } from './mesa-helpers';

test('RF-21 · digita resultados assinados e valida os limites antes de fechar', async ({
  page,
}) => {
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana']);
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true }).click();
  await openTablePreset(page, 'Distância da turma');
  await click('Adicionar componente');
  await page.getByRole('radio', { name: 'Resultado', exact: true }).click();
  await page.getByLabel('Nome do componente').fill('Distância');
  await page.getByLabel('Mínimo', { exact: true }).fill('-9999');
  await page.getByLabel('Máximo', { exact: true }).fill('9999');
  await click('Adicionar à mesa');
  await startTablePreset(page, 'Distância da turma');
  await click('Fechar rodada');
  const result = page.getByRole('textbox', { name: 'distância de Ana', exact: true });
  const confirm = page
    .getByRole('alert', { name: 'Fechar rodada?' })
    .getByRole('button', { name: 'Fechar rodada', exact: true });
  await result.fill('-10000');
  await expect(confirm).toBeDisabled();
  await expect(page.getByText('Informe um número inteiro de -9999 a 9999.')).toBeVisible();
  await result.fill('-1000');
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await click('Rodadas');
  await expect(page.getByText('Ana · Distância -1000')).toBeVisible();
});
