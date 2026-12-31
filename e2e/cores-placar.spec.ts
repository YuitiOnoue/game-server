import type { Locator } from '@playwright/test';

import { expect, test } from './fixtures';
import {
  OFFLINE,
  addPlayers,
  createSession,
  openHome,
  openMenuTab,
  openRules,
  visibleText,
} from './helpers';

/** Peão ao lado do nome no placar da partida. */
const scorePawn = (name: Locator) => name.locator('../..').getByTestId('player-pawn');
const PAWN_BLUE = 'rgb(29, 78, 216)';
const PAWN_ORANGE = 'rgb(194, 65, 12)';

test('repete a cor do jogador na sessão, no sorteio e na partida após reordenar (RF-01.15)', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 360, height: 720 });
  await openHome(page);
  await visibleText(page, 'Nova sessão').click();
  await addPlayers(page, ['Ana', 'Bruno', 'Carla', 'Duda']);

  const blue = 'rgb(37, 125, 224)';
  const orange = 'rgb(244, 114, 48)';
  const rowColor = (name: string) =>
    page.getByRole('button', { name, exact: true }).locator('..').getByTestId('player-color-mark');
  await expect(rowColor('Ana')).toHaveCSS('background-color', blue);
  await expect(rowColor('Bruno')).toHaveCSS('background-color', orange);
  await page.getByRole('button', { name: 'Começar sessão' }).click();

  // No menu, a cor é a do peão, no tom que dá contraste à inicial branca.
  const anaPawn = () => visibleText(page, /^Ana$/).locator('..').getByTestId('player-pawn');
  const anaColor = () => visibleText(page, /^Ana$/).locator('..').getByTestId('player-color-mark');
  await expect(anaPawn()).toHaveCSS('background-color', PAWN_BLUE);
  await openMenuTab(page, 'Sessão');
  await page.getByRole('button', { name: 'Jogadores', exact: true }).click();
  await page.getByRole('button', { name: 'Mover Ana para baixo' }).click();
  await expect(rowColor('Ana')).toHaveCSS('background-color', blue);
  await expect(rowColor('Bruno')).toHaveCSS('background-color', orange);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await expect(anaPawn()).toHaveCSS('background-color', PAWN_BLUE);

  await page.getByRole('button', { name: 'Sortear times', exact: true }).click();
  const member = page.getByRole('checkbox', { name: 'Sempre juntos: Ana' });
  await expect(member.getByTestId('player-color-mark')).toHaveCSS('background-color', blue);
  await member.click();
  await expect(member).toBeChecked();
  await expect(member.getByTestId('player-color-mark')).toHaveCSS(
    'border-top-color',
    'rgb(255, 255, 255)',
  );
  await page.getByRole('button', { name: 'Fixar jogador', exact: true }).click();
  const drawRow = page.getByRole('radio', { name: 'Ana no sorteio' }).locator('..');
  await expect(drawRow.getByTestId('player-color-mark')).toHaveCSS('background-color', blue);
  await page.getByRole('button', { name: 'Sortear', exact: true }).click();
  // Até o resultado abrir, a tela do sorteio ainda mostra a Ana mais de uma vez.
  await expect(page.getByRole('button', { name: 'Voltar ao menu', exact: true })).toBeVisible();
  await expect(drawRow).toBeHidden();
  await expect(anaColor()).toHaveCSS('background-color', blue);

  await page.getByRole('button', { name: 'Voltar ao menu', exact: true }).click();
  const drawnTeam = page.getByLabel(/^Time \d+: .*Ana/).filter({ visible: true });
  await expect(
    drawnTeam.getByText('Ana', { exact: true }).locator('..').getByTestId('player-pawn'),
  ).toHaveCSS('background-color', PAWN_BLUE);
  await page.getByRole('button', { name: OFFLINE, exact: true }).click();
  await openRules(page);
  await page.getByRole('radio', { name: 'Sem turno' }).click();
  await page.getByRole('button', { name: 'Começar partida' }).click();
  await expect(scorePawn(visibleText(page, /^Ana$/))).toHaveCSS('background-color', PAWN_BLUE);
});

