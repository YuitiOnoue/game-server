import type { Browser, BrowserContext, Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, createSession, openHome, visibleText } from './helpers';

/**
 * App aberto e parado não trabalha sem motivo (RNF-12). Cada tela fica 2 s sem toque, e o teste
 * conta quantas vezes a página acordou: cronômetros, quadros de animação, renderizações do React,
 * pedidos ao banco e à rede. No Chromium mede também a CPU da página e do banco, que pega o laço
 * que não usa nada disso.
 */

const JANELA_MS = 2_000;
/** Tempo para a tela terminar de abrir e sossegar. */
const PRAZO_MS = 15_000;
/** Medido entre 0% e 3% com a tela parada; um laço sem fim usa perto de 100%. */
const CPU_MAXIMA = 15;

/** Conta, dentro da página, tudo que a faz trabalhar sem um toque. */
async function contarAtividade(alvo: BrowserContext) {
  await alvo.addInitScript(() => {
    const contagem: Record<string, number> = {};
    Object.assign(window, { atividadeDoTeste: contagem });
    const contar = (tipo: string) => {
      contagem[tipo] = (contagem[tipo] ?? 0) + 1;
    };
    /** Conta as chamadas da função ou, em `aoRodar`, cada vez que o callback dela roda. */
    const observar = (dono: object, nome: string, tipo: string, aoRodar = false) => {
      const original = Reflect.get(dono, nome) as (...args: unknown[]) => unknown;
      Reflect.set(dono, nome, function (this: unknown, ...args: unknown[]) {
        const callback = args[0];
        if (!aoRodar) contar(tipo);
        else if (typeof callback === 'function') {
          args[0] = (...valores: unknown[]) => {
            contar(tipo);
            return callback(...valores);
          };
        }
        return Reflect.apply(original, this, args);
      });
    };
    observar(window, 'setTimeout', 'setTimeout', true);
    observar(window, 'setInterval', 'setInterval', true);
    observar(window, 'requestAnimationFrame', 'quadro de animação', true);
    observar(window, 'fetch', 'rede');
    // O React agenda as renderizações por MessagePort; o banco e a sala recebem mensagens.
    observar(MessagePort.prototype, 'postMessage', 'React');
    observar(Worker.prototype, 'postMessage', 'banco');
    observar(WebSocket.prototype, 'send', 'sala');
    window.WebSocket = new Proxy(window.WebSocket, {
      construct(original, args) {
        contar('conexão');
        return Reflect.construct(original, args);
      },
    });
  });
}

/** Segundos de CPU das páginas deste navegador, com os workers (o banco roda num deles). */
async function criarMedidorDeCpu(browser: Browser | null) {
  if (browser?.browserType().name() !== 'chromium') return null;
  const cdp = await browser.newBrowserCDPSession();
  return async () => {
    const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
    return new Map(
      processInfo.filter((p) => p.type === 'renderer').map((p) => [p.id, p.cpuTime] as const),
    );
  };
}

async function medir(page: Page) {
  const lerCpu = await criarMedidorDeCpu(page.context().browser());
  const lerContagem = () =>
    page.evaluate(() => ({
      ...(window as unknown as { atividadeDoTeste: Record<string, number> }).atividadeDoTeste,
    }));
  const antes = await lerContagem();
  const cpuAntes = await lerCpu?.();
  const inicio = Date.now();
  await page.waitForTimeout(JANELA_MS);
  const cpuDepois = await lerCpu?.();
  const segundos = (Date.now() - inicio) / 1000;
  const depois = await lerContagem();

  const atividade = Object.fromEntries(
    Object.entries(depois)
      .map(([tipo, total]) => [tipo, total - (antes[tipo] ?? 0)] as const)
      .filter(([, vezes]) => vezes > 0),
  );
  let cpu = 0;
  for (const [id, total] of cpuDepois ?? []) cpu += total - (cpuAntes?.get(id) ?? 0);
  const porSegundo = Object.values(atividade).reduce((soma, n) => soma + n, 0) / segundos;
  return { atividade, porSegundo, cpu: Math.round((cpu / segundos) * 100) };
}

/** Espera uma janela sossegada: passa na primeira, e falha se a tela nunca parar. */
async function esperarSossego(page: Page, tela: string, maximoPorSegundo = 0) {
  const prazo = Date.now() + PRAZO_MS;
  let medida = await medir(page);
  const agitada = () => medida.porSegundo > maximoPorSegundo || medida.cpu > CPU_MAXIMA;
  while (agitada() && Date.now() < prazo) medida = await medir(page);
  expect(
    agitada(),
    `"${tela}" continua trabalhando parada. Em ${JANELA_MS / 1000} s: ` +
      `${JSON.stringify(medida.atividade)}, CPU ${medida.cpu}%`,
  ).toBe(false);
}

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

