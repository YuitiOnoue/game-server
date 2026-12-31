import { expect, test } from './fixtures';
import {
  OFFLINE,
  ONLINE,
  addPlayers,
  createSession,
  openHome,
  openMenuTab,
  playerList,
  visibleText,
} from './helpers';

test.describe('Menu da sessão em abas (RF-01.13)', () => {
  test('separa Jogar, Ferramentas e Sessão, sem histórico de jogadas no menu', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Domingo', ['Ana', 'Bruno', 'Carla']);

    // Começa na aba Jogar, com jogadores e jogos.
    await expect(page.getByRole('tab', { name: 'Jogar', selected: true })).toBeVisible();
    await expect(playerList(page, 3)).toBeVisible();
    await expect(visibleText(page, 'Partida offline')).toBeVisible();
    await expect(visibleText(page, 'Sortear times')).toBeVisible();
    // O Impostor fica dentro da Nova partida (IMP-01.8).
    await expect(visibleText(page, 'Impostor')).toHaveCount(0);
    await expect(visibleText(page, 'Dados e moeda')).toHaveCount(0);
    await expect(visibleText(page, 'Encerrar sessão')).toHaveCount(0);

    await openMenuTab(page, 'Ferramentas');
    await expect(page.getByRole('tab', { name: 'Ferramentas', selected: true })).toBeVisible();
    for (const label of ['Dados e moeda', 'Roleta', 'Timer', 'Contadores', 'Dedos na tela']) {
      await expect(visibleText(page, label)).toBeVisible();
    }
    // Presets e Dicionário ficam no fim da aba Ferramentas (RF-01.13).
    for (const label of ['Presets', 'Dicionário']) {
      await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible();
    }
    await expect(visibleText(page, 'Partida offline')).toHaveCount(0);

    // O histórico fica só no topo de Dados e moeda e da Roleta (RF-06.11).
    await expect(visibleText(page, 'Histórico de jogadas')).toHaveCount(0);

    // A aba escolhida continua ao voltar.
    await visibleText(page, 'Roleta').click();
    await expect(page).toHaveURL(/\/roleta(?:\?|$)/);
    await page.goBack();
    await expect(page.getByRole('tab', { name: 'Ferramentas', selected: true })).toBeVisible();

    await openMenuTab(page, 'Sessão');
    for (const label of ['Jogadores', 'Trocar sessão', 'Sair da sessão', 'Encerrar sessão']) {
      await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible();
    }
  });

  test('marca o que também tem versão online (RF-01.13, RF-10.14)', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Domingo', ['Ana', 'Bruno', 'Carla', 'Duda']);
    await openMenuTab(page, 'Ferramentas');
    const tool = 'Também funciona online, com a sala aberta';
    await expect(visibleText(page, tool)).toBeVisible();
    for (const name of ['Dados e moeda', 'Roleta', 'Campainha', 'Palavras']) {
      await expect(page.getByRole('button', { name, exact: true })).toHaveAccessibleDescription(
        tool,
      );
    }
    await expect(page.getByRole('button', { name: 'Timer' })).toHaveAccessibleDescription('');

    await openMenuTab(page, 'Jogar');
    for (const name of ['Sortear times', 'Sortear personagens']) {
      await expect(page.getByRole('button', { name, exact: true })).toHaveAccessibleDescription(
        tool,
      );
    }
    // A legenda vem depois dos botões (RF-01.13).
    const last = (await page
      .getByRole('button', { name: 'Sortear personagens', exact: true })
      .boundingBox())!;
    const legend = (await visibleText(page, tool).boundingBox())!;
    expect(legend.y).toBeGreaterThanOrEqual(last.y + last.height);
    await page.getByRole('button', { name: OFFLINE }).click();
    const game = 'Também tem na Partida online';
    await expect(visibleText(page, game)).toBeVisible();
    for (const name of [
      'Local secreto',
      'Impostor',
      'Quem sou eu?',
      'Stop',
      'Palavra proibida',
      'Funções secretas',
    ]) {
      await expect(page.getByRole('radio', { name, exact: true })).toHaveAccessibleDescription(
        game,
      );
    }
    await expect(page.getByRole('radio', { name: 'Fodinha' })).toHaveAccessibleDescription('');

    // Na Partida online não há o que marcar.
    await page.goBack();
    await page.getByRole('button', { name: ONLINE }).click();
    await expect(page.getByRole('radio', { name: 'Impostor', exact: true })).toBeVisible();
    await expect(visibleText(page, game)).toHaveCount(0);
  });

  test('sem seta no topo: sai pelo "Sair da sessão" e o voltar pergunta (RF-01.14)', async ({
    page,
  }) => {
    await openHome(page);
    // A tela inicial não tem mais Presets nem Dicionário (RF-01.13).
    await expect(visibleText(page, 'Presets')).toHaveCount(0);
    await expect(visibleText(page, 'Dicionário')).toHaveCount(0);
    await createSession(page, 'Domingo', ['Ana', 'Bruno']);
    await expect(
      page.getByRole('button', { name: /voltar|back/i }).filter({ visible: true }),
    ).toHaveCount(0);

    // O voltar do celular (aqui, o do navegador) pergunta antes de sair.
    await page.goBack();
    await expect(visibleText(page, 'Sair da sessão?')).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).filter({ visible: true }).click();
    await expect(page.getByRole('tab', { name: 'Jogar' }).filter({ visible: true })).toBeVisible();

    await page.goBack();
    await page.getByRole('button', { name: 'Sair', exact: true }).filter({ visible: true }).click();
    await expect(visibleText(page, 'Nova sessão')).toBeVisible();

    // "Sair da sessão" vai direto, e a sessão continua aberta para retomar.
    await page.getByRole('button', { name: 'Retomar sessão' }).click();
    await page
      .getByRole('button', { name: /Domingo/ })
      .filter({ visible: true })
      .click();
    await openMenuTab(page, 'Sessão');
    await page
      .getByRole('button', { name: 'Sair da sessão', exact: true })
      .filter({ visible: true })
      .click();
    await expect(visibleText(page, 'Nova sessão')).toBeVisible();
    await expect(visibleText(page, 'Sair da sessão?')).toHaveCount(0);
  });

  test('dois toques seguidos na seta voltam só uma tela (RF-01.14)', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Domingo', ['Ana', 'Bruno']);
    await openMenuTab(page, 'Ferramentas');
    await page.getByRole('button', { name: 'Dados e moeda' }).click();
    await expect(visibleText(page, 'Escolha os dados com + e −.')).toBeVisible();

    // Os dois toques chegam antes de a tela sair, como num celular lento.
    await page
      .getByLabel(/back$/i)
      .filter({ visible: true })
      .evaluate((arrow: HTMLElement) => {
        arrow.click();
        arrow.click();
      });
    await expect(
      page.getByRole('tab', { name: 'Ferramentas' }).filter({ visible: true }),
    ).toBeVisible();
    // Um segundo voltar indevido levaria à tela inicial logo em seguida.
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/sessao\/\d+$/);
    await expect(visibleText(page, 'Nova sessão')).toHaveCount(0);
  });

  test('entrar e voltar depressa com o navegador lento não tira o app da tela (RF-01.14)', async ({
    page,
  }) => {
    // Num celular ocupado, o navegador demora para voltar depois que o app pede.
    await page.addInitScript(() => {
      const go = History.prototype.go;
      History.prototype.go = function (delta) {
        setTimeout(() => go.call(this, delta), 200);
      };
    });
    await openHome(page);
    await createSession(page, 'Domingo', ['Ana', 'Bruno']);
    const online = page.getByRole('button', { name: ONLINE }).filter({ visible: true });
    const arrow = page.getByLabel(/back$/i).filter({ visible: true });
    const openAndBack = async () => {
      await online.click();
      await arrow.click();
      await expect(online).toBeVisible();
    };
    const settledLength = async () => {
      await page.waitForTimeout(1500);
      return page.evaluate(() => history.length);
    };
    await openAndBack();
    const length = await settledLength();
    for (let i = 0; i < 4; i++) await openAndBack();

    // O histórico do navegador segue o do app: nem cresce, nem fica uma tela atrás.
    expect(await settledLength()).toBe(length);
    await expect(page).toHaveURL(/\/sessao\/\d+$/);
    await page.evaluate(() => history.back());
    await expect(visibleText(page, 'Sair da sessão?')).toBeVisible();
  });

  test('em tela estreita, o nome não fica por cima do ícone de online (RNF-06)', async ({
    page,
  }) => {
    await openHome(page);
    await createSession(page, 'Domingo', ['Ana', 'Bruno']);
    for (const width of [320, 360]) {
      await page.setViewportSize({ width, height: 740 });
      await openMenuTab(page, 'Jogar');
      const name = 'Sortear personagens';
      const button = page.getByRole('button', { name, exact: true });
      const label = (await button.getByText(name, { exact: true }).boundingBox())!;
      const icon = (await button.locator('svg, [aria-hidden]').last().boundingBox())!;
      expect(label.x + label.width).toBeLessThanOrEqual(icon.x);
    }
  });
});