test('mantém as cores nas linhas, no diálogo e no gráfico com nove jogadores (RF-05.14)', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openHome(page);
  await createSession(page, 'Noite', [
    'Ana',
    'Bruno',
    'Carla',
    'Duda',
    'Eva',
    'Felipe',
    'Gabi',
    'Hugo',
    'Iara',
  ]);
  await visibleText(page, 'Partida offline').click();
  await openRules(page);
  await page.getByRole('radio', { name: 'Sem turno' }).click();
  await page.getByRole('checkbox', { name: 'Alterar pontuação ao fechar rodada' }).click();
  await page.getByRole('button', { name: 'Começar partida' }).click();

  const blue = 'rgb(37, 125, 224)';
  await expect(scorePawn(visibleText(page, /^Ana$/))).toHaveCSS('background-color', PAWN_BLUE);
  await expect(scorePawn(visibleText(page, /^Hugo$/))).toHaveCSS(
    'background-color',
    'rgb(185, 28, 28)',
  );
  const iara = visibleText(page, /^Iara$/);
  await expect(iara).toHaveCSS('color', 'rgb(16, 35, 61)');
  await expect(scorePawn(iara)).toHaveCSS('background-color', PAWN_BLUE);
  await expect(scorePawn(iara)).toHaveText('I');
  await page.getByRole('button', { name: 'Dar 1 ponto a Iara' }).click();

  await page.getByRole('button', { name: 'Fechar rodada', exact: true }).click();
  const dialog = page.getByRole('alert', { name: 'Fechar a rodada 1?' });
  const iaraAjuste = dialog.getByText('Iara', { exact: true });
  await iaraAjuste.scrollIntoViewIfNeeded();
  await expect(iaraAjuste).toBeInViewport();
  await expect(iaraAjuste.locator('../..').getByTestId('player-color-mark')).toHaveCSS(
    'background-color',
    blue,
  );
  await page.getByRole('button', { name: 'Confirmar e fechar' }).click();

  await page.getByRole('button', { name: 'Encerrar partida', exact: true }).click();
  await page.getByRole('button', { name: 'Encerrar', exact: true }).click();
  await expect(scorePawn(visibleText(page, /^1º Iara$/))).toHaveCSS('background-color', PAWN_BLUE);
  await expect(scorePawn(visibleText(page, /^2º Ana$/))).toHaveCSS('background-color', PAWN_BLUE);
  await page.getByRole('button', { name: 'Ver evolução do placar' }).click();

  const lines = page.getByLabel(/^Gráfico da evolução do placar/).locator('polyline');
  await expect(lines).toHaveCount(8);
  await expect(lines.first()).toHaveCSS('stroke', blue);
  await expect(lines.last()).toHaveCSS('stroke', blue);
  await expect(lines.first()).toHaveCSS('stroke-dasharray', 'none');
  await expect(lines.last()).toHaveAttribute('stroke-dasharray', '3,3');
  await expect(
    visibleText(page, /^Iara$/)
      .locator('..')
      .locator('line'),
  ).toHaveAttribute('stroke-dasharray', '3,3');
});

