import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, openRules, visibleText, undoMove } from './helpers';

const PLAYERS = ['Ana', 'Bruno', 'Carla'];

async function passPhoneTo(page: Page, name: string) {
  await expect(visibleText(page, 'Passe o celular para')).toBeVisible();
  await expect(visibleText(page, name).first()).toBeVisible();
  await page.getByRole('button', { name: 'Pronto' }).filter({ visible: true }).click();
  await expect(visibleText(page, 'Passe o celular para')).toHaveCount(0);
}

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

test.describe('Partida (RF-03, RF-05, RF-11)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
  });

  test('vez, placar, desfazer e vitória', async ({ page }) => {
    await page.getByText('Partida offline').click();
    await openRules(page);
    await page.getByRole('radio', { name: 'Ao atingir pontos' }).click();
    await page.getByLabel('Pontos para acabar').fill('3');
    await page.getByRole('checkbox', { name: 'Pular a vez' }).click();
    await button(page, 'Começar partida').click();

    await expect(page.getByLabel('Vez de Ana')).toBeVisible();
    await button(page, 'Passar a vez').click();
    await passPhoneTo(page, 'Bruno');
    await expect(page.getByLabel('Vez de Bruno')).toBeVisible();

    // Pular: Bruno não joga, a vez vai para Carla.
    await button(page, 'Pular').click();
    await passPhoneTo(page, 'Carla');

    // Desfazer o pulo devolve a vez a Bruno, sem pedir para passar o celular.
    // RF-11.3: cancelar a confirmação não muda nada.
    await button(page, 'Desfazer pulo').click();
    await expect(visibleText(page, 'Desfazer pulo?')).toBeVisible();
    await button(page, 'Cancelar').click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByLabel('Vez de Carla')).toBeVisible();
    await undoMove(page, 'Desfazer pulo');
    await expect(page.getByLabel('Vez de Bruno')).toBeVisible();
    await expect(button(page, 'Desfazer')).toBeDisabled();

    // Pontos: +1 duas vezes e digitar 3 na rodada.
    await page.getByLabel('Dar 1 ponto a Ana').click();
    await page.getByLabel('Dar 1 ponto a Ana').click();
    await expect(page.getByLabel(/^Pontos de Ana: 2/)).toBeVisible();
    await undoMove(page, 'Desfazer pontos');
    await expect(page.getByLabel(/^Pontos de Ana: 1/)).toBeVisible();

    // Sem pontuação negativa: −1 com zero pontos não muda nada.
    await page.getByLabel('Tirar 1 ponto de Carla').click();
    await expect(page.getByLabel(/^Pontos de Carla: 0/)).toBeVisible();

    await page.getByLabel(/^Pontos de Bruno: 0/).click();
    await page.getByRole('textbox', { name: 'Pontos da rodada' }).fill('3');
    await button(page, 'Salvar').click();

    // Condição de vitória: pergunta e permite continuar.
    await expect(visibleText(page, 'Bruno venceu! Encerrar partida?')).toBeVisible();
    await button(page, 'Continuar jogando').click();
    await expect(page.getByRole('alert')).toHaveCount(0);

    await button(page, 'Encerrar partida').click();
    await button(page, 'Encerrar').click();
    await expect(visibleText(page, 'Bruno venceu')).toBeVisible();
    // Encerrada, o ícone some do topo e a evolução continua (docs/interface.md, T4).
    await expect(button(page, 'Encerrar partida')).toHaveCount(0);
    await expect(button(page, 'Ver evolução do placar')).toBeVisible();

    // A partida encerrada some do menu: volta a oferecer "Nova partida".
    await button(page, 'Voltar ao menu').click();
    await expect(visibleText(page, 'Partida offline')).toBeVisible();
  });

  test('a partida em andamento é retomada pelo menu (RF-01.6)', async ({ page }) => {
    await page.getByText('Partida offline').click();
    await button(page, 'Começar partida').click();
    await page.getByLabel('Dar 1 ponto a Carla').click();
    await page.reload();
    await expect(
      visibleText(page, 'Continuar partida').or(page.getByLabel(/^Pontos de Carla: 1/)),
    ).toBeVisible({ timeout: 60_000 });
    if (await visibleText(page, 'Continuar partida').count()) {
      await visibleText(page, 'Continuar partida').click();
    }
    await expect(page.getByLabel(/^Pontos de Carla: 1/)).toBeVisible();
  });

  test('várias partidas ao mesmo tempo, uma por jogo, com o nome no Continuar (RF-01.3)', async ({
    page,
  }) => {
    // Partida livre sem nome.
    await page.getByText('Partida offline').click();
    await expect(page.getByRole('radio', { name: 'Partida livre' })).toBeChecked();
    await button(page, 'Começar partida').click();
    await page.getByLabel('Dar 1 ponto a Ana').click();
    await page.goBack();

    // Com ela aberta, a Nova partida continua no menu e começa outro jogo.
    await visibleText(page, 'Partida offline').click();
    await page.getByLabel('Nome do jogo (opcional)').fill('Uno');
    await button(page, 'Começar partida').click();
    await page.getByLabel('Dar 1 ponto a Bruno').click();
    await page.goBack();

    await expect(button(page, 'Continuar partida')).toBeVisible();
    await expect(button(page, 'Continuar Uno')).toBeVisible();

    // O mesmo jogo não abre uma segunda partida: oferece continuar a que existe.
    await visibleText(page, 'Partida offline').click();
    await page.getByLabel('Nome do jogo (opcional)').fill('uno');
    await expect(button(page, 'Começar partida')).toHaveCount(0);
    await button(page, 'Continuar Uno').click();
    await expect(page.getByLabel(/^Pontos de Bruno: 1/)).toBeVisible();
    await expect(page.getByLabel(/^Pontos de Ana: 0/)).toBeVisible();
    await page.goBack();

    await button(page, 'Continuar partida').click();
    await expect(page.getByLabel(/^Pontos de Ana: 1/)).toBeVisible();
  });

  test('por time exige sorteio de times, com atalho que volta para Nova partida (RF-03.7)', async ({
    page,
  }) => {
    await page.getByText('Partida offline').click();
    await page.getByLabel('Nome do jogo (opcional)').filter({ visible: true }).fill('Truco');
    await openRules(page);
    await page.getByRole('radio', { name: 'Time', exact: true }).click();
    await expect(visibleText(page, 'Sorteie os times antes de jogar por time.')).toBeVisible();
    await expect(button(page, 'Começar partida')).toBeDisabled();

    await button(page, 'Sortear times').click();
    await button(page, 'Sortear').click();
    // 3 jogadores em 2 times: confirma a divisão desigual (RF-02.7).
    await button(page, 'Continuar').click();
    await button(page, 'Voltar para Partida offline').click();

    // A configuração continua a mesma e agora dá para começar.
    await expect(visibleText(page, 'Sorteie os times antes de jogar por time.')).toHaveCount(0);
    await expect(page.getByLabel('Nome do jogo (opcional)').filter({ visible: true })).toHaveValue(
      'Truco',
    );
    await expect(
      page.getByRole('radio', { name: 'Time', exact: true }).filter({ visible: true }),
    ).toBeChecked();
    await button(page, 'Começar partida').click();
    await expect(button(page, 'Encerrar partida')).toBeVisible();
  });

  test('quem chega no meio entra com pontos; o resumo aparece ao encerrar a sessão', async ({
    page,
  }) => {
    await page.getByText('Partida offline').click();
    await button(page, 'Começar partida').click();
    await page.getByLabel('Dar 1 ponto a Ana').click();
    await page.goBack();

    await openMenuTab(page, 'Sessão');
    await button(page, 'Jogadores').click();
    await expect(
      visibleText(page, 'Quem entrar agora participa da partida em andamento.'),
    ).toBeVisible();
    await page.getByLabel('Pontos iniciais de quem entra').fill('4');
    await page.getByLabel('Nome do novo jogador').fill('Duda');
    await button(page, 'Adicionar').click();
    await page.goBack();

    await openMenuTab(page, 'Jogar');
    await visibleText(page, 'Continuar partida').click();
    await expect(page.getByLabel(/^Pontos de Duda: 4/)).toBeVisible();
    await button(page, 'Encerrar partida').click();
    await button(page, 'Encerrar').click();
    await expect(visibleText(page, 'Duda venceu')).toBeVisible();
    await button(page, 'Voltar ao menu').click();

    await openMenuTab(page, 'Sessão');
    await visibleText(page, 'Encerrar sessão').click();
    await button(page, 'Encerrar').click();
    await expect(visibleText(page, 'Resumo da sessão')).toBeVisible();
    await expect(page.getByLabel('Partida 1: Duda venceu')).toBeVisible();
    await expect(page.getByLabel('Duda: 1 vitória')).toBeVisible();
  });

  test('cada grupo de escolha tem nome e explica a opção marcada (RNF-06)', async ({ page }) => {
    await page.getByText('Partida offline').click();
    await openRules(page);
    await expect(visibleText(page, 'Quem joga')).toBeVisible();
    await expect(visibleText(page, 'Quem começa')).toBeVisible();
    await expect(visibleText(page, 'Nome do jogo (opcional)')).toBeVisible();
    await expect(visibleText(page, 'Cada pessoa joga na sua vez.')).toBeVisible();

    await page.getByRole('radio', { name: 'Time com rodízio' }).click();
    await expect(visibleText(page, 'Cada pessoa joga na sua vez.')).toHaveCount(0);
    await expect(
      visibleText(page, 'Os times se alternam e os jogadores de cada time se revezam.'),
    ).toBeVisible();

    await page.getByRole('radio', { name: 'Sortear' }).click();
    await expect(visibleText(page, 'O app sorteia a ordem ao começar.')).toBeVisible();
  });

  test('partida livre sem turno mostra só o placar, com atalho de dados (RF-03.8, RF-10.4)', async ({
    page,
  }) => {
    await page.getByText('Partida offline').click();
    // A partida livre começa com fim manual e atalho de dados e moeda.
    await expect(page.getByRole('radio', { name: 'Partida livre' })).toBeChecked();
    await openRules(page);
    await expect(page.getByRole('radio', { name: 'Manual' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Dados e moeda' })).toBeChecked();

    await page.getByRole('radio', { name: 'Sem turno' }).click();
    await expect(visibleText(page, 'Regras de turno')).toHaveCount(0);
    await expect(visibleText(page, 'Timer por turno')).toHaveCount(0);
    await button(page, 'Começar partida').click();

    await expect(page.getByLabel(/^Pontos de Ana: 0/)).toBeVisible();
    await expect(button(page, 'Passar a vez')).toHaveCount(0);
    await expect(page.getByLabel(/^Vez de/)).toHaveCount(0);
    // Mesmo sem turno e com fim manual, é possível ligar o ajuste no fechamento.
    await button(page, 'Ajustes').click();
    const option = page.getByRole('checkbox', { name: 'Alterar pontuação ao fechar rodada' });
    await expect(option).not.toBeChecked();
    await option.click();
    await button(page, 'Salvar').click();
    await button(page, 'Fechar rodada').click();
    await page.getByLabel('Aumentar ajuste de Ana').click();
    await button(page, 'Fechar sem alterar pontos').click();
    await expect(page.getByLabel(/^Pontos de Ana: 0/)).toBeVisible();
    await expect(visibleText(page, 'Placar · Rodada 2')).toBeVisible();
    await page.getByLabel('Dar 1 ponto a Bruno').click();
    await expect(visibleText(page, 'Passe o celular para')).toHaveCount(0);
    await expect(button(page, 'Dados e moeda')).toBeVisible();
  });

  test('ajustes no fechamento preservam os pontos já lançados (RF-05.13)', async ({ page }) => {
    await page.getByText('Partida offline').click();
    await openRules(page);
    await page.getByRole('checkbox', { name: 'Alterar pontuação ao fechar rodada' }).click();
    await button(page, 'Começar partida').click();
    await page.getByLabel('Dar 1 ponto a Ana').click();
    await button(page, 'Fechar rodada').click();
    const ana = page.getByLabel('Ajuste de Ana', { exact: true });
    await expect(ana).toHaveValue('0');
    await ana.fill('-2');
    await expect(button(page, 'Confirmar e fechar')).toBeDisabled();
    await button(page, 'Cancelar').click();
    await expect(page.getByLabel(/^Pontos de Ana: 1/)).toBeVisible();
    await button(page, 'Fechar rodada').click();
    await expect(ana).toHaveValue('0');
    await page.getByLabel('Diminuir ajuste de Ana').click();
    await page.getByLabel('Ajuste de Bruno', { exact: true }).fill('5');
    await expect(page.getByLabel('Total de Bruno: 5')).toBeVisible();
    await button(page, 'Confirmar e fechar').click();
    await expect(page.getByLabel(/^Pontos de Ana: 0/)).toBeVisible();
    await expect(page.getByLabel(/^Pontos de Bruno: 5/)).toBeVisible();
    await undoMove(page, 'Desfazer fim da rodada');
    await expect(visibleText(page, 'Placar · Rodada 1')).toBeVisible();
    await expect(page.getByLabel(/^Pontos de Ana: 1/)).toBeVisible();
    await expect(page.getByLabel(/^Pontos de Bruno: 0/)).toBeVisible();
  });

  test('ajustes no fechamento pela última vez incluem o acerto uma vez (RF-05.13)', async ({
    page,
  }) => {
    await page.getByText('Partida offline').click();
    await openRules(page);
    for (const name of [
      'Alterar pontuação ao fechar rodada',
      'Perguntar se acertou',
      'Perguntar se quer fechar a rodada após todos jogarem',
    ]) {
      await page.getByRole('checkbox', { name }).click();
    }
    await button(page, 'Começar partida').click();
    for (const next of ['Bruno', 'Carla']) {
      await button(page, 'Passar a vez').click();
      await button(page, 'Não acertou').click();
      await passPhoneTo(page, next);
    }
    await button(page, 'Passar a vez').click();
    await button(page, 'Acertou (+1 ponto)').click();
    await expect(page.getByLabel('Total de Carla: 1')).toBeVisible();
    await button(page, 'Cancelar').click();
    await expect(page.getByLabel('Vez de Carla')).toBeVisible();
    await expect(page.getByLabel(/^Pontos de Carla: 0/)).toBeVisible();
    await button(page, 'Passar a vez').click();
    await button(page, 'Acertou (+1 ponto)').click();
    await page.getByLabel('Aumentar ajuste de Carla').click();
    await button(page, 'Confirmar e fechar').click();
    await passPhoneTo(page, 'Ana');
    await expect(page.getByLabel(/^Pontos de Carla: 2/)).toBeVisible();
    await undoMove(page, 'Desfazer passagem de vez');
    await expect(page.getByLabel('Vez de Carla')).toBeVisible();
    await expect(page.getByLabel(/^Pontos de Carla: 0/)).toBeVisible();
    await expect(visibleText(page, 'Placar · Rodada 1')).toBeVisible();
  });

  test('mostra a colocação final e a evolução do placar por rodada (RF-05.9, RF-05.10)', async ({
    page,
  }) => {
    await page.getByText('Partida offline').click();
    await button(page, 'Começar partida').click();
    await expect(page.getByLabel('Vez de Ana')).toBeVisible();

    // Rodada 1: Carla 2, Bruno 1. Rodada 2: Bruno +3.
    await page.getByLabel('Dar 1 ponto a Carla').click();
    await page.getByLabel('Dar 1 ponto a Carla').click();
    await page.getByLabel('Dar 1 ponto a Bruno').click();
    await button(page, 'Fechar rodada').click();
    await page.getByLabel(/^Pontos de Bruno: 1/).click();
    await page.getByRole('textbox', { name: 'Pontos da rodada' }).fill('3');
    await button(page, 'Salvar').click();

    // A evolução abre pelo ícone de gráfico no topo da partida.
    await button(page, 'Ver evolução do placar').click();
    await expect(visibleText(page, 'Total acumulado por rodada')).toBeVisible();
    await expect(
      page.getByLabel('Rodada 1: Bruno +1, total 1; Carla +2, total 2; Ana 0, total 0'),
    ).toBeVisible();
    await expect(
      page.getByLabel('Rodada 2: Bruno +3, total 4; Carla 0, total 2; Ana 0, total 0'),
    ).toBeVisible();
    await page.goBack();

    await button(page, 'Encerrar partida').click();
    await button(page, 'Encerrar').click();
    await expect(visibleText(page, 'Colocação final')).toBeVisible();
    await expect(visibleText(page, /^(1º Bruno|2º Carla|3º Ana)$/)).toHaveText([
      '1º Bruno',
      '2º Carla',
      '3º Ana',
    ]);
  });
  test('mostra o próximo, a ordem toda ou nada além da vez (RF-03.9)', async ({ page }) => {
    await page.getByText('Partida offline').click();
    await openRules(page);
    await expect(page.getByRole('radio', { name: 'Próximo' })).toBeChecked();
    await button(page, 'Começar partida').click();

    await expect(page.getByLabel('Vez de Ana')).toBeVisible();
    await expect(visibleText(page, 'Próximo: Bruno')).toBeVisible();
    await button(page, 'Passar a vez').click();
    await passPhoneTo(page, 'Bruno');
    await expect(visibleText(page, 'Próximo: Carla')).toBeVisible();

    // Em Ajustes: a ordem inteira, a partir da vez atual.
    await button(page, 'Ajustes').click();
    await page.getByRole('radio', { name: 'Todos' }).click();
    await button(page, 'Salvar').click();
    await expect(page.getByLabel('Ordem: Bruno, Carla, Ana')).toBeVisible();
    await expect(visibleText(page, /^Próximo:/)).toHaveCount(0);

    await button(page, 'Ajustes').click();
    await page.getByRole('radio', { name: 'Ocultar' }).click();
    await button(page, 'Salvar').click();
    await expect(page.getByLabel('Vez de Bruno')).toBeVisible();
    await expect(page.getByLabel(/^Ordem:/)).toHaveCount(0);
    await expect(visibleText(page, /^Próximo:/)).toHaveCount(0);
  });

  test('com "Grupo decide", o empate pode ser mantido ou ficar sem vencedor (RF-05.8)', async ({
    page,
  }) => {
    await page.getByText('Partida offline').click();
    await openRules(page);
    await page.getByRole('radio', { name: 'Grupo decide' }).click();
    await button(page, 'Começar partida').click();

    await page.getByLabel('Dar 1 ponto a Ana').click();
    await page.getByLabel('Dar 1 ponto a Bruno').click();
    await button(page, 'Encerrar partida').click();
    await button(page, 'Encerrar').click();
    await expect(visibleText(page, 'Empate: quem venceu?')).toBeVisible();
    await expect(button(page, 'Ana')).toBeVisible();
    await expect(button(page, 'Bruno')).toBeVisible();
    await button(page, 'Manter empate').click();
    await expect(
      page.getByLabel('Empate: Ana e Bruno', { exact: true }).filter({ visible: true }),
    ).toBeVisible();

    await undoMove(page, 'Desfazer fim da partida');
    await button(page, 'Encerrar partida').click();
    await button(page, 'Encerrar').click();
    await button(page, 'Sem vencedor').click();
    await expect(visibleText(page, 'Empate: quem venceu?')).toHaveCount(0);
    await expect(visibleText(page, 'Partida encerrada')).toBeVisible();
    await expect(visibleText(page, /^Sem vencedor$/)).toBeVisible();
    await expect(visibleText(page, /^(1º Ana|1º Bruno|3º Carla)$/)).toHaveText([
      '1º Ana',
      '1º Bruno',
      '3º Carla',
    ]);
  });
});

test.describe('Passar a vez com acerto e fim da rodada (RF-05.12, RF-03.10, RF-04.15)', () => {
  test('timer zerado durante a edição aguarda salvar e passa uma única vez (RF-04.6)', async ({
    page,
  }) => {
    await page.clock.install();
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
    await page.getByText('Partida offline').click();
    await openRules(page);
    await page.getByRole('checkbox', { name: 'Usar timer por turno' }).click();
    await page.getByRole('radio', { name: 'Avisar e passar a vez' }).click();
    await button(page, 'Começar partida').click();
    await button(page, 'Começar').click();
    await page.getByLabel(/^Pontos de Ana: 0/).click();
    const points = page.getByRole('textbox', { name: 'Pontos da rodada' });
    await points.fill('3');
    await page.clock.fastForward('01:01');
    await expect(points).toHaveValue('3');
    await expect(visibleText(page, 'Passe o celular para')).toHaveCount(0);
    await button(page, 'Salvar').click();
    await passPhoneTo(page, 'Bruno');
    await expect(page.getByLabel(/^Pontos de Ana: 3/)).toBeVisible();
    await expect(page.getByLabel('Vez de Bruno')).toBeVisible();
    await expect(page.getByLabel('Tempo restante: 1:00')).toBeVisible();
  });

  test('timer aguarda o fechamento manual e não repete a pergunta de acerto (RF-04.6, RF-05.13)', async ({
    page,
  }) => {
    await page.clock.install();
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
    await page.getByText('Partida offline').click();
    await openRules(page);
    for (const name of [
      'Usar timer por turno',
      'Perguntar se acertou',
      'Alterar pontuação ao fechar rodada',
    ]) {
      await page.getByRole('checkbox', { name }).click();
    }
    await page.getByRole('radio', { name: 'Avisar e passar a vez' }).click();
    await button(page, 'Começar partida').click();
    await button(page, 'Começar').click();
    await button(page, 'Fechar rodada').click();
    await page.getByLabel('Aumentar ajuste de Ana').click();
    await page.clock.fastForward('01:01');
    await expect(page.getByLabel('Total de Ana: 1')).toBeVisible();
    await button(page, 'Confirmar e fechar').click();
    await expect(visibleText(page, 'Ana acertou?')).toBeVisible();
    await button(page, 'Não acertou').click();
    await passPhoneTo(page, 'Bruno');
    await expect(page.getByLabel(/^Pontos de Ana: 1/)).toBeVisible();
    await button(page, 'Começar').click();
    await button(page, 'Passar a vez').click();
    await page.clock.fastForward('01:01');
    await button(page, 'Cancelar').click();
    await expect(visibleText(page, 'Bruno acertou?')).toHaveCount(0);
    await expect(page.getByLabel('Vez de Bruno')).toBeVisible();
  });

  test('tempo que zera na confirmação do desfazer não passa a vez que voltou (RF-11.3)', async ({
    page,
  }) => {
    await page.clock.install();
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
    await page.getByText('Partida offline').click();
    await openRules(page);
    await page.getByRole('checkbox', { name: 'Usar timer por turno' }).click();
    await page.getByRole('radio', { name: 'Avisar e passar a vez' }).click();
    await button(page, 'Começar partida').click();
    await button(page, 'Passar a vez').click();
    await passPhoneTo(page, 'Bruno');
    await button(page, 'Começar').click();
    await button(page, 'Desfazer passagem de vez').click();
    const dialog = page.getByRole('alert', { name: 'Desfazer passagem de vez?' });
    await expect(dialog).toBeVisible();
    await page.clock.fastForward('01:01');
    await expect(visibleText(page, 'Tempo esgotado!')).toBeVisible();
    await dialog.getByRole('button', { name: 'Desfazer', exact: true }).click();
    await expect(page.getByLabel('Vez de Ana')).toBeVisible();
    await expect(page.getByLabel('Tempo restante: 1:00')).toBeVisible();
    await expect(visibleText(page, 'Passe o celular para')).toHaveCount(0);
  });

  test('timer espera Começar, pergunta se acertou e oferece fechar a rodada', async ({ page }) => {
    await page.clock.install();
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
    await page.getByText('Partida offline').click();
    await openRules(page);
    await page.getByRole('checkbox', { name: 'Usar timer por turno' }).click();
    await page.getByRole('radio', { name: 'Avisar e passar a vez' }).click();
    await page.getByRole('checkbox', { name: 'Perguntar se acertou' }).click();
    await page
      .getByRole('checkbox', { name: 'Perguntar se quer fechar a rodada após todos jogarem' })
      .click();
    await button(page, 'Começar partida').click();

    // RF-04.15: o timer só corre depois de "Começar".
    await expect(page.getByLabel('Tempo restante: 1:00')).toBeVisible();
    await page.clock.runFor('00:05');
    await expect(page.getByLabel('Tempo restante: 1:00')).toBeVisible();
    await button(page, 'Começar').click();
    await page.clock.runFor('00:05');
    await expect(page.getByLabel('Tempo restante: 0:55')).toBeVisible();

    // RF-05.12: acertou soma o ponto de quem tinha a vez e passa a vez.
    await button(page, 'Passar a vez').click();
    await expect(visibleText(page, 'Ana acertou?')).toBeVisible();
    await button(page, 'Acertou (+1 ponto)').click();
    await passPhoneTo(page, 'Bruno');
    await expect(page.getByLabel(/^Pontos de Ana: 1/)).toBeVisible();

    // Cancelar não passa a vez; não acertou passa sem ponto.
    await button(page, 'Passar a vez').click();
    await button(page, 'Cancelar').click();
    await expect(page.getByLabel('Vez de Bruno')).toBeVisible();
    await button(page, 'Passar a vez').click();
    await button(page, 'Não acertou').click();
    await passPhoneTo(page, 'Carla');
    await expect(page.getByLabel(/^Pontos de Bruno: 0/)).toBeVisible();

    // RF-03.10: Carla é a última da rodada. O tempo zera e a pergunta aparece com
    // "Fechar a rodada 1" já marcada.
    await button(page, 'Começar').click();
    await page.clock.fastForward('01:01');
    await expect(visibleText(page, 'Carla acertou?')).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'Fechar a rodada 1' })).toBeChecked();
    await button(page, 'Acertou (+1 ponto)').click();
    await passPhoneTo(page, 'Ana');
    await expect(visibleText(page, 'Placar · Rodada 2')).toBeVisible();
    await expect(page.getByLabel(/^Pontos de Carla: 1/)).toBeVisible();

    // Desfazer volta o ponto, a rodada e a vez num passo só.
    await undoMove(page, 'Desfazer passagem de vez');
    await expect(page.getByLabel('Vez de Carla')).toBeVisible();
    await expect(visibleText(page, 'Placar · Rodada 1')).toBeVisible();
    await expect(page.getByLabel(/^Pontos de Carla: 0/)).toBeVisible();
  });

  test('em 320 px, o placar mantém nomes inteiros e só mostra a rodada com pontos (RF-05.15)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
    await page.getByText('Partida offline').click();
    await button(page, 'Começar partida').click();

    await expect(page.getByLabel(/^Nesta rodada:/)).toHaveCount(0);
    await page.getByLabel('Dar 1 ponto a Bruno').click();
    await expect(page.getByLabel('Nesta rodada: +1')).toHaveText('+1');
    await expect(page.getByLabel(/^Nesta rodada:/)).toHaveCount(1);

    const name = visibleText(page, /^Bruno$/).last();
    await expect(name).toHaveCSS('font-size', '20px');
    expect((await name.boundingBox())!.height).toBeLessThan(40);

    // O último ícone do topo não encosta na borda da tela.
    const chart = (await button(page, 'Ver evolução do placar').boundingBox())!;
    expect(320 - (chart.x + chart.width)).toBeGreaterThanOrEqual(8);
  });
});
