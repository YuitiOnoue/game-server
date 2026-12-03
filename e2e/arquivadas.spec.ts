import { expect, test } from './fixtures';

import { createSession, openHome, visibleText } from './helpers';

test.describe('Encerrar sessão e sessões arquivadas (RF-01.5)', () => {
  test('encerrar arquiva, permite consultar e excluir', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Truco', ['Ana', 'Bruno']);

    // Cancelar mantém a sessão aberta.
    await page.getByText('Encerrar sessão').click();
    await expect(page.getByText('Encerrar sessão?')).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByText('Encerrar sessão?')).toHaveCount(0);

    await page.getByText('Encerrar sessão').click();
    await page.getByRole('button', { name: 'Encerrar', exact: true }).click();

    // Volta para a tela inicial; sem sessões abertas, "Retomar" some.
    await expect(page.getByText('Iniciar sessão')).toBeVisible();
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

  test('lista vazia de arquivadas', async ({ page }) => {
    await openHome(page);
    await page.getByText('Sessões arquivadas').click();
    await expect(visibleText(page, 'Nenhuma sessão arquivada')).toBeVisible();
  });

  test('funções ainda não implementadas mostram aviso "Em breve"', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Truco', ['Ana', 'Bruno']);
    await page.getByText('Dados e moeda').click();
    await expect(page.getByText('Em breve')).toBeVisible();
    await page.getByRole('button', { name: 'OK' }).click();
    await expect(page.getByText('Em breve')).toHaveCount(0);
  });
});