test('mantém as cores dos times no tema escuro e no diálogo estreito (RF-05.14)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bruno', 'Carla', 'Duda']);
  await visibleText(page, 'Partida offline').click();
  await openRules(page);
  await page.getByRole('radio', { name: 'Sem turno' }).click();
  await page.getByRole('radio', { name: 'Por time' }).click();
  await page.getByRole('checkbox', { name: 'Alterar pontuação ao fechar rodada' }).click();
  await page.getByRole('button', { name: 'Sortear times' }).click();
  await page.getByRole('button', { name: 'Sortear', exact: true }).click();
  await page.getByRole('button', { name: 'Voltar para Partida offline' }).click();
  await page.getByRole('button', { name: 'Começar partida' }).click();

  const blue = 'rgb(51, 140, 237)';
  const orange = 'rgb(231, 102, 36)';
  const time1 = visibleText(page, /^Time 1$/);
  await expect(time1).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(scorePawn(time1)).toHaveCSS('background-color', PAWN_BLUE);
  await expect(scorePawn(time1)).toHaveText('1');
  await expect(scorePawn(visibleText(page, /^Time 2$/))).toHaveCSS('background-color', PAWN_ORANGE);

  await page.getByRole('button', { name: 'Fechar rodada', exact: true }).click();
  const dialog = page.getByRole('alert', { name: 'Fechar a rodada 1?' });
  const time1Ajuste = dialog.getByText('Time 1', { exact: true });
  await expect(time1Ajuste).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(time1Ajuste.locator('../..').getByTestId('player-color-mark')).toHaveCSS(
    'background-color',
    blue,
  );
  const time2Ajuste = dialog.getByText('Time 2', { exact: true });
  await expect(time2Ajuste.locator('../..').getByTestId('player-color-mark')).toHaveCSS(
    'background-color',
    orange,
  );
  await dialog.getByRole('button', { name: 'Aumentar ajuste de Time 2' }).click();
  await dialog.getByRole('button', { name: 'Confirmar e fechar' }).click();
  await expect(page.getByLabel(/^Pontos de Time 2: 1/)).toBeVisible();

  await page.getByRole('button', { name: 'Ver evolução do placar' }).click();
  const lines = page.getByLabel(/^Gráfico da evolução do placar/).locator('polyline');
  await expect(lines).toHaveCount(2);
  await expect(lines.first()).toHaveCSS('stroke', blue);
  await expect(lines.last()).toHaveCSS('stroke', orange);
});

test('a cor acompanha a vez atual e o passe do celular (RF-01.15)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bruno']);
  await visibleText(page, 'Partida offline').click();
  await page.getByRole('button', { name: 'Começar partida' }).click();
  const banner = page.getByTestId('turn-banner').filter({ hasText: 'Vez de', visible: true });
  await expect(banner).toHaveText('Vez deAnaPróximo: Bruno');
  await expect(banner).toHaveCSS('background-color', PAWN_BLUE);
  await page.getByRole('button', { name: 'Passar a vez' }).click();
  const handoff = visibleText(page, 'Passe o celular para').locator('..');
  await expect(handoff).toHaveText('Passe o celular paraBruno');
  await expect(handoff).toHaveCSS('background-color', PAWN_ORANGE);
  await page.getByRole('button', { name: 'Pronto' }).click();
  await expect(banner).toHaveText('Vez deBrunoPróximo: Ana');
  await expect(banner).toHaveCSS('background-color', PAWN_ORANGE);
});

test('o nome da vez cabe no painel em celular pequeno (RF-05.14)', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openHome(page);
  await createSession(page, 'Noite', ['WWWWWWWWWW', 'Maximiliano Bartolomeu']);
  await visibleText(page, 'Partida offline').click();
  await page.getByRole('button', { name: 'Começar partida' }).click();
  for (const name of ['WWWWWWWWWW', 'Maximiliano Bartolomeu']) {
    const title = page.getByLabel(`Vez de ${name}`);
    await expect(title).toBeVisible();
    // Cada palavra fica inteira na sua linha.
    const lines = await title.evaluate(
      (el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight),
    );
    expect(Math.round(lines)).toBeLessThanOrEqual(name.split(' ').length);
    if (name.startsWith('W')) {
      await page.getByRole('button', { name: 'Passar a vez' }).click();
      await page.getByRole('button', { name: 'Pronto' }).click();
    }
  }
});

test('nome de dez letras fica na linha dos botões em 360 px (RF-05.15)', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openHome(page);
  await createSession(page, 'Noite', ['Mariana', 'Wellington']);
  await visibleText(page, 'Partida offline').click();
  await page.getByRole('button', { name: 'Começar partida' }).click();
  for (const name of ['Mariana', 'Wellington']) {
    const button = page.getByRole('button', { name: `Dar 1 ponto a ${name}`, exact: true });
    const nameBox = (await visibleText(page, new RegExp(`^${name}$`))
      .last()
      .boundingBox())!;
    const buttonBox = (await button.boundingBox())!;
    const middle = nameBox.y + nameBox.height / 2;
    expect(middle).toBeGreaterThan(buttonBox.y);
    expect(middle).toBeLessThan(buttonBox.y + buttonBox.height);
  }
});
