import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, undoMove } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

test('preserva o resultado se outra partida livre já estiver ativa (RF-01.3, RF-11.2)', async ({
  page,
}) => {
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana', 'Bia']);
  const menu = page.url();
  await button(page, 'Nova partida').click();
  await button(page, 'Começar partida').click();
  await page.getByLabel('Dar 1 ponto a Ana').click();
  const previous = page.url();
  await button(page, 'Encerrar partida').click();
  await button(page, 'Encerrar').click();
  await button(page, 'Voltar ao menu').click();
  await button(page, 'Nova partida').click();
  await button(page, 'Começar partida').click();
  await page.getByLabel('Dar 1 ponto a Bia').click();

  await page.goto(previous);
  await undoMove(page, 'Desfazer fim da partida');
  await expect(page.getByText('Já há uma partida em andamento', { exact: true })).toBeVisible();
  await button(page, 'Abrir partida em andamento').click();
  await expect(page.getByLabel(/^Pontos de Bia: 1/)).toBeVisible();
  await page.goto(menu);
  await expect(button(page, 'Continuar partida')).toHaveCount(1);
  await button(page, 'Continuar partida').click();
  await expect(page.getByLabel(/^Pontos de Bia: 1/)).toBeVisible();
});
