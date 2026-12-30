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
  const pawnBlue = 'rgb(29, 78, 216)';
  const anaColor = () => visibleText(page, /^Ana$/).locator('..').getByTestId('player-color-mark');
  await expect(anaPawn()).toHaveCSS('background-color', pawnBlue);
  await openMenuTab(page, 'Sessão');
  await page.getByRole('button', { name: 'Jogadores', exact: true }).click();
  await page.getByRole('button', { name: 'Mover Ana para baixo' }).click();
  await expect(rowColor('Ana')).toHaveCSS('background-color', blue);
  await expect(rowColor('Bruno')).toHaveCSS('background-color', orange);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await expect(anaPawn()).toHaveCSS('background-color', pawnBlue);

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
  await expect(drawnTeam.getByText('●', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: OFFLINE, exact: true }).click();
  await openRules(page);
  await page.getByRole('radio', { name: 'Sem turno' }).click();
  await page.getByRole('button', { name: 'Começar partida' }).click();
  await expect(visibleText(page, /^Ana$/).locator('..')).toHaveCSS('border-left-color', blue);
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
  await expect(visibleText(page, /^Ana$/).locator('..')).toHaveCSS('border-left-color', blue);
  await expect(visibleText(page, /^Hugo$/).locator('..')).toHaveCSS(
    'border-left-color',
    'rgb(236, 70, 71)',
  );
  const iara = visibleText(page, /^Iara$/);
  await expect(iara).toHaveCSS('color', 'rgb(16, 35, 61)');
  await expect(iara.locator('..')).toHaveCSS('border-left-color', blue);
  await expect(iara.locator('..')).toHaveCSS('border-left-width', '4px');
  await page.getByRole('button', { name: 'Dar 1 ponto a Iara' }).click();

  await page.getByRole('button', { name: 'Fechar rodada', exact: true }).click();
  const dialog = page.getByRole('alert', { name: 'Fechar a rodada 1?' });
  const iaraAjuste = dialog.getByText('Iara', { exact: true });
  await iaraAjuste.scrollIntoViewIfNeeded();
  await expect(iaraAjuste).toBeInViewport();
  await expect(iaraAjuste.locator('..')).toHaveCSS('border-left-color', blue);
  await page.getByRole('button', { name: 'Confirmar e fechar' }).click();

  await page.getByRole('button', { name: 'Encerrar partida', exact: true }).click();
  await page.getByRole('button', { name: 'Encerrar', exact: true }).click();
  await expect(visibleText(page, /^1º Iara$/).locator('..')).toHaveCSS('border-left-color', blue);
  await expect(visibleText(page, /^2º Ana$/).locator('..')).toHaveCSS('border-left-color', blue);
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
  await expect(time1.locator('..')).toHaveCSS('border-left-color', blue);
  await expect(visibleText(page, /^Time 2$/).locator('..')).toHaveCSS('border-left-color', orange);

  await page.getByRole('button', { name: 'Fechar rodada', exact: true }).click();
  const dialog = page.getByRole('alert', { name: 'Fechar a rodada 1?' });
  const time1Ajuste = dialog.getByText('Time 1', { exact: true });
  await expect(time1Ajuste).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(time1Ajuste.locator('..')).toHaveCSS('border-left-color', blue);
  await expect(dialog.getByText('Time 2', { exact: true }).locator('..')).toHaveCSS(
    'border-left-color',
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
  await expect(
    page.getByLabel('Vez de Ana').locator('..').getByTestId('player-color-mark'),
  ).toHaveCSS('background-color', 'rgb(37, 125, 224)');
  await page.getByRole('button', { name: 'Passar a vez' }).click();
  await expect(visibleText(page, 'Passe o celular para')).toBeVisible();
  await expect(
    visibleText(page, 'Passe o celular para').locator('..').getByTestId('player-color-mark'),
  ).toHaveCSS('background-color', 'rgb(244, 114, 48)');
  await page.getByRole('button', { name: 'Pronto' }).click();
  await expect(
    page.getByLabel('Vez de Bruno').locator('..').getByTestId('player-color-mark'),
  ).toHaveCSS('background-color', 'rgb(244, 114, 48)');
});
