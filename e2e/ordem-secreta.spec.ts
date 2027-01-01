import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, OFFLINE, openHome, openMenuTab, visibleText } from './helpers';
import { hold, swipe } from './swipe';

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
const gameOption = (page: Page) => page.getByRole('radio', { name: /^Ordem Secreta/ });
const handle = (page: Page, player: string) =>
  page.getByLabel(new RegExp(`^${player}, \\d+º lugar$`));

test('ORD-01 a ORD-04: distribui em segredo, retoma e termina a rodada offline', async ({
  page,
  context,
}) => {
  await openHome(page);
  const players = ['Ana', 'Bia', 'Caio'];
  await createSession(page, 'Noite de jogos', players);
  await button(page, OFFLINE).click();
  await gameOption(page).click();
  await expect(button(page, 'Começar Ordem Secreta')).toBeDisabled();
  const theme = 'Sons da cidade, do mais discreto ao mais alto';
  await button(page, theme).click();
  await expect(page.getByRole('textbox', { name: 'Tema' })).toHaveValue(theme);
  const swapOption = page.getByRole('checkbox', { name: 'Permitir trocar dois nomes' });
  await expect(swapOption).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Ordem inicial aleatória' })).toHaveCount(0);
  await swapOption.check();
  await button(page, 'Começar Ordem Secreta').click();

  const openNumber = button(page, /^Seu número é \d+$/);
  const drawn: { player: string; number: number }[] = [];
  for (const player of players) {
    await expect(page.getByRole('heading', { name: player, exact: true })).toBeVisible();
    await expect(openNumber).toHaveCount(0);
    await swipe(page);
    await expect(page.getByRole('heading', { name: player, exact: true })).toBeVisible();
    await hold(page);
    await expect(openNumber).toBeVisible();
    const number = Number((await openNumber.getAttribute('aria-label'))?.split(' ').at(-1));
    drawn.push({ player, number });
    await page.mouse.up();
    await expect(openNumber).toHaveCount(0);
    await swipe(page);
    if (player === 'Ana') {
      await expect(page.getByRole('heading', { name: 'Bia', exact: true })).toBeVisible();
      await page.reload();
    }
  }
  expect(new Set(drawn.map(({ number }) => number)).size).toBe(players.length);
  await expect(button(page, 'Segure para ver seu número')).toHaveCount(0);

  // Leva o menor número para o primeiro lugar e inverte os demais antes da troca.
  const [first, second, third] = drawn.sort((a, b) => a.number - b.number);
  await expect(handle(page, first.player)).toBeVisible();
  await handle(page, first.player).focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(handle(page, first.player)).toHaveAccessibleName(/, 1º lugar$/);
  if ((await handle(page, third.player).getAttribute('aria-label'))?.endsWith('3º lugar')) {
    await handle(page, third.player).focus();
    await page.keyboard.press('ArrowUp');
  }
  await expect(handle(page, third.player)).toHaveAccessibleName(/, 2º lugar$/);
  await page.reload();
  await expect(handle(page, third.player)).toHaveAccessibleName(/, 2º lugar$/);

  await context.setOffline(true);
  await button(page, 'Confirmar ordem').click();
  const reveal = button(page, 'Revelar próximo número');
  await expect(button(page, 'Segure para ver seu número')).toHaveCount(0);
  await expect(button(page, 'Trocar dois nomes')).toHaveCount(0);
  await expect(page.getByLabel(`1º ${first.player}: Oculto`)).toBeVisible();
  await reveal.click();
  await expect(page.getByLabel(`1º ${first.player}: ${first.number}`)).toBeVisible();
  await expect(page.getByLabel(`2º ${third.player}: Oculto`)).toBeVisible();
  await button(page, 'Trocar dois nomes').click();
  await page.getByRole('checkbox', { name: `2º ${third.player}` }).click();
  await page.getByRole('checkbox', { name: `3º ${second.player}` }).click();
  await button(page, 'Trocar posições').click();
  await expect(button(page, 'Trocar dois nomes')).toHaveCount(0);
  await reveal.click();
  await expect(page.getByLabel(`2º ${second.player}: ${second.number}`)).toBeVisible();
  await reveal.click();
  await expect(page.getByRole('heading', { name: 'O grupo venceu' })).toBeVisible();
  await context.setOffline(false);

  await button(page, 'Jogar de novo').click();
  for (const player of players) {
    await expect(page.getByRole('heading', { name: player, exact: true })).toBeVisible();
    await hold(page);
    await page.mouse.up();
    await swipe(page);
  }
  await button(page, 'Confirmar ordem').click();
  await reveal.click();
  await expect(button(page, 'Trocar dois nomes')).toBeVisible();
  await button(page, 'Encerrar rodada').click();
  await page.getByRole('alert').getByRole('button', { name: 'Encerrar', exact: true }).click();
  await expect(button(page, 'Continuar Ordem Secreta')).toHaveCount(0);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Histórico de partidas').click();
  await expect(page.getByLabel(/^Ordem Secreta, .*O grupo venceu\.$/)).toHaveCount(1);
  await expect(visibleText(page, `Tema: ${theme}`)).toBeVisible();
});

