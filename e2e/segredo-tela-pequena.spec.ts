import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, createSession, openAppList, openHome, openMenuTab, visibleText } from './helpers';
import { hold, swipe } from './swipe';

const PLAYERS = ['Ana', 'Bruno', 'Carla', 'Davi'];
const WORD = 'Paralelepípedo';
const HINT = 'Pedra de calçamento';

/** Em pé e deitado, do menor celular da issue #354 ao que já cabia. */
const SIZES = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 390, height: 664 },
  { width: 412, height: 732 },
  { width: 568, height: 320 },
  { width: 732, height: 412 },
];

/** Inteiro na tela. No Safari, a posição em fração de pixel dá 0,99996 em vez de 1. */
const WHOLE = { ratio: 0.99 };

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name }).filter({ visible: true });
const track = (page: Page) => page.getByTestId('swipe-track').filter({ visible: true });
const heading = (page: Page, name: string) =>
  page.getByRole('heading', { name, exact: true }).filter({ visible: true });

/** Em cada tamanho: nome, cartão e controle inteiros na tela, coberto e com o segredo à vista. */
async function expectFits(page: Page, name: string | null, secret: RegExp) {
  for (const size of SIZES) {
    await test.step(`${size.width}x${size.height}`, async () => {
      await page.setViewportSize(size);
      const card = button(page, /^Segure para/);
      if (name) await expect(heading(page, name)).toBeInViewport(WHOLE);
      await expect(card).toBeInViewport(WHOLE);
      await expect(track(page)).toBeInViewport(WHOLE);
      await hold(page);
      const open = button(page, secret);
      await expect(open).toBeInViewport(WHOLE);
      await expect(track(page)).toBeInViewport(WHOLE);
      // O texto não passa das bordas do cartão.
      expect(await open.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await page.mouse.up();
      await expect(card).toBeVisible();
    });
  }
}

test.beforeEach(async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Noite', PLAYERS);
});

test('Impostor: nome, papel e deslizar cabem em celular pequeno (IMP-02.2)', async ({ page }) => {
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await page.getByRole('radio', { name: 'Mestre' }).click();
  await page.getByRole('radio', { name: 'Ana' }).click();
  await button(page, 'Começar Impostor').click();
  await swipe(page);
  await page.getByRole('textbox', { name: 'Palavra secreta' }).fill(WORD);
  await button(page, 'Confirmar').click();
  await page.getByRole('textbox', { name: 'Dica' }).fill(HINT);
  await button(page, 'Confirmar').click();

  // Um dos três é o impostor, então a palavra e o "Você é o impostor" passam pela conferência.
  for (const name of ['Bruno', 'Carla', 'Davi']) {
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await expect(visibleText(page, 'Passe o celular para')).toBeInViewport(WHOLE);
      await expect(heading(page, name)).toBeInViewport(WHOLE);
      await expect(track(page)).toBeInViewport(WHOLE);
    }
    await swipe(page);
    await expect(visibleText(page, /^Só você olha$/)).toBeVisible();
    await expect(visibleText(page, 'Passe o celular para')).toHaveCount(0);
    await expectFits(page, name, /^(Palavra secreta: |Você é o impostor)/);
    await swipe(page);
  }
  await expect(page.getByLabel(/^Quem começa: /)).toBeVisible();
});

test('Funções secretas: função e deslizar cabem em celular pequeno (RF-07.3)', async ({ page }) => {
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Funções secretas', exact: true }).click();
  await page.getByLabel('Função 1', { exact: true }).fill('Lobisomem');
  // O campo do resto é o último da tela.
  await page.getByRole('textbox').filter({ visible: true }).last().fill('Aldeão');
  await button(page, 'Distribuir').click();

  await expect(visibleText(page, 'Passe o celular para')).toBeVisible();
  await expectFits(page, 'Ana', /^Sua função: /);
  await expect(visibleText(page, /^Só você olha$/)).toHaveCount(1);
  for (const name of PLAYERS) {
    await expect(heading(page, name)).toBeVisible();
    await hold(page);
    await page.mouse.up();
    await swipe(page);
  }

  // RF-07.5: ver de novo tem mais um botão no rodapé.
  await button(page, 'Ana. Ver de novo').click();
  await expectFits(page, 'Ana', /^Sua função: /);
  await expect(button(page, 'Cancelar')).toBeInViewport(WHOLE);
});

test('Quem sou eu?: personagem e deslizar cabem em celular pequeno (QSE-03)', async ({ page }) => {
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Quem sou eu?', exact: true }).click();
  await page.getByRole('radio', { name: 'Escritos pelo grupo' }).click();
  await button(page, 'Começar Quem sou eu?').click();
  for (let i = 0; i < PLAYERS.length; i++) {
    await swipe(page);
    await page.getByRole('textbox').filter({ visible: true }).fill('Branca de Neve');
    await button(page, 'Salvar personagem').click();
  }
  await expectFits(page, 'Ana, não olhe!', /^Personagem de Ana/);
});

test('Palavras: palavra, proibidas e deslizar cabem em celular pequeno (RF-08.8)', async ({
  page,
}) => {
  await openAppList(page, 'Dicionário');
  await button(page, 'Adicionar palavras').click();
  await page.getByLabel('Categoria', { exact: true }).filter({ visible: true }).fill('Ruas');
  await page
    .getByLabel('Palavras, uma por linha')
    .filter({ visible: true })
    .fill(`${WORD} ; ${HINT} ; pedra, rua, chão, calçada, quadrado`);
  await button(page, 'Salvar').click();
  await expect(page).toHaveURL(/\/dicionario$/);
  await page.goBack();
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Palavras').click();
  await page.getByRole('radio', { name: 'Ruas' }).click();
  await page.getByRole('checkbox', { name: 'Mostrar palavras proibidas' }).click();
  await button(page, 'Sortear palavra').click();
  await expectFits(page, null, /^Palavra sorteada: /);
});
