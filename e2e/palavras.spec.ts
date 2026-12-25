import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import {
  OFFLINE,
  createSession,
  openAppList,
  openHome,
  openMenuTab,
  openRules,
  visibleText,
} from './helpers';

import { expectCovered, swipe } from './swipe';

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });

/** Arrasta a alça "Deslize para a próxima palavra" até o fim do trilho (RF-08.8). */
async function swipeNext(page: Page) {
  await expect(page.getByTestId('swipe-track').filter({ visible: true })).toHaveAccessibleName(
    'Deslize para a próxima palavra',
  );
  await swipe(page);
}
/** Cria a sessão "Noite" e adiciona uma categoria pelo Dicionário da aba Ferramentas. */
async function addCategory(page: Page, category: string, text: string) {
  await createSession(page, 'Noite', ['Ana', 'Bruno']);
  await openAppList(page, 'Dicionário');
  await button(page, 'Adicionar palavras').click();
  await page.getByLabel('Categoria', { exact: true }).filter({ visible: true }).fill(category);
  await page.getByLabel('Palavras, uma por linha').filter({ visible: true }).fill(text);
  await button(page, 'Salvar').click();
  // Espera o formulário fechar: voltar antes disso para no Dicionário, e não no menu.
  await expect(page).toHaveURL(/\/dicionario$/);
  await expect(button(page, new RegExp(`^${category}\\. `))).toBeVisible();
}

test.describe('Palavras e QR code de categoria (RF-08.8, RF-08.9)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
  });

  test('mostra a palavra só enquanto segura, com as proibidas, e não repete (RF-08.8)', async ({
    page,
  }) => {
    await addCategory(page, 'Filmes', 'Titanic ; Navio ; gelo, Rose\nUp ; Balões');
    await page.goBack();
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Palavras').click();

    await expect(page.getByRole('radio', { name: 'Todas (aleatório)' })).toBeChecked();
    await page.getByRole('radio', { name: 'Filmes' }).click();
    await expect(visibleText(page, '2 de 2 palavras ainda não saíram nesta sessão.')).toBeVisible();
    await page.getByRole('checkbox', { name: 'Mostrar palavras proibidas' }).click();
    await button(page, 'Sortear palavra').click();

    // A palavra fica escondida e só aparece enquanto alguém segura o cartão.
    await expect(visibleText(page, /Titanic|Up/)).toHaveCount(0);
    await expectCovered(page, 'Segure para ver a palavra', 'novo');
    await button(page, 'Segure para ver a palavra').hover();
    await page.mouse.down();
    const word = page
      .getByRole('heading')
      .filter({ visible: true })
      .filter({ hasText: /^(Titanic|Up)$/ });
    await expect(word).toBeVisible();
    const first = await word.textContent();
    if (first === 'Titanic') await expect(visibleText(page, 'gelo · Rose')).toBeVisible();
    else await expect(visibleText(page, 'Esta palavra não tem palavras proibidas.')).toBeVisible();

    // Soltou: a palavra some de novo.
    await page.mouse.up();
    await expect(word).toHaveCount(0);
    // RNF-11: já vista, muda de cor; a próxima palavra volta ao azul.
    await expectCovered(page, 'Segure para ver a palavra', 'visto');

    // RF-08.8: um toque no controle de deslizar não troca a palavra.
    await page.getByTestId('swipe-handle').filter({ visible: true }).click();
    await expect(visibleText(page, '1 de 2 palavras ainda não saíram nesta sessão.')).toBeVisible();
    await button(page, 'Segure para ver a palavra').hover();
    await page.mouse.down();
    await expect(word).toHaveText(first!);
    await page.mouse.up();

    // RF-08.3: a próxima é a outra palavra; depois a lista recomeça com aviso.
    await swipeNext(page);
    await expectCovered(page, 'Segure para ver a palavra', 'novo');
    await button(page, 'Segure para ver a palavra').hover();
    await page.mouse.down();
    await expect(word).toHaveText(first === 'Titanic' ? 'Up' : 'Titanic');
    await page.mouse.up();
    await expect(
      visibleText(
        page,
        'Todas as 2 palavras já saíram nesta sessão. O próximo sorteio recomeça a lista.',
      ),
    ).toBeVisible();
    await swipeNext(page);
    await expect(
      visibleText(page, 'Todas as palavras já tinham saído. A lista recomeçou.'),
    ).toBeVisible();
  });

  test('vira atalho da partida pelo preset (RF-10.1)', async ({ page }) => {
    await createSession(page, 'Noite', ['Ana', 'Bruno']);
    await button(page, OFFLINE).click();
    await openRules(page);
    await page.getByRole('checkbox', { name: 'Palavras' }).click();
    await button(page, 'Começar partida').click();
    await button(page, 'Palavras').click();
    await expect(button(page, 'Sortear palavra')).toBeVisible();
  });

  test('mostra o QR code de uma categoria pequena e lê o texto (RF-08.9)', async ({ page }) => {
    await addCategory(page, 'Filmes', 'Titanic ; Navio ; gelo, Rose\nUp ; Balões');
    await button(page, 'Filmes. 2 palavras').click();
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
    await button(page, 'Grande. 60 palavras').click();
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

test.describe('Palavras no celular (RF-08.8)', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 412, height: 839 } });

  test('com o dedo, mostra enquanto segura e esconde ao soltar', async ({ page, browserName }) => {
    // O toque segurado é simulado pelo protocolo do Chromium.
    test.skip(browserName !== 'chromium', 'toque segurado só no Chromium');
    await openHome(page);
    await createSession(page, 'Noite', ['Ana', 'Bruno']);
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Palavras').click();
    await button(page, 'Sortear palavra').click();

    const card = button(page, 'Segure para ver a palavra');
    const box = (await card.boundingBox())!;
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    // O Chrome do Android dispara o menu de contexto no toque longo: a palavra continua na tela.
    await page.waitForTimeout(1000);
    await button(page, /^Palavra sorteada:/).dispatchEvent('contextmenu');
    await expect(button(page, /^Palavra sorteada:/)).toBeVisible();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(card).toBeVisible();
    await expect(button(page, /^Palavra sorteada:/)).toHaveCount(0);
  });
});

