import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, createSession, openHome, openMenuTab, visibleText, undoMove } from './helpers';

import { hold, seeRole, seeSharedRole, swipe } from './swipe';

const PLAYERS = ['Ana', 'Bruno', 'Carla', 'Davi'];

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

/** O Impostor é configurado na Nova partida, como opção do seletor "Jogo" (IMP-01.8). */
async function openImpostor(page: Page) {
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await expect(button(page, 'Começar Impostor')).toBeVisible();
}

async function expectPassTo(page: Page, name: string) {
  await expect(visibleText(page, 'Passe o celular para')).toBeVisible();
  await expect(
    page.getByRole('heading', { name, exact: true }).filter({ visible: true }),
  ).toBeVisible();
}

test.describe('Impostor (IMP-01, IMP-02)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
  });

  test('acompanha o mouse mesmo com movimentos no mesmo instante (IMP-02.2)', async ({ page }) => {
    await openImpostor(page);
    await page.getByRole('radio', { name: 'Mestre' }).click();
    await page.getByRole('radio', { name: 'Ana' }).click();
    await button(page, 'Começar Impostor').click();
    await expectPassTo(page, 'Ana');

    const handle = page.getByTestId('swipe-handle').filter({ visible: true });
    const track = page.getByTestId('swipe-track').filter({ visible: true });
    const h = (await handle.boundingBox())!;
    const t = (await track.boundingBox())!;
    const x = h.x + 16;
    const y = h.y + h.height / 2;
    const travel = t.width - h.width - 2 * (h.x - t.x);
    await page.mouse.move(x, y);
    await page.mouse.down();
    // Eventos rápidos podem ter o mesmo timestamp quando o navegador reduz a precisão.
    await page.evaluate(() => {
      const timeStamp = performance.now();
      document.addEventListener(
        'mousemove',
        (event) => {
          Object.defineProperty(event, 'timeStamp', { value: timeStamp });
        },
        { capture: true },
      );
    });
    const half = Math.floor(travel / 2);
    await page.mouse.move(x + half, y, { steps: 5 });
    await expect.poll(async () => (await handle.boundingBox())!.x).toBeCloseTo(h.x + half, 0);
    await page.mouse.move(x + travel, y);
    await page.mouse.up();
    await expect(page.getByRole('textbox', { name: 'Palavra secreta' })).toBeVisible();
  });

  test('configura, mestre escreve a palavra e cada um vê seu papel', async ({ page }) => {
    await openImpostor(page);

    // IMP-01.1: com o dicionário, o padrão, já dá para começar.
    await expect(page.getByRole('radio', { name: 'Dicionário' })).toBeChecked();
    await expect(button(page, 'Começar Impostor')).toBeEnabled();
    // IMP-01.8: sem mestre não dá para continuar, e o motivo fica à vista, acima do botão.
    await page.getByRole('radio', { name: 'Mestre' }).click();
    const reason = visibleText(page, 'Escolha quem vai ser o mestre.');
    await expect(reason).toBeInViewport();
    await expect(button(page, 'Começar Impostor')).toBeDisabled();
    const above = (await reason.boundingBox())!;
    const start = (await button(page, 'Começar Impostor').boundingBox())!;
    expect(start.y - (above.y + above.height)).toBeLessThan(24);
    expect(start.y).toBeGreaterThan(above.y);
    await page.getByRole('radio', { name: 'Ana' }).click();
    await expect(reason).toHaveCount(0);
    await expect(button(page, 'Começar Impostor')).toBeEnabled();
    await button(page, 'Começar Impostor').click();

    // IMP-03.4: o mestre desliza e escreve palavra e dica.
    await expectPassTo(page, 'Ana');
    await expect(page.getByLabel('Palavra secreta')).toHaveCount(0);
    // Um arraste curto não revela (IMP-09.1).
    await swipe(page, 0.3);
    await expect(page.getByLabel('Palavra secreta')).toHaveCount(0);
    await swipe(page);
    await page.getByRole('textbox', { name: 'Palavra secreta' }).fill('Praia');
    await button(page, 'Confirmar').click();
    await expect(visibleText(page, 'Escreva a dica para o impostor.')).toBeVisible();
    await page.getByRole('textbox', { name: 'Dica' }).fill('Verão');
    await button(page, 'Confirmar').click();

    // IMP-02.2: Bruno, Carla e Davi, nessa ordem; o mestre não joga.
    let impostors = 0;
    const card = button(page, 'Segure para ver o seu papel');
    const secret = page.getByLabel(/^(Palavra secreta: |Você é o impostor)/);
    for (const name of ['Bruno', 'Carla', 'Davi']) {
      await expectPassTo(page, name);
      await expect(visibleText(page, `Sou ${name}`)).toBeVisible();
      await expect(card).toHaveCount(0);
      await expect(secret).toHaveCount(0);
      // Um toque ou um arraste curto na entrega deixa a tela intermediária aberta.
      await page.getByTestId('swipe-handle').tap();
      await swipe(page, 0.3);
      await expect(card).toHaveCount(0);
      await expect(secret).toHaveCount(0);
      await swipe(page);
      await expect(card).toBeVisible();
      await expect(secret).toHaveCount(0);
      // Sem ver o papel, deslizar não passa o celular.
      await swipe(page);
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
      await expect(visibleText(page, /^Só você olha$/)).toBeVisible();
      const word = await seeRole(page, { hint: 'Verão' });
      if (word === null) impostors++;
      else expect(word).toBe('Praia');
    }
    expect(impostors).toBe(1);

    // IMP-04.1: a rodada mostra quem começa.
    await expect(page.getByLabel(/^Quem começa: (Bruno|Carla|Davi)$/)).toBeVisible();

    // A partida fica salva: volta ao menu da sessão, que oferece continuar.
    await page.goBack();
    await button(page, 'Continuar Impostor').click();
    await button(page, 'Encerrar partida').click();
    await button(page, 'Encerrar').click();
    await expect(button(page, 'Continuar Impostor')).toHaveCount(0);
    await expect(button(page, OFFLINE)).toBeVisible();

    // IMP-01.9: a configuração volta preenchida.
    await openImpostor(page);
    await expect(page.getByRole('radio', { name: 'Ana' })).toBeChecked();
  });

  test('sair da tela esconde a palavra (IMP-08.2, IMP-09.1)', async ({ page }) => {
    await openImpostor(page);
    await page.getByRole('radio', { name: 'Mestre' }).click();
    await page.getByRole('radio', { name: 'Davi' }).click();
    await page.getByRole('checkbox', { name: 'Impostor recebe a dica' }).click();
    await button(page, 'Começar Impostor').click();
    await swipe(page);
    await page.getByRole('textbox', { name: 'Palavra secreta' }).fill('Praia');
    await button(page, 'Confirmar').click();

    await expectPassTo(page, 'Ana');
    await page.getByLabel('Deslize para confirmar', { exact: true }).press('Enter');
    await hold(page);
    await expect(visibleText(page, /^(Praia|Você é o impostor)$/)).toBeVisible();
    await page.mouse.up();

    // Voltar ao menu e continuar: de novo em "Passe o celular para Ana".
    await page.goBack();
    await button(page, 'Continuar Impostor').click();
    await expectPassTo(page, 'Ana');
    await expect(visibleText(page, 'Sou Ana')).toBeVisible();
    await expect(button(page, 'Segure para ver o seu papel')).toHaveCount(0);
    await expect(visibleText(page, /Praia|Você é o impostor/)).toHaveCount(0);
  });

  test('várias rodadas limita os impostores pelos participantes (IMP-01.2, IMP-01.8)', async ({
    page,
  }) => {
    await openImpostor(page);
    await page.getByRole('radio', { name: 'Várias rodadas' }).click();
    // 4 jogadores menos o mestre = 3 participantes: no máximo 1 impostor.
    await expect(page.getByLabel('Aumentar número de impostores')).toBeDisabled();
    await page.getByRole('radio', { name: 'Mestre' }).click();
    await page.getByRole('radio', { name: 'Ana' }).click();
    await expect(button(page, 'Começar Impostor')).toBeEnabled();
    // Sem mestre, os 4 jogam: ainda no máximo 1 impostor (precisa ser menos que os inocentes).
    await page.getByRole('radio', { name: 'Escritas pelo grupo' }).click();
    await expect(page.getByLabel('Aumentar número de impostores')).toBeDisabled();
  });
});