test('ORD-01.1: explica quantos jogadores faltam', async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Mesa pequena', ['Ana', 'Bia']);
  await button(page, OFFLINE).click();
  await expect(gameOption(page)).toBeDisabled();
  await expect(gameOption(page)).toHaveAccessibleName(/Precisa de 3 jogadores\. Falta 1\./);
});

test('ORD-03: acompanha o arraste e a revelação fora da área visível', async ({ page }) => {
  test.setTimeout(120_000);
  await openHome(page);
  const names = Array.from({ length: 12 }, (_, i) => `Pessoa ${i + 1}`);
  await createSession(page, 'Mesa grande', names);
  await button(page, OFFLINE).click();
  await gameOption(page).click();
  await page.getByRole('textbox', { name: 'Tema' }).fill('Sons, do mais baixo ao mais alto');
  const swapOption = page.getByRole('checkbox', { name: 'Permitir trocar dois nomes' });
  await expect(swapOption).not.toBeChecked();
  await button(page, 'Começar Ordem Secreta').click();
  for (const name of names) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await hold(page);
    await page.mouse.up();
    await swipe(page);
  }

  const last = handle(page, 'Pessoa 12');
  await last.scrollIntoViewIfNeeded();
  const bounds = await last.evaluate((element) => {
    let view = element.parentElement;
    while (view && !/auto|scroll/.test(getComputedStyle(view).overflowY)) view = view.parentElement;
    if (!view) throw new Error('Lista rolável de jogadores não encontrada');
    const { top, bottom } = view.getBoundingClientRect();
    return { top, bottom };
  });

  for (const [y, place] of [
    [bounds.top + 12, 1],
    [bounds.bottom - 12, 12],
  ]) {
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 0.9 });
    const box = (await last.boundingBox())!;
    const x = box.x + box.width / 2;
    await page.mouse.move(x, box.y + box.height / 2);
    await page.mouse.down();
    try {
      await page.mouse.move(x, y, { steps: 10 });
      await expect(last).toHaveAccessibleName(`Pessoa 12, ${place}º lugar`);
    } finally {
      await page.mouse.up();
    }
  }

  await button(page, 'Confirmar ordem').click();
  const tenth = page.getByLabel(/^10º Pessoa 10: /);
  await expect(tenth).toHaveAttribute('aria-label', /Oculto/);
  await expect(tenth).not.toBeInViewport({ ratio: 0.9 });
  const reveal = button(page, 'Revelar próximo número');
  for (let i = 1; i < names.length; i++) {
    await expect(button(page, 'Trocar dois nomes')).toHaveCount(0);
    await reveal.click();
    await expect(page.getByLabel(new RegExp(`^${i}º Pessoa \\d+: \\d+$`))).toBeInViewport({
      ratio: 0.9,
    });
  }
  await expect(button(page, 'Trocar dois nomes')).toHaveCount(0);
  await reveal.click();
  await expect(visibleText(page, /^Último número: Pessoa 12, \d+$/)).toBeInViewport();
});
