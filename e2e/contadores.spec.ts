import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true }).filter({ visible: true });
}

function value(page: Page, label: string) {
  return page.getByLabel(new RegExp(`^${label}: `)).filter({ visible: true });
}

test.describe('Contadores (RF-12)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio', 'Duda']);
  });

  test('cria por jogador, ajusta, zera, renomeia e exclui', async ({ page }) => {
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Contadores').click();
    await button(page, 'Novo contador').click();
    await page.getByLabel('Nome do contador').fill('Vidas');
    await page.getByLabel('Valor inicial').fill('3');
    await button(page, 'Criar contador').click();

    await expect(value(page, 'Vidas de Ana')).toHaveText('3');
    await button(page, 'Diminuir 1 em Vidas de Ana').click();
    await button(page, 'Diminuir 1 em Vidas de Ana').click();
    await button(page, 'Diminuir 1 em Vidas de Ana').click();
    await button(page, 'Diminuir 1 em Vidas de Ana').click();
    // Pode ficar negativo (RF-12.6).
    await expect(value(page, 'Vidas de Ana')).toHaveText('-1');
    await button(page, 'Aumentar 1 em Vidas de todos').click();
    await expect(value(page, 'Vidas de Ana')).toHaveText('0');
    await expect(value(page, 'Vidas de Bia')).toHaveText('4');

    // Fica salvo ao sair e voltar (RF-12.8).
    await page.reload();
    await expect(value(page, 'Vidas de Bia')).toHaveText('4', { timeout: 60_000 });

    // Restaurar pede confirmação (RF-12.5).
    await button(page, 'Restaurar Vidas').click();
    await button(page, 'Cancelar').click();
    await expect(value(page, 'Vidas de Bia')).toHaveText('4');
    await button(page, 'Restaurar Vidas').click();
    await button(page, 'Restaurar').click();
    await expect(value(page, 'Vidas de Bia')).toHaveText('3');

    // Renomear e excluir (RF-12.9).
    await button(page, 'Editar Vidas').click();
    await page.getByLabel('Nome do contador').fill('Corações');
    await button(page, 'Salvar').click();
    await expect(value(page, 'Corações de Ana')).toHaveText('3');
    await button(page, 'Editar Corações').click();
    await button(page, 'Excluir contador').click();
    await button(page, 'Excluir').click();
    await expect(visibleText(page, /Acompanhe vidas, moedas ou o que quiser/)).toBeVisible();
  });

  test('anda pelo passo escolhido e aceita o valor digitado (RF-12.3, RF-12.11)', async ({
    page,
  }) => {
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Contadores').click();
    await button(page, 'Novo contador').click();
    await page.getByLabel('Nome do contador').fill('Moedas');
    await button(page, 'Criar contador').click();

    await page.getByRole('radio', { name: '25', exact: true }).click();
    await button(page, 'Aumentar 25 em Moedas de Ana').click();
    await expect(value(page, 'Moedas de Ana')).toHaveText('25');
    await page.getByRole('radio', { name: '100', exact: true }).click();
    await button(page, 'Diminuir 100 em Moedas de todos').click();
    await expect(value(page, 'Moedas de Ana')).toHaveText('-75');
    await expect(value(page, 'Moedas de Bia')).toHaveText('-100');

    const field = page.getByLabel('Novo valor');
    await value(page, 'Moedas de Ana').click();
    await expect(field).toHaveValue('-75');
    await field.fill('');
    await expect(button(page, 'Salvar')).toBeDisabled();
    await field.fill('1340');
    await button(page, 'Cancelar').click();
    await expect(value(page, 'Moedas de Ana')).toHaveText('-75');
    await value(page, 'Moedas de Ana').click();
    await field.fill('1340');
    // Dois toques no mesmo instante gravam o valor uma vez só.
    await button(page, 'Salvar').evaluate((element: HTMLElement) => {
      element.click();
      element.click();
    });
    await expect(value(page, 'Moedas de Ana')).toHaveText('1340');
    await expect(value(page, 'Moedas de Bia')).toHaveText('-100');
  });

  test('por time exige sorteio e zerar todos volta tudo ao inicial', async ({ page }) => {
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Contadores').click();
    await button(page, 'Novo contador').click();
    await page.getByLabel('Nome do contador').fill('Moedas');
    await page.getByRole('radio', { name: 'Por time' }).click();

    // Sem times sorteados, a janela oferece o atalho (RF-12.10). "Agora não" mantém a trava.
    await expect(page.getByText('Nenhum time sorteado').filter({ visible: true })).toBeVisible();
    await button(page, 'Agora não').click();
    await button(page, 'Criar contador').click();
    await expect(page.getByRole('alert').filter({ hasText: 'Sorteie os times' })).toBeVisible();

    // Pelo atalho: sorteia e volta para o contador com o nome preenchido.
    await page.getByRole('radio', { name: 'Por jogador' }).click();
    await page.getByRole('radio', { name: 'Por time' }).click();
    await button(page, 'Sortear times').click();
    await button(page, 'Sortear').click();
    await button(page, 'Voltar para o contador').click();
    await expect(page.getByLabel('Nome do contador').filter({ visible: true })).toHaveValue(
      'Moedas',
    );
    await expect(
      page.getByText(/Um contador para cada time do último sorteio/).filter({ visible: true }),
    ).toBeVisible();
    await button(page, 'Criar contador').click();
    await button(page, 'Aumentar 1 em Moedas de Time 2').click();
    await expect(value(page, 'Moedas de Time 2')).toHaveText('1');
    await expect(value(page, 'Moedas de Time 1')).toHaveText('0');

    await button(page, 'Restaurar todos').click();
    await button(page, 'Restaurar').click();
    await expect(value(page, 'Moedas de Time 2')).toHaveText('0');
  });
});