test.beforeEach(({ context }) => contarAtividade(context));

/** Telas da sessão e um botão ou texto que só aparece com a tela pronta. */
const GRUPOS: Record<string, [rota: string, pronta: string][]> = {
  ferramentas: [
    ['timer', 'Começar'],
    ['roleta', 'Girar'],
    ['dados', 'Escolha os dados com + e −.'],
    ['contadores', 'Novo contador'],
    ['dedos', 'Cada um apoia um dedo na tela.'],
    ['campainha', 'Jogador 1'],
  ],
  jogos: [
    ['partida-nova', 'Começar partida'],
    ['stop', 'Começar Stop'],
    ['quem-sou-eu', 'Começar Quem sou eu?'],
    ['palavra-proibida', 'Começar Palavra proibida'],
    ['funcoes', 'Distribuir'],
  ],
  sessão: [
    ['jogadores', 'Ordenar'],
    ['sortear', 'Sortear'],
    ['historico', 'Nenhuma jogada de dados nesta sessão ainda.'],
    ['personagens', 'Nova lista'],
  ],
};

for (const [grupo, telas] of Object.entries(GRUPOS)) {
  test(`telas paradas não trabalham: ${grupo} (RNF-12)`, async ({ page }) => {
    await openHome(page);
    if (grupo === 'sessão') await esperarSossego(page, 'tela inicial');
    await createSession(page, 'Parada', ['Ana', 'Bia', 'Caio', 'Davi']);
    if (grupo === 'sessão') await esperarSossego(page, 'menu da sessão');
    const sessao = new URL(page.url()).pathname;
    for (const [rota, pronta] of telas) {
      await page.goto(`${sessao}/${rota}`);
      await expect(page.getByText(pronta, { exact: true }).filter({ visible: true })).toBeVisible();
      await esperarSossego(page, rota);
    }
  });
}

test('partida e timer em andamento só acordam para o relógio (RNF-12)', async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Parada', ['Ana', 'Bia']);
  const sessao = new URL(page.url()).pathname;
  await button(page, OFFLINE).click();
  await button(page, 'Começar partida').click();
  await expect(page.getByLabel('Vez de Ana')).toBeVisible();
  await esperarSossego(page, 'partida');

  await page.goto(`${sessao}/timer`);
  await button(page, 'Começar').click();
  await expect(button(page, 'Pausar')).toBeVisible();
  await esperarSossego(page, 'timer contando', 20);
});

test('sala online aberta não trabalha no host nem no convidado (RNF-12)', async ({
  page,
  newContext,
}) => {
  await openHome(page);
  await createSession(page, 'Parada', ['Ana', 'Bia']);
  await page.goto(`${new URL(page.url()).pathname}/sala`);
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const link = visibleText(page, /\/s\/[2-9A-HJ-NP-Z]{5}$/);
  await expect(link).toBeVisible();
  const codigo = (await link.textContent())!.slice(-5);

  const outro = await newContext();
  await contarAtividade(outro);
  const convidado = await outro.newPage();
  await convidado.goto(`/s/${codigo}`);
  await convidado.getByRole('button', { name: 'Bia', exact: true }).click();
  await expect(convidado.getByRole('heading', { name: 'Bia' })).toBeVisible();
  await esperarSossego(page, 'sala do host');
  await esperarSossego(convidado, 'sala do convidado');
});

test('a medição pega uma repetição sem fim', async ({ page, browserName }) => {
  await openHome(page);
  await esperarSossego(page, 'tela inicial');

  // Uma repetição leve, como reconectar a cada segundo, quase não usa CPU.
  const repeticao = await page.evaluate(() => Number(window.setInterval(() => undefined, 900)));
  expect((await medir(page)).porSegundo).toBeGreaterThan(0);
  await page.evaluate((id) => window.clearInterval(id), repeticao);

  // Um laço preso no worker, onde roda o banco, não acorda a página: só a CPU mostra.
  test.skip(browserName !== 'chromium', 'A CPU só é medida no Chromium.');
  await page.evaluate(() => {
    const codigo = new Blob(['for (;;);'], { type: 'text/javascript' });
    new Worker(URL.createObjectURL(codigo));
  });
  expect((await medir(page)).cpu).toBeGreaterThan(CPU_MAXIMA);
});
