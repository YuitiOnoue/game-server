import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });

async function addCategory(page: Page, category: string, text: string) {
  await button(page, 'Dicionário').click();
  await button(page, 'Adicionar palavras').click();
  await page.getByLabel('Categoria', { exact: true }).filter({ visible: true }).fill(category);
  await page.getByLabel('Palavras, uma por linha').filter({ visible: true }).fill(text);
  await button(page, 'Salvar').click();
}

test.describe('Palavras e QR code de categoria (RF-08.8, RF-08.9)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
  });

  test('sorteia escondido, mostra as proibidas e não repete (RF-08.8)', async ({ page }) => {
    await addCategory(page, 'Filmes', 'Titanic ; Navio ; gelo, Rose\nUp ; Balões');
    await page.goBack();
    await createSession(page, 'Noite', ['Ana', 'Bruno']);
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Palavras').click();

    await expect(page.getByRole('radio', { name: 'Todas (aleatório)' })).toBeChecked();
    await page.getByRole('radio', { name: 'Filmes' }).click();
    await expect(visibleText(page, '2 de 2 palavras ainda não saíram nesta sessão.')).toBeVisible();
    await page.getByRole('checkbox', { name: 'Mostrar palavras proibidas' }).click();
    await button(page, 'Sortear palavra').click();

    // A palavra fica escondida até alguém tocar.
    await expect(visibleText(page, /Titanic|Up/)).toHaveCount(0);
    await button(page, 'Toque para ver a palavra').click();
    const word = page
      .getByRole('heading')
      .filter({ visible: true })
      .filter({ hasText: /^(Titanic|Up)$/ });
    await expect(word).toBeVisible();
    const first = await word.textContent();
    if (first === 'Titanic') await expect(visibleText(page, 'gelo · Rose')).toBeVisible();
    else await expect(visibleText(page, 'Esta palavra não tem palavras proibidas.')).toBeVisible();

    // RF-08.3: a próxima é a outra palavra; depois a lista recomeça com aviso.
    await button(page, 'Esconder').click();
    await button(page, 'Próxima palavra').click();
    await button(page, 'Toque para ver a palavra').click();
    await expect(word).toHaveText(first === 'Titanic' ? 'Up' : 'Titanic');
    await expect(
      visibleText(
        page,
        'Todas as 2 palavras já saíram nesta sessão. O próximo sorteio recomeça a lista.',
      ),
    ).toBeVisible();
    await button(page, 'Próxima palavra').click();
    await expect(
      visibleText(page, 'Todas as palavras já tinham saído. A lista recomeçou.'),
    ).toBeVisible();
  });

  test('vira atalho da partida pelo preset (RF-10.1)', async ({ page }) => {
    await createSession(page, 'Noite', ['Ana', 'Bruno']);
    await button(page, 'Nova partida').click();
    await page.getByRole('checkbox', { name: 'Palavras' }).click();
    await button(page, 'Começar partida').click();
    await button(page, 'Palavras').click();
    await expect(button(page, 'Sortear palavra')).toBeVisible();
  });

  test('mostra o QR code de uma categoria pequena e lê o texto (RF-08.9)', async ({ page }) => {
    await addCategory(page, 'Filmes', 'Titanic ; Navio ; gelo, Rose\nUp ; Balões');
    await button(page, 'Filmes (2)').click();
    await button(page, 'QR code').click();
    await expect(
      page.getByLabel('QR code da categoria Filmes').filter({ visible: true }),
    ).toBeVisible();
    await expect(visibleText(page, '2 palavras')).toBeVisible();

    // Categoria grande demais: avisa e sugere o texto.
    const many = Array.from(
      { length: 60 },
      (_, i) => `Palavra número ${i} ; Uma dica comprida ; uma, duas, três`,
    ).join('\n');
    await page.goto('/dicionario');
    await button(page, 'Adicionar palavras').click();
    await page.getByLabel('Categoria', { exact: true }).filter({ visible: true }).fill('Grande');
    await page.getByLabel('Palavras, uma por linha').filter({ visible: true }).fill(many);
    await button(page, 'Salvar').click();
    await button(page, 'Grande (60)').click();
    await button(page, 'QR code').click();
    await expect(visibleText(page, /tem palavras demais para um QR code/)).toBeVisible();

    // O texto lido pela câmera chega em "Adicionar palavras" para conferir a prévia.
    await page.goto(`/dicionario/adicionar?texto=${encodeURIComponent('# Séries\nLost ; Ilha')}`);
    await expect(page.getByLabel('Palavras, uma por linha').filter({ visible: true })).toHaveValue(
      '# Séries\nLost ; Ilha',
    );
    await expect(page.getByLabel('Prévia')).toHaveText('1 nova');
    await expect(button(page, 'Ler QR code')).toBeVisible();
  });
});
