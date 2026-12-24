import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import {
  OFFLINE,
  createSession,
  leaveSession,
  openHome,
  openMenuTab,
  visibleText,
} from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

test.describe('Perfis de jogador (RF-18)', () => {
  test('quem já jogou entra com um toque na nova sessão e em Jogadores', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Primeira', ['Ana', 'Bruno', 'Érica']);
    await leaveSession(page);

    await page.getByText('Nova sessão').click();
    await button(page, 'Adicionar Ana').click();
    await expect(visibleText(page, 'Jogadores (1)')).toBeVisible();
    await expect(button(page, 'Adicionar Ana')).toHaveCount(0);
    // Digitar filtra, sem diferenciar acentos.
    await page.getByLabel('Nome do novo jogador').fill('eri');
    await expect(button(page, 'Adicionar Bruno')).toHaveCount(0);
    await button(page, 'Adicionar Érica').click();
    await expect(page.getByLabel('Nome do novo jogador')).toHaveValue('');
    await button(page, 'Começar sessão').click();

    await openMenuTab(page, 'Sessão');
    await button(page, 'Jogadores').click();
    await button(page, 'Adicionar Bruno').click();
    await expect(visibleText(page, 'Jogadores (3)')).toBeVisible();
    await expect(visibleText(page, 'Quem já jogou: toque para adicionar')).toHaveCount(0);
  });

  test('renomeia e exclui um perfil sem mudar a sessão', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Mesa', ['Ana', 'Bruno']);
    // Perfis fica na aba Sessão, e não em Ferramentas (RF-01.13).
    await openMenuTab(page, 'Ferramentas');
    await expect(button(page, 'Dicionário')).toBeVisible();
    await expect(button(page, 'Perfis')).toHaveCount(0);
    await openMenuTab(page, 'Sessão');
    await button(page, 'Perfis').click();
    await button(page, 'Ana. 1 sessão').click();
    const name = page.getByLabel('Nome do perfil');
    await name.fill('bruno');
    await button(page, 'Salvar').click();
    await expect(visibleText(page, 'Já existe um perfil com esse nome.')).toBeVisible();
    await name.fill('Ana Paula');
    await button(page, 'Salvar').click();

    await button(page, 'Bruno. 1 sessão').click();
    await button(page, 'Excluir perfil').click();
    await button(page, 'Excluir').click();
    await expect(button(page, 'Ana Paula. 1 sessão')).toBeVisible();
    await expect(button(page, 'Bruno. 1 sessão')).toHaveCount(0);

    await page.goBack();
    await openMenuTab(page, 'Jogar');
    await expect(visibleText(page, /^(Ana|Bruno)$/)).toHaveText(['Ana', 'Bruno']);
  });

  test('junta dois perfis da mesma pessoa e bloqueia quem esteve na mesma sessão (RF-18.7)', async ({
    page,
  }) => {
    await openHome(page);
    await createSession(page, 'Primeira', ['Beatriz', 'Ana']);
    await leaveSession(page);
    await createSession(page, 'Segunda', ['Bia', 'Caio']);
    await openMenuTab(page, 'Sessão');
    await button(page, 'Perfis').click();
    await button(page, 'Beatriz. 1 sessão').click();
    await button(page, 'Juntar com outro perfil').click();

    await expect(button(page, 'Ana. Já esteve na mesma sessão que "Beatriz"')).toBeDisabled();
    await button(page, 'Bia. 1 sessão').click();
    const dialog = page.getByRole('alert', { name: 'Juntar perfis?' });
    await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await button(page, 'Bia. 1 sessão').click();
    await dialog.getByRole('button', { name: 'Juntar', exact: true }).click();

    // O perfil que ficou já mostra a soma, e a lista perde o outro.
    await expect(visibleText(page, /^Jogou em 2 sessões\./)).toBeVisible();
    await page.goBack();
    await expect(button(page, 'Beatriz. 2 sessões')).toBeVisible();
    await expect(button(page, 'Bia. 1 sessão')).toHaveCount(0);
  });

  test('soma partidas e vitórias de sessões diferentes, no total e por jogo (RF-18.6)', async ({
    page,
  }) => {
    const winWith = async (name: string) => {
      await button(page, OFFLINE).click();
      await button(page, 'Começar partida').click();
      await page.getByLabel(`Dar 1 ponto a ${name}`).click();
      await button(page, 'Encerrar partida').click();
      await button(page, 'Encerrar').click();
      await button(page, 'Voltar ao menu').click();
    };
    await openHome(page);
    await createSession(page, 'Primeira', ['Ana', 'Bruno']);
    await winWith('Ana');
    await leaveSession(page);
    await createSession(page, 'Segunda', ['ana', 'Carla']);
    await winWith('Carla');

    await openMenuTab(page, 'Sessão');
    await button(page, 'Perfis').click();
    await expect(button(page, 'Bruno. 1 sessão · 1 partida · 0 vitórias')).toBeVisible();
    await button(page, 'Ana. 2 sessões · 2 partidas · 1 vitória').click();
    await expect(visibleText(page, 'Partida livre')).toBeVisible();
    await expect(visibleText(page, '2 partidas · 1 vitória')).toHaveCount(2);
  });
});
