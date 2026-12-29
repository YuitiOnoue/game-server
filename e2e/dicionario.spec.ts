import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, createSession, openAppList, openHome, openMenuTab, visibleText } from './helpers';

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });

async function addWords(page: Page, category: string, text: string) {
  await page.getByLabel('Categoria', { exact: true }).filter({ visible: true }).fill(category);
  await page.getByLabel('Palavras, uma por linha').filter({ visible: true }).fill(text);
}

test.describe('Dicionário (RF-08)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
  });

  test('adiciona várias, edita, compartilha e exclui', async ({ page }) => {
    await createSession(page, 'Noite', ['Ana']);
    await openAppList(page, 'Dicionário');
    // RF-08.4: a lista inicial já vem pronta.
    await expect(button(page, 'Animais. 100 palavras')).toBeVisible();
    await expect(button(page, 'Filmes e séries. 100 palavras')).toBeVisible();

    await button(page, 'Adicionar palavras').click();
    await addWords(page, 'Filmes', 'Titanic ; Navio ; gelo, Rose\nTitanic\nUp ; Balões\n\n');
    await expect(page.getByLabel('Prévia')).toHaveText('2 novas, 1 repetida');
    await button(page, 'Salvar').click();

    await button(page, 'Filmes. 2 palavras').click();
    await expect(visibleText(page, 'Dica: Navio · Proibidas: gelo, Rose')).toBeVisible();

    // RF-08.2: editar uma palavra.
    await button(page, 'Editar Up').click();
    await page.getByLabel('Palavras proibidas').filter({ visible: true }).fill('casa, velho');
    await button(page, 'Salvar').click();
    await expect(visibleText(page, 'Dica: Balões · Proibidas: casa, velho')).toBeVisible();

    // RF-08.5: compartilhar gera o texto para colar no outro celular.
    await button(page, 'Compartilhar').click();
    await expect(page.getByLabel('Texto para compartilhar').filter({ visible: true })).toHaveValue(
      '# Filmes\nTitanic ; Navio ; gelo, Rose\nUp ; Balões ; casa, velho',
    );
    await page.goBack();

    await button(page, 'Excluir categoria').click();
    await button(page, 'Excluir').click();
    await expect(button(page, 'Filmes. 2 palavras')).toHaveCount(0);
  });

  test('o Impostor sorteia da categoria escolhida (IMP-01.11)', async ({ page }) => {
    await createSession(page, 'Noite', ['Ana', 'Bruno', 'Carla']);
    await openAppList(page, 'Dicionário');
    await button(page, 'Adicionar palavras').click();
    await addWords(page, 'Teste', 'Abacate ; Verde\nSem dica');
    await button(page, 'Salvar').click();
    await page.goBack();

    await openMenuTab(page, 'Jogar');
    // IMP-01.8: o Impostor é configurado na Nova partida.
    await button(page, OFFLINE).click();
    await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
    await page.getByRole('radio', { name: 'Dicionário' }).click();
    await expect(page.getByRole('radio', { name: 'Todas (aleatório)' })).toBeChecked();
    await page.getByRole('radio', { name: 'Teste' }).click();
    // Só a palavra com dica conta.
    await expect(visibleText(page, 'Resta 1 de 1 nesta sessão.')).toBeVisible();
    await button(page, 'Começar Impostor').click();

    // Todos jogam: a distribuição começa sem mestre, pela primeira da sessão.
    await expect(visibleText(page, 'Passe o celular para')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Ana', exact: true }).filter({ visible: true }),
    ).toBeVisible();
  });
});