test('cartas do menu cabem em celular estreito, com o nome dentro (RF-01.13)', async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Domingo', ['Ana', 'Bruno']);
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 740 });
    for (const [tab, names] of [
      ['Jogar', [OFFLINE, ONLINE]],
      ['Ferramentas', ['Dados e moeda', 'Contadores', 'Campainha', 'Dicionário']],
      ['Sessão', ['Jogadores', 'Histórico de partidas']],
    ] as const) {
      await openMenuTab(page, tab);
      for (const name of names) {
        const card = page.getByRole('button', { name, exact: true });
        const box = (await card.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        const overflow = await card.evaluate((el) =>
          [...el.querySelectorAll('[dir="auto"]')].some((t) => t.scrollWidth > t.clientWidth + 1),
        );
        expect(overflow, `${name} em ${width}`).toBe(false);
      }
    }
  }
});

test('jogadores em duas colunas e, com sorteio, um time ao lado do outro (RF-01.13, RF-02.9)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 720 });
  await openHome(page);
  await createSession(page, 'Festa', ['Ana', 'Guilherme', 'Wellington', 'Maria Eduarda Souza']);
  const row = (name: string) => visibleText(page, name).locator('..');
  const left = async (name: string) => (await row(name).boundingBox())!.x;
  await expect(playerList(page, 4)).toBeVisible();
  expect(await left('Guilherme')).toBeGreaterThan(await left('Ana'));
  expect(await left('Wellington')).toBe(await left('Ana'));
  // Nome comprido quebra só entre as palavras, sem corte.
  for (const name of ['Guilherme', 'Wellington', 'Maria Eduarda Souza']) {
    const [lines, cut] = await visibleText(page, name).evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const tops = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
      return [tops.size, el.scrollWidth > el.clientWidth + 1];
    });
    expect(cut, name).toBe(false);
    expect(lines, name).toBeLessThanOrEqual(name.split(' ').length);
  }

  await page.getByRole('button', { name: 'Sortear times', exact: true }).click();
  await page.getByRole('button', { name: 'Sortear', exact: true }).click();
  await page.getByRole('button', { name: 'Voltar ao menu', exact: true }).click();
  const team = (name: string | RegExp) => page.getByLabel(name).filter({ visible: true });
  await expect(team(/^Time 1: /)).toBeVisible();
  // Cada nome aparece uma vez só, no time dele.
  await expect(playerList(page, 4)).toHaveCount(0);
  await expect(visibleText(page, 'Wellington')).toHaveCount(1);
  const [one, two] = [
    (await team(/^Time 1: /).boundingBox())!,
    (await team(/^Time 2: /).boundingBox())!,
  ];
  expect(two.y).toBe(one.y);
  expect(two.x).toBeGreaterThanOrEqual(one.x + one.width);

  await openMenuTab(page, 'Sessão');
  await page.getByRole('button', { name: 'Jogadores', exact: true }).click();
  await addPlayers(page, ['Iara']);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await expect(team('Sem time: Iara')).toBeVisible();
});