/**
 * Começa uma partida com Ana como mestre e passa por toda a distribuição.
 * Retorna os nomes de quem recebeu "Você é o impostor".
 */
async function startGame(
  page: Page,
  participants: string[],
  options: { multi?: number; timer?: boolean; dynamic?: boolean } = {},
): Promise<string[]> {
  await openImpostor(page);
  // IMP-01.10: a Dinâmica é o padrão; sem opção, a partida é de rodada única.
  if (!options.dynamic && !options.multi)
    await page.getByRole('radio', { name: 'Rodada única' }).click();
  if (options.multi) {
    if (!options.dynamic) await page.getByRole('radio', { name: 'Várias rodadas' }).click();
    for (let i = 1; i < options.multi; i++)
      await page.getByLabel('Aumentar número de impostores').click();
  }
  await page.getByRole('radio', { name: 'Mestre' }).click();
  await page.getByRole('radio', { name: 'Ana' }).click();
  if (options.timer === false) await page.getByRole('checkbox', { name: 'Usar timer' }).click();
  await button(page, 'Começar Impostor').click();
  await swipe(page);
  await page.getByRole('textbox', { name: 'Palavra secreta' }).fill('Praia');
  await page.getByRole('textbox', { name: 'Dica' }).fill('Verão');
  await button(page, 'Confirmar').click();
  const impostors: string[] = [];
  for (const name of participants) {
    await expectPassTo(page, name);
    if ((await seeSharedRole(page)) === null) impostors.push(name);
  }
  return impostors;
}

