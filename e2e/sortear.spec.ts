import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, openRules, visibleText } from './helpers';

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

  test('abrir não grava no banco; mudar uma opção grava e continua ao voltar (RF-02.5)', async ({
    page,
  }) => {
    await page.evaluate(() => {
      const counts = { reads: 0, writes: 0 };
      Object.assign(window, { dbCounts: counts });
      const post = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (this: Worker, ...args: unknown[]) {
        const source = (args[0] as { data?: { source?: string } }).data?.source ?? '';
        if (/^select/i.test(source)) counts.reads++;
        if (/^(insert|update|delete)/i.test(source)) counts.writes++;
        return post.apply(this, args as Parameters<typeof post>);
      };
    });
    const counts = () =>
      page.evaluate(
        () => (window as unknown as { dbCounts: { reads: number; writes: number } }).dbCounts,
      );
    const open = () =>
      page
        .getByRole('button', { name: 'Sortear times', exact: true })
        .filter({ visible: true })
        .click();

    await open();
    await expect(visibleText(page, '2 times · 2 / 2 jogadores')).toBeVisible();
    const opened = await counts();
    expect(opened.reads).toBeGreaterThan(0);
    expect(opened.writes).toBe(0);

    await page.getByLabel('Aumentar número de times').click();
    await expect(visibleText(page, '3 times · 2 / 1 / 1 jogadores')).toBeVisible();
    expect((await counts()).writes).toBe(1);

    await page.goBack();
    await open();
    await expect(visibleText(page, '3 times · 2 / 1 / 1 jogadores')).toBeVisible();
    expect((await counts()).writes).toBe(1);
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
    // Fixar jogador começa recolhido: todos entram no sorteio.
    await expect(visibleText(page, 'Todos entram no sorteio.')).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: 'Fixar Ana' })).toHaveCount(0);
    // Ana fixa no Time 2; Bruno e Carla sempre juntos.
    await page.getByRole('button', { name: 'Fixar jogador' }).click();
    await page
      .getByRole('radiogroup', { name: 'Fixar Ana' })
      .getByRole('radio', { name: 'Time 2' })
      .click();
    await page.getByRole('checkbox', { name: 'Sempre juntos: Bruno' }).click();
    await page.getByRole('checkbox', { name: 'Sempre juntos: Carla' }).click();
    await page.getByRole('button', { name: 'Adicionar grupo em Sempre juntos' }).click();
    await expect(
      page.getByLabel('Bruno + Carla', { exact: true }).filter({ visible: true }),
    ).toBeVisible();

    for (let round = 0; round < 3; round++) {
      await page.getByRole('button', { name: 'Sortear', exact: true }).click();
      const teams = await resultTeams(page);
      expect(teams[1]).toContain('Ana');
      const brunoTeam = teams.findIndex((t) => t.includes('Bruno'));
      expect(teams[brunoTeam]).toContain('Carla');
      await page.getByText('Voltar ao menu').click();
      await page.getByText('Sortear times').click();
      // Restrições continuam preenchidas.
      await expect(
        page.getByLabel('Bruno + Carla', { exact: true }).filter({ visible: true }),
      ).toBeVisible();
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

  /** Fixa cada jogador no time indicado, abrindo "Fixar jogador" (RF-02.2). */
  async function fixAll(page: Page, assignment: [string, string][]) {
    await page.getByRole('button', { name: 'Fixar jogador' }).click();
    for (const [player, team] of assignment) {
      await page
        .getByRole('radiogroup', { name: `Fixar ${player}` })
        .getByRole('radio', { name: team })
        .click();
    }
  }

  test('com todos fixos, monta os times escolhidos sem sorteio (RF-02.2)', async ({ page }) => {
    await page.getByText('Sortear times').click();
    await expect(page.getByRole('radio', { name: 'Manual' })).toHaveCount(0);
    await fixAll(page, [
      ['Ana', 'Time 1'],
      ['Bruno', 'Time 1'],
      ['Carla', 'Time 1'],
      ['Duda', 'Time 2'],
    ]);
    // Times de tamanhos diferentes são permitidos, com o aviso de divisão desigual.
    await page.getByRole('button', { name: 'Confirmar times' }).click();
    await expect(page.getByText('Times desiguais')).toBeVisible();
    await page.getByRole('button', { name: 'Continuar' }).click();
    expect(await resultTeams(page)).toEqual([['Ana', 'Bruno', 'Carla'], ['Duda']]);

    // "Soltar todos" volta a sortear todo mundo e recolhe a lista.
    await page.getByText('Voltar ao menu').click();
    await page.getByText('Sortear times').click();
    // "Sorteio" fica separado dos times e devolve o jogador ao sorteio.
    await page.getByRole('radio', { name: 'Ana no sorteio' }).click();
    await expect(page.getByRole('radio', { name: 'Ana no sorteio' })).toBeChecked();
    await expect(
      page.getByRole('radiogroup', { name: 'Fixar Ana' }).getByRole('radio', { name: 'Time 1' }),
    ).not.toBeChecked();
    await page.getByRole('button', { name: 'Soltar todos' }).click();
    await expect(visibleText(page, 'Todos entram no sorteio.')).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: 'Fixar Ana' })).toHaveCount(0);
  });

  test('remover jogador o tira do último sorteio (RF-01.7)', async ({ page }) => {
    await page.getByText('Sortear times').click();
    await fixAll(page, [
      ['Ana', 'Time 1'],
      ['Bruno', 'Time 1'],
      ['Carla', 'Time 2'],
      ['Duda', 'Time 2'],
    ]);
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
    await page.getByText('Partida offline').click();
    await page.getByLabel('Nome do jogo').fill('Truco');
    await openRules(page);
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
    await expect(
      visibleText(page, /^Equilibrado por Truco.*Diferença: \d+ pontos?\.$/),
    ).toBeVisible();
  });
});
