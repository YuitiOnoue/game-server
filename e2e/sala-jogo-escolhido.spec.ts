import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ONLINE, createSession, openHome, openMenuTab, visibleText } from './helpers';

test.skip(({ browserName }) => browserName !== 'chromium', 'Mesmo navegador dos testes da sala.');

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
const game = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });

test('RF-14.17: o convidado vê o jogo escolhido e, durante o jogo, "Como se joga"', async ({
  page,
  newContext,
  baseURL,
}) => {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
  const bia = await (await newContext({ baseURL })).newPage();
  await bia.goto(`/s/${code}`);
  await button(bia, 'Bia').click();
  const semJogo = bia.getByText('O host vai começar o próximo jogo.');
  await expect(semJogo).toBeVisible();

  // O jogo que já vem marcado aparece na hora. Do preset do Impostor vai só o jogo.
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await expect(game(page, 'Impostor')).toBeChecked();
  await expect(bia.getByText('Próximo jogo')).toBeVisible();
  await expect(heading(bia, 'Impostor')).toBeVisible();
  await expect(semJogo).toHaveCount(0);

  await game(page, 'Quem sou eu?').click();
  await expect(heading(bia, 'Quem sou eu?')).toBeVisible();
  const resumo = bia.getByText(/^Cada um vê no próprio celular os personagens dos outros/);
  await expect(resumo).toBeVisible();
  await expect(heading(bia, 'Impostor')).toHaveCount(0);
  await bia.reload();
  await expect(heading(bia, 'Quem sou eu?')).toBeVisible();

  // Sair sem começar volta à espera comum.
  await page.goBack();
  await expect(semJogo).toBeVisible();
  await expect(heading(bia, 'Quem sou eu?')).toHaveCount(0);

  await button(page, ONLINE).click();
  await game(page, 'Quem sou eu?').click();
  await button(page, 'Começar Quem sou eu?').click();
  const comoSeJoga = button(bia, 'Quem sou eu?. Como se joga');
  await expect(comoSeJoga).toHaveAttribute('aria-expanded', 'false');
  await expect(bia.getByText('Próximo jogo')).toHaveCount(0);
  await expect(resumo).toHaveCount(0);
  await comoSeJoga.click();
  await expect(resumo).toBeVisible();
  await comoSeJoga.click();
  await expect(resumo).toHaveCount(0);
});