async function vote(page: Page, name: string) {
  await button(page, 'Fechar rodada').click();
  await page.getByRole('radio', { name, exact: true }).click();
  await button(page, 'Confirmar votação').click();
}

test.describe('Impostor: rodadas, votação e resultado (IMP-04 a IMP-06)', () => {
  test('rodada única: impostor eliminado erra a palavra e os inocentes vencem', async ({
    page,
  }) => {
    await page.clock.install();
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
    const [impostor] = await startGame(page, ['Bruno', 'Carla', 'Davi']);

    // IMP-04.2 e RF-04.15: o timer espera "Começar", depois pausa e retoma.
    await expect(page.getByLabel('Tempo restante: 2:00')).toBeVisible();
    await page.clock.runFor('00:05');
    await expect(page.getByLabel('Tempo restante: 2:00')).toBeVisible();
    await button(page, 'Começar').click();
    await expect(button(page, 'Reiniciar')).toHaveCount(0);
    await button(page, 'Pausar').click();
    await button(page, 'Retomar').click();
    // IMP-04.3: ao zerar, avisa e não encerra a rodada.
    await page.clock.fastForward('02:05');
    await expect(visibleText(page, 'Tempo esgotado!')).toBeVisible();
    await expect(button(page, 'Fechar rodada')).toBeVisible();
    await button(page, 'Reiniciar').click();
    await expect(page.getByLabel(/^Tempo restante: (2:00|1:59)$/)).toBeVisible();

    // IMP-05.1 e IMP-05.4: o grupo elimina o impostor, que tenta a palavra.
    await vote(page, impostor);
    await expect(visibleText(page, `${impostor} saiu do jogo`)).toBeVisible();
    await expect(visibleText(page, 'Era impostor!')).toBeVisible();
    await button(page, 'Errou').click();

    // IMP-06.3: resultado com motivo, impostor, palavra e dica.
    await expect(visibleText(page, 'Os inocentes venceram!')).toBeVisible();
    await expect(visibleText(page, 'Os inocentes eliminaram todos os impostores')).toBeVisible();
    await expect(page.getByLabel('Palavra: Praia')).toBeVisible();
    await expect(page.getByLabel('Dica: Verão')).toBeVisible();
    await button(page, 'Ver placar do Impostor').click();
    await expect(visibleText(page, 'Pontos no Impostor')).toBeVisible();
  });

  test('rodada única: eliminar um inocente deixa o impostor escapar (IMP-06.6)', async ({
    page,
  }) => {
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
    const [impostor] = await startGame(page, ['Bruno', 'Carla', 'Davi'], { timer: false });
    const innocent = ['Bruno', 'Carla', 'Davi'].find((n) => n !== impostor)!;
    await expect(page.getByLabel(/^Tempo restante/)).toHaveCount(0);

    await vote(page, innocent);
    await expect(visibleText(page, 'Não era impostor')).toBeVisible();
    await button(page, 'Ver resultado').click();
    await expect(visibleText(page, 'O impostor venceu!')).toBeVisible();
    await expect(visibleText(page, 'O impostor escapou da votação')).toBeVisible();

    // IMP-01.13: "Jogar de novo" abre a mesma configuração, a um toque de começar.
    await button(page, 'Jogar de novo').click();
    await expect(page.getByRole('radio', { name: 'Rodada única' })).toBeChecked();
    await expect(page.getByRole('radio', { name: 'Ana' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Usar timer' })).not.toBeChecked();
    await button(page, 'Começar Impostor').click();
    await expectPassTo(page, 'Ana');
  });

  test('várias rodadas: ninguém eliminado, palpite conferido pelo app (IMP-04.5)', async ({
    page,
  }) => {
    const participants = ['Bruno', 'Carla', 'Davi', 'Edu', 'Fabi'];
    await openHome(page);
    await createSession(page, 'Noite', ['Ana', ...participants]);
    const impostors = await startGame(page, participants, { multi: 2, timer: false });
    expect(impostors).toHaveLength(2);
    const innocent = participants.find((n) => !impostors.includes(n))!;

    await expect(visibleText(page, 'Rodada 1')).toBeVisible();
    await vote(page, 'Ninguém foi eliminado');
    await expect(visibleText(page, 'Ninguém foi eliminado')).toBeVisible();
    await button(page, 'Próxima rodada').click();
    await expect(visibleText(page, 'Rodada 2')).toBeVisible();

    // O app confere: inocente não pode dar o palpite.
    await button(page, 'Impostor vai adivinhar').click();
    await page.getByRole('radio', { name: innocent, exact: true }).click();
    await button(page, 'Conferir').click();
    await expect(visibleText(page, `${innocent} não é impostor`)).toBeVisible();
    await button(page, 'Voltar à rodada').click();

    // Palpite errado elimina o impostor e o jogo segue.
    await button(page, 'Impostor vai adivinhar').click();
    await page.getByRole('radio', { name: impostors[0], exact: true }).click();
    await button(page, 'Conferir').click();
    await button(page, 'Errou').click();
    await expect(visibleText(page, `${impostors[0]} errou a palavra e saiu do jogo`)).toBeVisible();
    await button(page, 'Próxima rodada').click();
    await expect(visibleText(page, 'Rodada 3')).toBeVisible();

    // O outro impostor acerta a palavra: os impostores vencem.
    await button(page, 'Impostor vai adivinhar').click();
    await page.getByRole('radio', { name: impostors[1], exact: true }).click();
    await button(page, 'Conferir').click();
    await button(page, 'Acertou').click();
    await expect(visibleText(page, 'Os impostores venceram!')).toBeVisible();
    await expect(visibleText(page, `${impostors[1]} (impostor) acertou a palavra`)).toBeVisible();
  });
});

test.describe('Impostor: duração dinâmica (IMP-01.10)', () => {
  test('o grupo pede mais uma rodada e depois encerra: os impostores vencem', async ({ page }) => {
    const participants = ['Bruno', 'Carla', 'Davi', 'Edu'];
    await openHome(page);
    await createSession(page, 'Noite', ['Ana', ...participants]);
    const [impostor] = await startGame(page, participants, { dynamic: true, timer: false });
    const innocent = participants.find((n) => n !== impostor)!;

    await expect(visibleText(page, 'Rodada 1')).toBeVisible();
    await vote(page, 'Ninguém foi eliminado');
    await expect(visibleText(page, 'Mais uma rodada?')).toBeVisible();
    await expect(button(page, 'Próxima rodada')).toHaveCount(0);
    await button(page, 'Mais uma rodada').click();
    await expect(visibleText(page, 'Rodada 2')).toBeVisible();

    await vote(page, innocent);
    await expect(visibleText(page, 'Não era impostor')).toBeVisible();
    // Na eliminação, o Desfazer também fica no topo.
    await undoMove(page, 'Desfazer eliminação');
    await expect(visibleText(page, 'Rodada 2')).toBeVisible();
    await vote(page, innocent);
    await expect(visibleText(page, 'Não era impostor')).toBeVisible();
    // O Encerrar é o ícone do topo e diz quem vence antes de confirmar.
    await expect(button(page, 'Encerrar')).toHaveCount(0);
    await button(page, 'Encerrar partida').click();
    await expect(button(page, 'Encerrar sem vencedor')).toBeVisible();
    await button(page, 'Encerrar').click();
    await expect(visibleText(page, 'O impostor venceu!')).toBeVisible();
    await expect(visibleText(page, 'O grupo encerrou sem pegar o impostor')).toBeVisible();

    // IMP-06.4: desfazer volta para a pergunta.
    await undoMove(page, 'Desfazer fim da partida');
    await expect(visibleText(page, 'Mais uma rodada?')).toBeVisible();
    await button(page, 'Mais uma rodada').click();
    await expect(visibleText(page, 'Rodada 3')).toBeVisible();

    // Na rodada, o ícone do topo pede confirmação e volta para a rodada anterior (RF-11.3).
    await expect(button(page, 'Desfazer')).toBeDisabled();
    await vote(page, 'Ninguém foi eliminado');
    await button(page, 'Mais uma rodada').click();
    await expect(visibleText(page, 'Rodada 4')).toBeVisible();
    await undoMove(page, 'Desfazer votação');
    await expect(visibleText(page, 'Rodada 3')).toBeVisible();

    // Em "Mais uma rodada?", também dá para encerrar sem vencedor (RF-05.11).
    await vote(page, 'Ninguém foi eliminado');
    await button(page, 'Encerrar partida').click();
    await button(page, 'Encerrar sem vencedor').click();
    await expect(button(page, OFFLINE)).toBeVisible();
    await expect(button(page, 'Continuar Impostor')).toHaveCount(0);
  });
});

test.describe('Impostor: palavras dos jogadores, votação fechada, pontos e retomada (IMP-03, IMP-05.2, IMP-06.4, IMP-07, IMP-08)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
  });

  test('cada um escreve uma palavra, votação secreta, desfazer e pontos na sessão', async ({
    page,
  }) => {
    await openImpostor(page);
    await page.getByRole('radio', { name: 'Escritas pelo grupo' }).click();
    await expect(
      visibleText(page, /o celular passa por todos para escreverem as palavras/),
    ).toBeVisible();
    await page.getByRole('radio', { name: 'Fechada' }).click();
    await button(page, 'Começar Impostor').click();

    // IMP-03.1: o celular passa por todos para escrever palavra e dica.
    for (const name of PLAYERS) {
      await expectPassTo(page, name);
      await swipe(page);
      await page.getByRole('textbox', { name: 'Palavra secreta' }).fill(`Palavra ${name}`);
      await button(page, 'Salvar palavra').click();
      await expect(visibleText(page, 'Escreva a dica para o impostor.')).toBeVisible();
      await page.getByRole('textbox', { name: 'Dica' }).fill(`Dica ${name}`);
      await button(page, 'Salvar palavra').click();
    }

    // Distribuição para os 4 (sem mestre).
    let impostor = '';
    let author = '';
    for (const name of PLAYERS) {
      await expectPassTo(page, name);
      const word = await seeSharedRole(page);
      if (word === null) impostor = name;
      else author = word.replace('Palavra ', '');
    }
    // IMP-03.3: quem escreveu a palavra sorteada não é o impostor.
    expect(impostor).not.toBe('');
    expect(author).not.toBe(impostor);

    // IMP-05.2: votação fechada, passa e repassa; ninguém vota em si.
    await expect(button(page, 'Encerrar partida')).toBeVisible();
    await button(page, 'Fechar rodada').click();
    const scapegoat = PLAYERS.find((n) => n !== impostor)!;
    for (const name of PLAYERS) {
      await expectPassTo(page, name);
      // Só a rodada pode ser encerrada: o ícone sai do topo na votação.
      await expect(button(page, 'Encerrar partida')).toHaveCount(0);
      await swipe(page);
      await expect(page.getByRole('radio', { name, exact: true })).toHaveCount(0);
      await page
        .getByRole('radio', { name: name === impostor ? scapegoat : impostor, exact: true })
        .click();
      await button(page, 'Confirmar voto').click();
    }
    await expect(visibleText(page, `${impostor} saiu do jogo`)).toBeVisible();
    await expect(visibleText(page, 'Era impostor!')).toBeVisible();
    await button(page, 'Acertou').click();
    await expect(visibleText(page, 'O impostor venceu!')).toBeVisible();

    // IMP-06.4: desfazer a resposta e responder de novo.
    await undoMove(page, 'Desfazer resposta do palpite');
    await expect(visibleText(page, 'Era impostor!')).toBeVisible();
    await button(page, 'Errou').click();
    await expect(visibleText(page, 'Os inocentes venceram!')).toBeVisible();
    await expect(visibleText(page, '+1 ponto para cada um')).toBeVisible();

    // IMP-07.2 e IMP-03.6: pontos e palavras restantes no placar do Impostor.
    await button(page, 'Ver placar do Impostor').click();
    await expect(page.getByLabel(`${scapegoat}: 1 ponto`)).toBeVisible();
    await expect(page.getByLabel(`${impostor}: `)).toHaveCount(0);
    await expect(page.getByLabel('Palavras restantes: 3')).toBeVisible();

    // Voltar do placar leva ao resultado, e de lá ao menu da sessão.
    await page.goBack();
    await expect(visibleText(page, 'Os inocentes venceram!')).toBeVisible();
    await button(page, 'Voltar ao menu').click();
    await expect(page.getByRole('tab', { name: 'Jogar' }).filter({ visible: true })).toBeVisible();

    // O placar também abre pelo Histórico de partidas da sessão (IMP-07.2, RF-09.3).
    await openMenuTab(page, 'Sessão');
    await button(page, 'Histórico de partidas').click();
    await page
      .getByRole('button', { name: /^Placar do Impostor/ })
      .filter({ visible: true })
      .click();
    await expect(page.getByLabel(`${scapegoat}: 1 ponto`)).toBeVisible();
    await page.goBack();
    await page.goBack();
    await openMenuTab(page, 'Jogar');

    // A próxima partida usa o banco, sem pedir palavras de novo.
    await openImpostor(page);
    await expect(visibleText(page, /Há 3 palavras guardadas na sessão/)).toBeVisible();
    await button(page, 'Começar Impostor').click();
    await expectPassTo(page, 'Ana');
    await expect(visibleText(page, /^1 de 4$/)).toBeVisible();
  });

  test('timer volta pausado de onde parou (IMP-08.1)', async ({ page }) => {
    await page.clock.install();
    await openImpostor(page);
    await page.getByRole('radio', { name: 'Mestre' }).click();
    await page.getByRole('radio', { name: 'Ana' }).click();
    await button(page, 'Começar Impostor').click();
    await swipe(page);
    await page.getByRole('textbox', { name: 'Palavra secreta' }).fill('Praia');
    await page.getByRole('textbox', { name: 'Dica' }).fill('Verão');
    await button(page, 'Confirmar').click();
    for (const name of ['Bruno', 'Carla', 'Davi']) {
      await expectPassTo(page, name);
      await seeSharedRole(page);
    }
    await expect(page.getByLabel('Tempo restante: 2:00')).toBeVisible();
    await button(page, 'Começar').click();
    await page.clock.runFor('00:30');
    await expect(page.getByLabel('Tempo restante: 1:30')).toBeVisible();

    await page.goBack();
    await page.clock.runFor('00:20');
    await button(page, 'Continuar Impostor').click();
    await expect(page.getByLabel('Tempo restante: 1:30')).toBeVisible();
    await expect(button(page, 'Retomar')).toBeVisible();
  });

  test('configura na Nova partida e continua pelo menu da sessão (IMP-01.8)', async ({ page }) => {
    // Não fica mais como botão próprio no menu da sessão.
    await expect(button(page, 'Impostor')).toHaveCount(0);
    await openImpostor(page);
    await page.getByRole('radio', { name: 'Mestre' }).click();
    await page.getByRole('radio', { name: 'Ana' }).click();
    await button(page, 'Começar Impostor').click();
    await swipe(page);
    await page.getByRole('textbox', { name: 'Palavra secreta' }).fill('Praia');
    await page.getByRole('textbox', { name: 'Dica' }).fill('Verão');
    await button(page, 'Confirmar').click();
    await expectPassTo(page, 'Bruno');

    // Por baixo da partida fica o menu da sessão: a partida em andamento continua de lá.
    await page.goBack();
    await button(page, 'Continuar Impostor').click();
    await expectPassTo(page, 'Bruno');

    // O placar do Impostor não fica na Nova partida: abre pelo Histórico de partidas (IMP-07.2).
    await page.goBack();
    await openImpostor(page);
    await expect(button(page, 'Começar Impostor')).toBeVisible();
    await expect(
      page.getByRole('button', { name: /^Placar do Impostor/ }).filter({ visible: true }),
    ).toHaveCount(0);
  });
});
