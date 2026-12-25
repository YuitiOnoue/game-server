import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import {
  OFFLINE,
  countAlerts,
  createSession,
  openHome,
  openMenuTab,
  visibleText,
  undoMove,
} from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

const score = (page: Page, text: string) =>
  expect(page.getByLabel(text, { exact: true }).filter({ visible: true })).toBeVisible();

const letter = (page: Page) => page.getByRole('heading', { name: /^Letra [A-Z]$/ });

test('Stop: joga duas rodadas, confere, desfaz e entra no histórico', async ({ page }) => {
  await page.clock.install();
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia']);
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Stop', exact: true }).click();

  // STP-01.2: fica só com Nome e Time, categoria do grupo.
  for (const category of ['Animal', 'Comida', 'Objeto', 'Cor', 'Lugar']) {
    await page.getByRole('checkbox', { name: category, exact: true }).click();
  }
  await page.getByLabel('Nova categoria').fill('nome');
  await button(page, 'Adicionar categoria').click();
  await expect(visibleText(page, 'Essa categoria já está na lista.')).toBeVisible();
  await page.getByLabel('Nova categoria').fill('Time');
  await button(page, 'Adicionar categoria').click();
  await expect(page.getByRole('checkbox', { name: 'Time', exact: true })).toBeChecked();
  // STP-01.3: o tempo é editável, e as rodadas começam sem limite.
  for (let i = 0; i < 2; i++) await button(page, 'Diminuir tempo da rodada').click();
  await expect(page.getByLabel('tempo da rodada: 1:00')).toBeVisible();
  await page.getByRole('radio', { name: 'Número fixo' }).click();
  for (let i = 0; i < 3; i++) await button(page, 'Diminuir rodadas').click();
  await button(page, 'Começar Stop').click();

  // STP-02: a letra aparece e o tempo já corre; trocar a letra recomeça o tempo.
  await expect(visibleText(page, 'Rodada 1 de 2')).toBeVisible();
  await button(page, 'Sortear letra').click();
  const first = await letter(page).getAttribute('aria-label');
  await page.clock.fastForward(20_000);
  await expect(visibleText(page, '0:40')).toBeVisible();
  await button(page, 'Sortear outra letra').click();
  await expect(letter(page)).not.toHaveAttribute('aria-label', first!);
  await expect(visibleText(page, '1:00')).toBeVisible();

  // STP-02.4: sair e voltar mantém a letra, com o tempo parado.
  await page.goBack();
  await button(page, 'Continuar Stop').click();
  await expect(letter(page)).toBeVisible();
  await expect(button(page, 'Retomar')).toBeVisible();

  // STP-04.2: desfazer o "Encerrar" no meio da escrita volta com o tempo parado.
  await button(page, 'Sortear outra letra').click();
  await expect(button(page, 'Pausar')).toBeVisible();
  await button(page, 'Encerrar').click();
  await button(page, 'Encerrar sem vencedor').click();
  await expect(button(page, 'Encerrar')).toHaveCount(0);
  await expect(button(page, 'Ver evolução do placar')).toBeVisible();
  await undoMove(page, 'Desfazer fim da partida');
  await expect(letter(page)).toBeVisible();
  await expect(button(page, 'Começar')).toBeVisible();
  await expect(button(page, 'Pausar')).toHaveCount(0);

  // STP-03: uma categoria por vez.
  await button(page, 'Stop!').click();
  await expect(page.getByRole('heading', { name: /^Nome com [A-Z]$/ })).toBeVisible();
  await page.getByRole('radio', { name: 'Bia: 5 pontos' }).click();
  await button(page, 'Próxima categoria').click();
  await expect(page.getByRole('heading', { name: /^Time com [A-Z]$/ })).toBeVisible();
  await page.getByRole('radio', { name: 'Bia: 0 pontos' }).click();
  await button(page, 'Categoria anterior').click();
  await expect(page.getByRole('radio', { name: 'Bia: 5 pontos' })).toBeChecked();
  await button(page, 'Próxima categoria').click();
  await button(page, 'Fechar rodada').click();
  await expect(visibleText(page, 'Rodada 2 de 2')).toBeVisible();
  await score(page, 'Ana: 20 pontos');
  await score(page, 'Bia: 5 pontos');

  // STP-04.2: desfazer volta para a conferência.
  await undoMove(page, 'Desfazer fim da rodada');
  await expect(page.getByRole('radio', { name: 'Bia: 0 pontos' })).toBeChecked();
  await button(page, 'Fechar rodada').click();

  // STP-04.1: fechar a última rodada encerra a partida.
  await button(page, 'Sortear letra').click();
  await button(page, 'Stop!').click();
  await button(page, 'Próxima categoria').click();
  await button(page, 'Fechar rodada e ver o resultado').click();
  await expect(visibleText(page, 'Ana venceu!')).toBeVisible();
  await score(page, '1º Ana: 40 pontos');
  await score(page, '2º Bia: 25 pontos');

  // STP-01.5: jogar de novo traz a mesma configuração.
  await button(page, 'Jogar de novo').click();
  await expect(page.getByRole('checkbox', { name: 'Time', exact: true })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Cor', exact: true })).not.toBeChecked();
  await page.goBack();
  await openMenuTab(page, 'Sessão');
  await button(page, 'Histórico de partidas').click();
  await expect(visibleText(page, 'Stop')).toBeVisible();
});

test('Stop sem número de rodadas: pergunta no fim de cada uma se continua ou encerra', async ({
  page,
}) => {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia']);
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Stop', exact: true }).click();
  for (const category of ['Animal', 'Comida', 'Objeto', 'Cor', 'Lugar']) {
    await page.getByRole('checkbox', { name: category, exact: true }).click();
  }
  await expect(page.getByRole('radio', { name: 'Sem limite' })).toBeChecked();
  await expect(button(page, 'Diminuir rodadas')).toHaveCount(0);
  await button(page, 'Começar Stop').click();

  // STP-01.7: a primeira rodada começa sem pergunta e sem "de N".
  await expect(visibleText(page, 'Rodada 1')).toBeVisible();
  await button(page, 'Sortear letra').click();
  await button(page, 'Stop!').click();
  await page.getByRole('radio', { name: 'Bia: 5 pontos' }).click();
  await button(page, 'Fechar rodada').click();
  await expect(page.getByRole('heading', { name: 'Mais uma rodada?' })).toBeVisible();
  await score(page, 'Ana: 10 pontos');

  // Continuar já sorteia a letra.
  await button(page, 'Mais uma rodada').click();
  await expect(letter(page)).toBeVisible();
  await button(page, 'Stop!').click();
  await button(page, 'Fechar rodada').click();
  await button(page, 'Encerrar e ver o resultado').click();
  await expect(visibleText(page, 'Ana venceu!')).toBeVisible();
  await score(page, '1º Ana: 20 pontos');

  // Desfazer o fim volta para a pergunta.
  await undoMove(page, 'Desfazer fim da partida');
  await expect(page.getByRole('heading', { name: 'Mais uma rodada?' })).toBeVisible();
  await button(page, 'Encerrar e ver o resultado').click();

  // STP-01.5: a próxima já vem sem limite.
  await button(page, 'Jogar de novo').click();
  await expect(page.getByRole('radio', { name: 'Sem limite' })).toBeChecked();
});

test('Stop: o tempo da rodada toca ou só vibra, e a escolha volta na próxima (STP-01.8)', async ({
  page,
}) => {
  const alerts = await countAlerts(page);
  await page.clock.install();
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia']);
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Stop', exact: true }).click();
  const timer = page.getByRole('checkbox', { name: 'Usar timer na rodada' });
  const sound = page.getByRole('checkbox', { name: 'Som no fim da rodada' });

  // STP-01.3: sem timer não há tempo nem som para escolher; ao ligar de novo, o tempo volta.
  await button(page, 'Diminuir tempo da rodada').click();
  await timer.click();
  await expect(button(page, 'Diminuir tempo da rodada')).toHaveCount(0);
  await expect(sound).toHaveCount(0);
  await timer.click();
  await expect(page.getByLabel('tempo da rodada: 1:30')).toBeVisible();
  await expect(sound).toBeChecked();
  await button(page, 'Começar Stop').click();
  await button(page, 'Sortear letra').click();
  await expect(button(page, 'Pausar')).toBeVisible();
  await page.clock.fastForward(91_000);
  await expect(visibleText(page, 'Tempo esgotado!')).toBeVisible();
  await expect.poll(alerts).toEqual({ sound: 1, vibrate: 1 });

  await button(page, 'Encerrar').click();
  await button(page, 'Encerrar sem vencedor').click();
  await button(page, 'Jogar de novo').click();
  await sound.click();
  await button(page, 'Começar Stop').click();
  await button(page, 'Sortear letra').click();
  await expect(button(page, 'Pausar')).toBeVisible();
  await page.clock.fastForward(91_000);
  await expect(visibleText(page, 'Tempo esgotado!')).toBeVisible();
  await expect.poll(alerts).toEqual({ sound: 1, vibrate: 2 });

  await button(page, 'Encerrar').click();
  await button(page, 'Encerrar sem vencedor').click();
  await button(page, 'Jogar de novo').click();
  await expect(sound).not.toBeChecked();
});
