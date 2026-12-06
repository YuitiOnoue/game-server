import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';

const PLAYERS = ['Ana', 'Bruno', 'Carla', 'Duda'];

/** Times exibidos na tela de resultado, como listas de nomes. */
async function resultTeams(page: Page): Promise<string[][]> {
  // Espera a tela de resultado abrir antes de ler os times.
  await expect(visibleText(page, 'Voltar ao menu')).toBeVisible();
  const labels = await page
    .getByLabel(/^Time \d+: /)
    .filter({ visible: true })
    .all();
  const teams: string[][] = [];
  for (const label of labels) {
    const text = (await label.getAttribute('aria-label')) ?? '';
    teams.push(
      text
        .replace(/^Time \d+: /, '')
        .split(', ')
        .filter((name) => name !== 'sem jogadores'),
    );
  }
  return teams;
}

test.describe('Sortear times (RF-02)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Truco', PLAYERS);
  });

  test('sorteio aleatório usa todos os jogadores e aparece no menu', async ({ page }) => {
    await page.getByText('Sortear times').click();
    await page.getByRole('button', { name: 'Sortear', exact: true }).click();

    await expect(visibleText(page, 'Voltar ao menu')).toBeVisible();
    const teams = await resultTeams(page);
    expect(teams).toHaveLength(2);
    expect(teams.map((t) => t.length)).toEqual([2, 2]);
    expect(teams.flat().sort()).toEqual([...PLAYERS].sort());

    // Resultado só oferece voltar ao menu (sem ressortear).
    await expect(page.getByRole('button', { name: 'Sortear', exact: true })).toHaveCount(0);
    await page.getByText('Voltar ao menu').click();
    await expect(visibleText(page, 'Último sorteio')).toBeVisible();
    await expect(page.getByLabel(/^Time 1: /).filter({ visible: true })).toBeVisible();
  });

  test('divisão desigual pede confirmação', async ({ page }) => {
    await page.getByText('Sortear times').click();
    await page.getByLabel('Aumentar número de times').click();
    await expect(visibleText(page, '3 times · 2 / 1 / 1 jogadores')).toBeVisible();
    await page.getByRole('button', { name: 'Sortear', exact: true }).click();

    await expect(page.getByText('Times desiguais')).toBeVisible();
    await page.getByRole('button', { name: 'Ajustar' }).click();
    await expect(page.getByText('Times desiguais')).toHaveCount(0);

    await page.getByRole('button', { name: 'Sortear', exact: true }).click();
    await page.getByRole('button', { name: 'Continuar' }).click();
    const teams = await resultTeams(page);
    expect(teams.map((t) => t.length).sort()).toEqual([1, 1, 2]);
  });

  test('respeita restrições, que ficam salvas para o próximo sorteio', async ({ page }) => {
    await page.getByText('Sortear times').click();
    // Ana fixa no Time 2; Bruno e Carla sempre juntos.
    await page
      .getByRole('radiogroup', { name: 'Fixar Ana' })
      .getByRole('radio', { name: 'Time 2' })
      .click();
    await page.getByRole('checkbox', { name: 'Sempre juntos: Bruno' }).click();
    await page.getByRole('checkbox', { name: 'Sempre juntos: Carla' }).click();
    await page.getByRole('button', { name: 'Adicionar grupo em Sempre juntos' }).click();
    await expect(visibleText(page, 'Bruno + Carla')).toBeVisible();

    for (let round = 0; round < 3; round++) {
      await page.getByRole('button', { name: 'Sortear', exact: true }).click();
      const teams = await resultTeams(page);
      expect(teams[1]).toContain('Ana');
      const brunoTeam = teams.findIndex((t) => t.includes('Bruno'));
      expect(teams[brunoTeam]).toContain('Carla');
      await page.getByText('Voltar ao menu').click();
      await page.getByText('Sortear times').click();
      // Restrições continuam preenchidas.
      await expect(visibleText(page, 'Bruno + Carla')).toBeVisible();
      await expect(
        page.getByRole('radiogroup', { name: 'Fixar Ana' }).getByRole('radio', { name: 'Time 2' }),
      ).toBeChecked();
    }
  });

  test('restrição impossível mostra aviso e não sorteia', async ({ page }) => {
    await page.getByText('Sortear times').click();
    for (const name of ['Ana', 'Bruno', 'Carla']) {
      await page.getByRole('checkbox', { name: `Sempre separados: ${name}` }).click();
    }
    await page.getByRole('button', { name: 'Adicionar grupo em Sempre separados' }).click();
    await page.getByRole('button', { name: 'Sortear', exact: true }).click();
    await expect(
      visibleText(page, 'Um grupo "sempre separados" tem mais jogadores do que times.'),
    ).toBeVisible();
    await expect(visibleText(page, 'Voltar ao menu')).toHaveCount(0);
  });

  test('modo manual exige todos atribuídos e monta os times escolhidos', async ({ page }) => {
    await page.getByText('Sortear times').click();
    await page.getByRole('radio', { name: 'Manual' }).click();
    await page.getByRole('button', { name: 'Confirmar times' }).click();
    await expect(visibleText(page, 'Escolha um time para todos os jogadores.')).toBeVisible();

    const pick = (player: string, team: string) =>
      page
        .getByRole('radiogroup', { name: `Time de ${player}` })
        .getByRole('radio', { name: team })
        .click();
    await pick('Ana', 'Time 1');
    await pick('Bruno', 'Time 2');
    await pick('Carla', 'Time 2');
    await pick('Duda', 'Time 1');
    await page.getByRole('button', { name: 'Confirmar times' }).click();

    expect(await resultTeams(page)).toEqual([
      ['Ana', 'Duda'],
      ['Bruno', 'Carla'],
    ]);
  });

  test('remover jogador o tira do último sorteio (RF-01.7)', async ({ page }) => {
    await page.getByText('Sortear times').click();
    await page.getByRole('radio', { name: 'Manual' }).click();
    for (const [player, team] of [
      ['Ana', 'Time 1'],
      ['Bruno', 'Time 1'],
      ['Carla', 'Time 2'],
      ['Duda', 'Time 2'],
    ]) {
      await page
        .getByRole('radiogroup', { name: `Time de ${player}` })
        .getByRole('radio', { name: team })
        .click();
    }
    await page.getByRole('button', { name: 'Confirmar times' }).click();
    await page.getByText('Voltar ao menu').click();

    await openMenuTab(page, 'Sessão');
    await page.getByText('Jogadores', { exact: true }).click();
    await page.getByLabel('Remover Bruno').click();
    await page.goBack();
    await openMenuTab(page, 'Jogar');
    await expect(page.getByLabel('Time 1: Ana').filter({ visible: true })).toBeVisible();
    await expect(page.getByLabel('Time 2: Carla, Duda').filter({ visible: true })).toBeVisible();
  });

  test('modo ranqueado aparece depois de uma partida e equilibra os times (RF-02.3)', async ({
    page,
  }) => {
    await page.getByText('Sortear times').click();
    await expect(page.getByRole('radio', { name: 'Ranqueado' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Sortear', exact: true }).click();
    await page.getByText('Voltar ao menu').click();

    // Partida "Truco" por jogador: Ana 10, Bruno 9, Carla 1, Duda 0.
    await page.getByText('Nova partida').click();
    await page.getByLabel('Nome do jogo').fill('Truco');
    await page.getByRole('radio', { name: 'Manual' }).click();
    await page.getByRole('button', { name: 'Começar partida' }).click();
    for (const [name, points] of [
      ['Ana', '10'],
      ['Bruno', '9'],
      ['Carla', '1'],
    ]) {
      await page.getByLabel(new RegExp(`^Pontos de ${name}: 0`)).click();
      await page.getByRole('textbox', { name: 'Pontos da rodada' }).fill(points);
      await page
        .getByRole('button', { name: 'Salvar', exact: true })
        .filter({ visible: true })
        .click();
    }
    await page.getByRole('button', { name: 'Encerrar partida' }).filter({ visible: true }).click();
    await page
      .getByRole('button', { name: 'Encerrar', exact: true })
      .filter({ visible: true })
      .click();
    await expect(visibleText(page, 'Partida encerrada')).toBeVisible();
    await page.getByRole('button', { name: 'Voltar ao menu' }).filter({ visible: true }).click();

    await page.getByText('Sortear times').filter({ visible: true }).click();
    await page.getByRole('radio', { name: 'Ranqueado' }).click();
    await expect(page.getByRole('radio', { name: 'Truco, 1 partida' })).toBeChecked();
    await page.getByRole('button', { name: 'Sortear', exact: true }).click();

    const teams = await resultTeams(page);
    // Ana (mais forte) fica com Duda (mais fraca).
    expect(teams.find((t) => t.includes('Ana'))?.sort()).toEqual(['Ana', 'Duda']);
    await expect(visibleText(page, /^Equilibrado por Truco/)).toBeVisible();
  });
});
