import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText, undoMove } from './helpers';
import { swipe } from './swipe';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

const score = (page: Page, team: string, points: string) =>
  expect(
    page.getByLabel(`${team}: ${points}`, { exact: true }).filter({ visible: true }),
  ).toBeVisible();

/** Sorteia os times pelo atalho da tela e volta para ela (PRO-01.1). */
async function openGame(page: Page) {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio', 'Duda']);
  await button(page, 'Palavra proibida').click();
  await expect(button(page, 'Começar Palavra proibida')).toBeDisabled();
  await button(page, 'Sortear times').click();
  await button(page, 'Sortear').click();
  await button(page, 'Voltar para Palavra proibida').click();
}

test('Palavra proibida: joga uma rodada, confere, desfaz e entra no histórico', async ({
  page,
}) => {
  await page.clock.install();
  await openGame(page);
  await page.getByRole('radio', { name: '30 s' }).click();
  await button(page, 'Diminuir rodadas').click();
  await button(page, 'Diminuir rodadas').click();
  await button(page, 'Começar Palavra proibida').click();

  // PRO-02: deslizar mostra a palavra e já começa o tempo.
  await expect(page.getByRole('heading', { name: /\(Time 1\)$/ })).toBeVisible();
  await swipe(page);
  await expect(visibleText(page, 'Não pode falar:')).toBeVisible();
  await button(page, 'Acertou').click();
  await button(page, 'Acertou').click();
  await button(page, 'Falou proibida').click();
  await button(page, 'Pular').click();
  await expect(visibleText(page, /· 2 acertos$/)).toBeVisible();

  // PRO-03.6: sair pausa e esconde a palavra; a vez continua de onde parou.
  await page.goBack();
  await button(page, 'Continuar Palavra proibida').click();
  await expect(visibleText(page, /^Vez pausada/)).toBeVisible();
  await expect(visibleText(page, 'Não pode falar:')).toHaveCount(0);
  await button(page, 'Continuar').click();
  await expect(visibleText(page, 'Não pode falar:')).toBeVisible();

  // PRO-04: o tempo acaba, a última palavra vira acerto e os pontos entram.
  await page.clock.fastForward(31_000);
  await expect(visibleText(page, 'Tempo esgotado!')).toBeVisible();
  await expect(visibleText(page, 'Time 1: 1 ponto nesta vez')).toBeVisible();
  await page.getByRole('radio', { name: 'Acertou' }).last().click();
  await expect(visibleText(page, 'Time 1: 2 pontos nesta vez')).toBeVisible();
  await button(page, 'Confirmar e passar a vez').click();
  await score(page, 'Time 1', '2 pontos');

  // PRO-05.2: desfazer volta para a conferência.
  await undoMove(page, 'Desfazer passagem de vez');
  await expect(visibleText(page, 'Time 1: 2 pontos nesta vez')).toBeVisible();
  await button(page, 'Confirmar e passar a vez').click();

  // PRO-05.1: a última vez da última rodada encerra a partida.
  await expect(page.getByRole('heading', { name: /\(Time 2\)$/ })).toBeVisible();
  await swipe(page);
  await expect(visibleText(page, 'Não pode falar:')).toBeVisible();
  await page.clock.fastForward(31_000);
  await button(page, 'Confirmar e ver o resultado').click();
  await expect(visibleText(page, 'Time 1 venceu!')).toBeVisible();
  await score(page, '1º Time 1', '2 pontos');
  await score(page, '2º Time 2', '0 pontos');

  await button(page, 'Voltar ao menu').click();
  await expect(button(page, 'Palavra proibida')).toBeVisible();
  await openMenuTab(page, 'Sessão');
  await button(page, 'Histórico de partidas').click();
  await expect(visibleText(page, 'Palavra proibida')).toBeVisible();
});

test('Palavra proibida: encerrar sem vencedor e jogar de novo', async ({ page }) => {
  await openGame(page);
  await button(page, 'Começar Palavra proibida').click();
  await expect(button(page, 'Ver evolução do placar')).toBeVisible();
  await expect(button(page, 'Encerrar')).toBeVisible();
  await swipe(page);
  // Com a palavra na tela, o topo fica sem ícones; na pausa, só dá para encerrar.
  await expect(button(page, 'Pausar')).toBeVisible();
  await expect(button(page, 'Encerrar')).toHaveCount(0);
  await expect(button(page, 'Ver evolução do placar')).toHaveCount(0);
  await button(page, 'Pausar').click();
  await expect(button(page, 'Ver evolução do placar')).toHaveCount(0);
  await button(page, 'Encerrar').click();
  await button(page, 'Encerrar sem vencedor').click();
  await expect(visibleText(page, 'Placar ao encerrar')).toBeVisible();
  await expect(button(page, 'Encerrar')).toHaveCount(0);
  await expect(button(page, 'Ver evolução do placar')).toBeVisible();
  // PRO-05.2: desfazer volta para a vez pausada, sem mostrar a palavra.
  await button(page, 'Desfazer').click();
  await expect(visibleText(page, /^Vez pausada/)).toBeVisible();
  await expect(visibleText(page, 'Não pode falar:')).toHaveCount(0);
  await button(page, 'Encerrar').click();
  await button(page, 'Encerrar sem vencedor').click();
  await button(page, 'Jogar de novo').click();
  await expect(button(page, 'Começar Palavra proibida')).toBeEnabled();
});
