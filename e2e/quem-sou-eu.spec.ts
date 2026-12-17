import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, visibleText } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

/** Arrasta a alça "Deslize para revelar" até o fim do trilho (QSE-02.2). */
async function swipe(page: Page) {
  const handle = page.getByTestId('swipe-handle').filter({ visible: true });
  const track = page.getByTestId('swipe-track').filter({ visible: true });
  const h = (await handle.boundingBox())!;
  const t = (await track.boundingBox())!;
  const y = h.y + h.height / 2;
  await page.mouse.move(h.x + h.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 + (t.width - h.width), y, { steps: 10 });
  await page.mouse.up();
}

const vezDe = (page: Page, name: string) =>
  expect(
    page.getByLabel(`Vez de ${name}`, { exact: true }).filter({ visible: true }),
  ).toBeVisible();

test('Quem sou eu? com personagens escritos pelos jogadores, até o fim', async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio']);

  await button(page, 'Quem sou eu?').click();
  await page.getByRole('radio', { name: 'Os jogadores escrevem' }).click();
  await button(page, 'Começar Quem sou eu?').click();

  // QSE-02: cada um escreve o personagem do seguinte.
  for (const [writer, target, character] of [
    ['Ana', 'Bia', 'Shrek'],
    ['Bia', 'Caio', 'Saci'],
    ['Caio', 'Ana', 'Batman'],
  ]) {
    await expect(
      visibleText(page, `Escreva o personagem de ${target}. ${target}, não olhe!`),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: writer, exact: true })).toBeVisible();
    await swipe(page);
    await page.getByLabel(`Personagem de ${target}`).fill(character);
    await button(page, 'Salvar personagem').click();
  }

  // QSE-03: a mesa vê o personagem de cada um.
  for (const [name, character, next] of [
    ['Ana', 'Batman', 'Próximo'],
    ['Bia', 'Shrek', 'Próximo'],
    ['Caio', 'Saci', 'Começar o jogo'],
  ]) {
    await expect(page.getByRole('heading', { name: `${name}, não olhe!` })).toBeVisible();
    await expect(button(page, next)).toBeDisabled();
    await button(page, 'Mostrar personagem').click();
    await expect(visibleText(page, character)).toBeVisible();
    await button(page, next).click();
  }

  // QSE-04: a vez esconde só o personagem de quem joga.
  await vezDe(page, 'Ana');
  await expect(page.getByLabel('Ana: escondido')).toBeVisible();
  await expect(page.getByLabel('Bia: Shrek')).toBeVisible();
  await button(page, 'Não, passar a vez').click();
  await vezDe(page, 'Bia');
  await button(page, 'Errou').click();
  await vezDe(page, 'Caio');
  await button(page, 'Acertou').click();
  await vezDe(page, 'Ana');

  // Desfazer volta o acerto de Caio (QSE-06.2).
  await button(page, 'Desfazer').click();
  await vezDe(page, 'Caio');
  await button(page, 'Acertou').click();

  // O jogo fica salvo ao sair e voltar (QSE-06.1).
  await page.goBack();
  await button(page, 'Continuar Quem sou eu?').click();
  await vezDe(page, 'Ana');
  await button(page, 'Acertou').click();

  // QSE-05: sobrou Bia, que perde.
  await expect(visibleText(page, 'Bia perdeu! Era Shrek.')).toBeVisible();
  await expect(page.getByLabel('1º Caio, Saci')).toBeVisible();
  await expect(page.getByLabel('2º Ana, Batman')).toBeVisible();
  await expect(page.getByLabel('3º Bia, Shrek')).toBeVisible();
  await button(page, 'Voltar ao menu').click();
  await expect(button(page, 'Quem sou eu?')).toBeVisible();
});

test('Quem sou eu? com personagens do dicionário e encerrar', async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia']);

  await button(page, 'Quem sou eu?').click();
  await expect(page.getByRole('radio', { name: 'Personagens', exact: true })).toBeChecked();
  await page.getByRole('radio', { name: '1 min' }).click();
  await button(page, 'Começar Quem sou eu?').click();

  await expect(page.getByRole('heading', { name: 'Ana, não olhe!' })).toBeVisible();
  await button(page, 'Mostrar personagem').click();
  await button(page, 'Próximo').click();
  await button(page, 'Mostrar personagem').click();
  await button(page, 'Começar o jogo').click();
  await vezDe(page, 'Ana');
  // QSE-01.4: o timer da vez espera "Começar".
  await expect(button(page, 'Começar')).toBeVisible();

  await button(page, 'Encerrar').click();
  await page.getByRole('button', { name: 'Encerrar', exact: true }).last().click();
  await expect(button(page, 'Quem sou eu?')).toBeVisible();
});
