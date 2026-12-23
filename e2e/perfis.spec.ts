import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import {
  createSession,
  leaveSession,
  openAppList,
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
    await openAppList(page, 'Perfis');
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
});
