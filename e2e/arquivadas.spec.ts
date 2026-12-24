import { expect, test } from './fixtures';

import { createSession, openHome, openMenuTab, visibleText, waitForFonts } from './helpers';

test.describe('Encerrar sessão e sessões arquivadas (RF-01.5)', () => {
  test('encerrar arquiva, permite consultar e excluir', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Truco', ['Ana', 'Bruno']);

    await openMenuTab(page, 'Sessão');
    await visibleText(page, 'Jogadores').click();
    await expect(page.getByLabel('Nome do novo jogador')).toBeVisible();
    const oldPlayersUrl = page.url();
    await page.goBack();

    // Cancelar mantém a sessão aberta.
    await openMenuTab(page, 'Sessão');
    await page.getByText('Encerrar sessão').click();
    await expect(page.getByText('Encerrar sessão?')).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByText('Encerrar sessão?')).toHaveCount(0);

    await openMenuTab(page, 'Sessão');
    await page.getByText('Encerrar sessão').click();
    await page.getByRole('button', { name: 'Encerrar', exact: true }).click();

    // Mostra o resumo da sessão (RF-01.8) e, ao voltar, a tela inicial; sem sessões
    // abertas, "Retomar" some.
    await expect(page.getByText('Resumo da sessão')).toBeVisible();
    await expect(page.getByText('Nenhuma partida jogada.')).toBeVisible();
    const summaryUrl = page.url();
    await page.goto(oldPlayersUrl, { waitUntil: 'commit' });
    await expect(page).toHaveURL(summaryUrl);
    await expect(visibleText(page, 'Resumo da sessão')).toBeVisible();
    await expect(page.getByLabel('Nome do novo jogador')).toHaveCount(0);
    await waitForFonts(page);
    await page.reload();
    await expect(visibleText(page, 'Resumo da sessão')).toBeVisible();
    await expect(visibleText(page, 'Ana')).toBeVisible();
    await expect(visibleText(page, 'Bruno')).toBeVisible();
    await waitForFonts(page);
    // Acesso direto sem uma entrada anterior no histórico.
    await page.goto('/');
    await expect(page.getByText('Nova sessão')).toBeVisible();
    await expect(page.getByText('Retomar sessão')).toHaveCount(0);

    await page.getByText('Sessões arquivadas').click();
    const card = page.getByRole('button', { name: /encerrada em/ });
    await expect(card).toHaveCount(1);
    await expect(card).toContainText('Truco');
    await expect(card).toContainText('2 jogadores');

    await card.click();
    await expect(visibleText(page, 'Sessão encerrada')).toBeVisible();
    await expect(visibleText(page, 'Ana')).toBeVisible();
    await expect(page.getByText('Encerrar sessão')).toHaveCount(0);

    await page.getByText('Excluir sessão').click();
    await expect(page.getByText('Excluir sessão?')).toBeVisible();
    await page.getByRole('button', { name: 'Excluir', exact: true }).click();

    await expect(visibleText(page, 'Nenhuma sessão arquivada')).toBeVisible();
  });
});