test('reabrir a Partida online não consulta o banco de novo (RF-10.14)', async ({ page }) => {
  // Cada consulta deixa a página parada: com muitas, toques seguidos travavam celulares lentos.
  await page.addInitScript(() => {
    const counter = window as unknown as { consultas: number };
    counter.consultas = 0;
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (message, options) {
      if ((message as { isSync?: boolean }).isSync) counter.consultas++;
      return post.call(this, message, options as StructuredSerializeOptions);
    };
  });
  const queries = () => page.evaluate(() => (window as unknown as { consultas: number }).consultas);
  await openHome(page);
  await createSession(page, 'Domingo', ['Ana', 'Bruno', 'Carla']);
  const online = page.getByRole('button', { name: ONLINE }).filter({ visible: true });
  const openAndBack = async () => {
    await online.click();
    await expect(visibleText(page, 'A sala está fechada')).toBeVisible();
    await page.getByLabel(/back$/i).filter({ visible: true }).click();
    await expect(online).toBeVisible();
  };
  await openAndBack();
  const before = await queries();
  expect(before).toBeGreaterThan(0);
  await openAndBack();
  expect(await queries()).toBe(before);

  // Uma gravação descarta o que estava guardado: a jogadora nova aparece.
  await openMenuTab(page, 'Sessão');
  await page
    .getByRole('button', { name: 'Jogadores', exact: true })
    .filter({ visible: true })
    .click();
  await addPlayers(page, ['Duda']);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await expect(playerList(page, 4)).toBeVisible();
});

test('jogos que pedem mais jogadores aparecem desabilitados, com quantos faltam (RF-10.13)', async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const radio = (name: string) =>
    page.getByRole('radio', { name, exact: true }).filter({ visible: true });
  await openHome(page);
  await createSession(page, 'Dupla', ['Ana', 'Bruno']);
  await button(OFFLINE).click();
  await expect(radio('Fodinha')).toBeEnabled();
  await expect(radio('Stop')).toBeEnabled();
  await expect(radio('Palavra proibida. Precisa de 4 jogadores. Faltam 2.')).toBeDisabled();
  await expect(radio('Impostor. Precisa de 3 jogadores. Falta 1.')).toBeDisabled();
  await page.goBack();

  // Com jogadores suficientes, o jogo fica liberado.
  await openMenuTab(page, 'Sessão');
  await button('Jogadores').click();
  await addPlayers(page, ['Carla', 'Davi']);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await expect(visibleText(page, /^Precisa de/)).toHaveCount(0);
  await button(OFFLINE).click();
  await expect(radio('Palavra proibida')).toBeEnabled();
  await radio('Impostor').click();
  await expect(radio('Impostor')).toBeChecked();
});
