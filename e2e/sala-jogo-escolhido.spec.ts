import type { Page } from '@playwright/test';

import { expect, test, type NewContext } from './fixtures';
import { ONLINE, createSession, openHome, openMenuTab, visibleText } from './helpers';
import { seeRole } from './swipe';

test.skip(({ browserName }) => browserName !== 'chromium', 'Mesmo navegador dos testes da sala.');

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
const game = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true });

/** Ana abre a sala, e Bia entra. */
async function openRoom(page: Page, newContext: NewContext, baseURL: string | undefined) {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio', 'Davi']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
  const bia = await (await newContext({ baseURL })).newPage();
  await bia.goto(`/s/${code}`);
  await button(bia, 'Bia').click();
  return bia;
}

test('RF-14.17: o convidado vê o jogo escolhido e, durante o jogo, "Como se joga"', async ({
  page,
  newContext,
  baseURL,
}) => {
  const bia = await openRoom(page, newContext, baseURL);
  const semJogo = bia.getByText('O anfitrião vai começar o próximo jogo.');
  await expect(semJogo).toBeVisible();

  // O jogo que já vem marcado aparece na hora. LOC-09: o Local secreto tem a própria
  // descrição.
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await expect(game(page, 'Local secreto')).toBeChecked();
  await expect(bia.getByText('Próximo jogo')).toBeVisible();
  await expect(heading(bia, 'Local secreto')).toBeVisible();
  await expect(bia.getByText(/o mesmo lugar secreto, menos o impostor/)).toBeVisible();
  await expect(semJogo).toHaveCount(0);
  await game(page, 'Impostor').click();
  await expect(heading(bia, 'Impostor')).toBeVisible();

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

test('LOC-09.4: com o Local secreto começado, "Como se joga" é o dele', async ({
  page,
  newContext,
  baseURL,
}) => {
  const bia = await openRoom(page, newContext, baseURL);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await game(page, 'Local secreto').click();
  await button(page, 'Começar Local secreto').click();
  await button(bia, 'Local secreto. Como se joga').click();
  await expect(bia.getByText(/o mesmo lugar secreto, menos o impostor/)).toBeVisible();
  // Depois de ver o papel, a espera dos outros continua no Local secreto.
  await seeRole(bia, { hint: null });
  await expect(bia.getByText('Papel visto. Esperando os outros.')).toBeVisible();
  await expect(button(bia, 'Local secreto. Como se joga')).toBeVisible();
});
