import { test, expect } from './fixtures';
import { openHome, createSession, OFFLINE, openRules } from './helpers';

test.beforeEach(async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana', 'Bia', 'Caio']);
  await page.getByRole('button', { name: OFFLINE }).click();
  await openRules(page);
});
test('RF-21 · mesa sem placar, contador próprio e retomada', async ({ page }) => {
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true });
  await page.getByRole('radio', { name: 'Sem turno', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Usar placar' }).click();
  await button('Adicionar componente').click();
  await page.getByLabel('Nome do componente').fill('Banco');
  await page.getByRole('radio', { name: 'Mesa', exact: true }).click();
  await page.getByLabel('Passo', { exact: true }).fill('3');
  await button('Adicionar à mesa').click();
  await button('Começar partida').click();
  await button('Aumentar banco de Mesa').click();
  await expect(page.getByLabel('banco de Mesa: 3', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('banco de Mesa: 3', { exact: true })).toBeVisible();
});

test('RF-21 · monta do zero, elimina ao zerar e desfaz empate simultâneo', async ({ page }) => {
  const click = async (name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true }).click();
  const choice = (group: string, name: string) =>
    page
      .getByRole('radiogroup', { name: group, exact: true })
      .getByRole('radio', { name, exact: true })
      .click();
  await choice('Unidade do turno', 'Sem turno');
  await page.getByRole('checkbox', { name: 'Usar placar' }).click();
  for (const name of ['Energia', 'Previsão', 'Resultado real']) {
    await click('Adicionar componente');
    if (name === 'Resultado real') await choice('Tipo de componente', 'Resultado');
    await page.getByLabel('Nome do componente').fill(name);
    if (name === 'Energia') await page.getByLabel('Valor inicial', { exact: true }).fill('1');
    if (name === 'Previsão')
      await page.getByRole('checkbox', { name: 'Restaurar ao fechar rodada' }).click();
    await click('Adicionar à mesa');
  }
  await click('Descontar diferença');
  await choice('Comparar', 'Previsão');
  await choice('Com o resultado', 'Resultado real');
  await choice('Descontar de', 'Energia');
  await click('Salvar regra');
  await choice('Eliminar ao zerar', 'Energia');
  await click('Começar partida');
  for (const player of ['Ana', 'Bia', 'Caio']) await click('Aumentar previsão de ' + player);
  await click('Fechar rodada');
  await click('Confirmar resultados');
  await expect(page.getByText('Todos foram eliminados na mesma rodada.')).toBeVisible();
  await click('Desfazer rodada');
  await expect(page.getByLabel('previsão de Ana: 1', { exact: true })).toBeVisible();
  await expect(page.getByLabel('energia de Ana: 1', { exact: true })).toBeVisible();
});

test('RF-21 · impede iniciar uma mesa sem nenhum recurso', async ({ page }) => {
  await page.getByRole('radio', { name: 'Sem turno', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Dados e moeda', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Usar placar' }).click();
  await expect(page.getByText('Escolha pelo menos um componente.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Começar partida', exact: true })).toBeDisabled();
});
