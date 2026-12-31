import { test, expect } from './fixtures';
import {
  openHome,
  createSession,
  OFFLINE,
  openAppList,
  openMenuTab,
  openRules,
  undoMove,
} from './helpers';
import { openTablePreset, startTablePreset } from './mesa-helpers';

test.beforeEach(async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana', 'Bia', 'Caio']);
});
test('RF-21 · exemplo, preset, prévia, cancelamento e desfazer', async ({ page }) => {
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true });
  await openAppList(page, 'Presets');
  const example = page.getByRole('checkbox', { name: 'Fodinha 2', exact: true });
  await expect(example).not.toBeChecked();
  await example.click();
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(OFFLINE).click();
  await page.getByRole('radio', { name: 'Fodinha 2', exact: true }).click();
  await openRules(page);
  await expect(page.getByText('Componentes da mesa', { exact: true })).toBeVisible();
  await expect(button('Usar exemplo')).toHaveCount(0);
  await expect(page.getByLabel('Nome do jogo')).toHaveValue('Fodinha 2');
  await button('Começar partida').click();
  await button('Rodadas').click();
  await expect(page.getByRole('alert', { name: 'Rodadas' })).toContainText(
    'No fim de cada mão, toque em “Fechar rodada”.',
  );
  await page.getByRole('alert').getByRole('button', { name: 'Voltar' }).click();
  await button('Aumentar aposta de Ana').click();
  await button('Aumentar aposta de Ana').click();
  await button('Fechar rodada').click();
  await button('Aumentar vazas realizadas de Ana').click();
  await expect(page.getByText('Penalidade: −1 · Vidas: 5 → 4')).toBeVisible();
  await button('Cancelar').click();
  await expect(page.getByLabel('vidas de Ana: 5', { exact: true })).toBeVisible();
  await button('Fechar rodada').click();
  await page
    .getByRole('alert', { name: 'Fechar rodada?' })
    .getByRole('button', { name: 'Fechar rodada', exact: true })
    .click();
  await expect(page.getByLabel('vidas de Ana: 3', { exact: true })).toBeVisible();
  await button('Rodadas').click();
  await expect(page.getByText('Ana · Vidas 3 (-2)')).toBeVisible();
  await expect(
    page
      .getByText('Ana · Vidas 3 (-2)', { exact: true })
      .locator('..')
      .getByTestId('player-color-mark'),
  ).toBeVisible();
  await page.getByRole('alert').getByRole('button', { name: 'Voltar' }).click();
  await undoMove(page, 'Desfazer fim da rodada');
  await expect(page.getByLabel('aposta de Ana: 2', { exact: true })).toBeVisible();
  await button('Ajustes').click();
  await page.getByRole('checkbox', { name: 'Apuração automática' }).click();
  await button('Salvar').click();
  await button('Fechar rodada').click();
  await expect(page.getByLabel('vidas de Ana: 5', { exact: true })).toBeVisible();
  await expect(page.getByLabel('aposta de Ana: 0', { exact: true })).toBeVisible();
});
test('RF-21 · mesa sem placar, contador próprio e retomada', async ({ page }) => {
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true });
  await openTablePreset(page, 'Banco da turma');
  await page.getByRole('radio', { name: 'Sem turno', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Usar placar' }).click();
  await button('Adicionar componente').click();
  await page.getByLabel('Nome do componente').fill('Banco');
  await page.getByRole('radio', { name: 'Mesa', exact: true }).click();
  await page.getByLabel('Passo', { exact: true }).fill('3');
  await button('Adicionar à mesa').click();
  await startTablePreset(page, 'Banco da turma');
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
  await openTablePreset(page, 'Energia da turma');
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
  await startTablePreset(page, 'Energia da turma');
  for (const player of ['Ana', 'Bia', 'Caio']) await click('Aumentar previsão de ' + player);
  await click('Fechar rodada');
  await page
    .getByRole('alert', { name: 'Fechar rodada?' })
    .getByRole('button', { name: 'Fechar rodada', exact: true })
    .click();
  await expect(page.getByText('Todos foram eliminados na mesma rodada.')).toBeVisible();
  await click('Desfazer rodada');
  await expect(page.getByLabel('previsão de Ana: 1', { exact: true })).toBeVisible();
  await expect(page.getByLabel('energia de Ana: 1', { exact: true })).toBeVisible();
});

test('RF-21 · impede iniciar uma mesa sem nenhum recurso', async ({ page }) => {
  await openTablePreset(page, 'Mesa vazia');
  await page.getByRole('radio', { name: 'Sem turno', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Usar placar' }).click();
  await expect(page.getByText('Escolha pelo menos um componente.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Criar preset', exact: true })).toBeDisabled();
});