test.describe('Palavras com leitor de tela e teclado (RF-08.8)', () => {
  test('o clique sem dedo alterna e a tecla segurada mostra', async ({ page }) => {
    await openHome(page);
    await addCategory(page, 'Filmes', 'Titanic ; Navio ; gelo, Rose');
    await page.goBack();
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Palavras').click();
    await page.getByRole('radio', { name: 'Filmes' }).click();
    await page.getByRole('checkbox', { name: 'Mostrar palavras proibidas' }).click();
    await button(page, 'Sortear palavra').click();

    // Leitor de tela na web: só o clique, sem dedo. Mostra, e o rótulo lê a palavra.
    const card = button(page, 'Segure para ver a palavra');
    await card.dispatchEvent('click');
    const shown = button(
      page,
      'Palavra sorteada: Titanic. Categoria: Filmes. Não pode falar: gelo, Rose.',
    );
    await expect(shown).toBeVisible();
    await shown.dispatchEvent('click');
    await expect(card).toBeVisible();

    // Teclado: a palavra fica enquanto a tecla está apertada.
    await card.focus();
    await page.keyboard.down('Enter');
    await expect(shown).toBeVisible();
    await page.keyboard.up('Enter');
    await expect(card).toBeVisible();

    // RF-08.8, na web: Tab chega ao controle de deslizar; cada Enter ou Espaço sorteia exatamente uma vez.
    await button(page, 'Mudar categoria').click();
    await page.getByRole('radio', { name: 'Todas (aleatório)' }).click();
    const remaining = visibleText(page, /ainda não saíram nesta sessão/);
    const beforeDraw = (await remaining.textContent())!;
    await button(page, 'Sortear palavra').click();
    await expect(card).toBeVisible();
    // A contagem muda um pouco depois da palavra: ler antes disso pega o número antigo.
    await expect(remaining).not.toHaveText(beforeDraw);
    const [left, total] = ((await remaining.textContent())!.match(/\d+/g) ?? []).map(Number);
    // O controle fica no rodapé, logo depois de "Mudar categoria".
    await button(page, 'Mudar categoria').focus();
    await page.keyboard.press('Tab');
    await expect(page.getByTestId('swipe-track').filter({ visible: true })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(remaining).toHaveText(new RegExp(`^${left - 1} de ${total} `));
    await page.keyboard.press('Space');
    await expect(remaining).toHaveText(new RegExp(`^${left - 2} de ${total} `));

    // Enter segurado conta uma vez só.
    await page.keyboard.down('Enter');
    await page.keyboard.down('Enter');
    await page.keyboard.up('Enter');
    await expect(remaining).toHaveText(new RegExp(`^${left - 3} de ${total} `));

    // Leitor de tela no celular: clique sem ponteiro confirma; clique de mouse no trilho, não.
    const track = page.getByTestId('swipe-track').filter({ visible: true });
    await track.dispatchEvent('click');
    await expect(remaining).toHaveText(new RegExp(`^${left - 4} de ${total} `));
    await track.click({ position: { x: (await track.boundingBox())!.width - 20, y: 20 } });
    await page.waitForTimeout(300);
    await expect(remaining).toHaveText(new RegExp(`^${left - 4} de ${total} `));
  });
});

test('guarda a origem no preset e esgota uma rodada de palavras do grupo (RF-08.8)', async ({
  page,
}) => {
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana', 'Bruno']);
  await button(page, OFFLINE).click();
  await openRules(page);
  await page.getByRole('checkbox', { name: 'Palavras' }).click();
  await page.getByRole('radio', { name: 'Escritas pelo grupo' }).click();
  await button(page, 'Diminuir Palavras por jogador').click();
  await button(page, 'Diminuir Palavras por jogador').click();
  await button(page, 'Salvar como preset').click();
  await page.getByRole('textbox', { name: 'Nome do preset' }).fill('Mímica da mesa');
  await button(page, 'Criar preset').click();
  await page.getByRole('radio', { name: 'Partida livre', exact: true }).click();
  await page.getByRole('radio', { name: 'Mímica da mesa', exact: true }).click();
  await button(page, 'Começar partida').click();
  await button(page, 'Palavras').click();

  await expect(page.getByRole('radio', { name: 'Escritas pelo grupo' })).toBeChecked();
  await expect(page.getByLabel('Palavras por jogador: 1')).toBeVisible();
  await button(page, 'Escrever palavras').click();
  for (const [name, word] of [
    ['Ana', 'Avião'],
    ['Bruno', 'Navio'],
  ] as const) {
    await expect(
      page.getByRole('heading', { name, exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await swipe(page);
    await page.getByRole('textbox', { name: 'Palavra 1' }).fill(word);
    await button(page, 'Guardar palavra').click();
  }

  await expect(visibleText(page, /^(Avião|Navio)$/)).toHaveCount(0);
  await button(page, 'Sortear palavra').click();
  const revealed = page.getByRole('heading', { name: /^(Avião|Navio)$/ }).filter({ visible: true });
  await button(page, 'Segure para ver a palavra').hover();
  await page.mouse.down();
  await expect(revealed).toBeVisible();
  const first = await revealed.textContent();
  await page.mouse.up();
  await swipeNext(page);
  await button(page, 'Segure para ver a palavra').hover();
  await page.mouse.down();
  await expect(revealed).toHaveText(first === 'Avião' ? 'Navio' : 'Avião');
  await page.mouse.up();
  await button(page, 'Nova rodada de palavras').click();
  await expect(
    page.getByRole('heading', { name: 'Ana', exact: true }).filter({ visible: true }),
  ).toBeVisible();
});
