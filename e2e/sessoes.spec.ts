import { expect, test } from './fixtures';

import { createSession, leaveSession, openHome, openMenuTab } from './helpers';

test.describe('Sessões abertas (RF-01.11)', () => {
  test('"Retomar sessão" só aparece quando há sessão aberta', async ({ page }) => {
    await openHome(page);
    await expect(page.getByText('Retomar sessão')).toHaveCount(0);
    await createSession(page, 'Truco', ['Ana']);
    await leaveSession(page);
    await expect(page.getByText('Retomar sessão')).toBeVisible();
  });

  test('lista sessões, marca a atual e troca a sessão ativa', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Truco', ['Ana', 'Bruno']);
    await leaveSession(page);
    await createSession(page, 'Imagem e Ação', ['Carla']);
    await leaveSession(page);

    await page.getByText('Retomar sessão').click();
    const cards = page.getByRole('button', { name: /criada em/ });
    await expect(cards).toHaveCount(2);
    await expect(cards.first()).toContainText('Imagem e Ação');
    await expect(cards.first()).toContainText('Atual');
    await expect(cards.nth(1)).toContainText('Truco');
    await expect(cards.nth(1)).toContainText('2 jogadores');

    await cards.nth(1).click();
    await expect(page.getByText('Ana')).toBeVisible();

    await openMenuTab(page, 'Sessão');
    await page.getByText('Trocar sessão').click();
    await expect(cards.first()).toContainText('Truco');
    await expect(cards.first()).toContainText('Atual');

    await page.getByRole('button', { name: /Imagem e Ação/ }).click();
    await expect(page.getByText('Carla')).toBeVisible();
    // Espera a navegação assentar antes de voltar (evita corrida no histórico do navegador).
    await expect(page).toHaveURL(/\/sessao\/\d+$/);
    await expect(page.getByRole('tab', { name: 'Jogar' }).filter({ visible: true })).toBeVisible();

    // Depois de trocar, "voltar" (com a confirmação do RF-01.14) leva à tela inicial.
    await leaveSession(page);
  });
});
