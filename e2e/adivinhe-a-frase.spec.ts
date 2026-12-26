import { readFileSync } from 'node:fs';

import type { Page } from '@playwright/test';

import { expect, test, type NewContext } from './fixtures';
import { OFFLINE, ONLINE, createSession, openHome, openMenuTab, visibleText } from './helpers';

test.skip(({ browserName }) => browserName !== 'chromium', 'Mesmo navegador dos testes da sala.');

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

async function join(newContext: NewContext, baseURL: string, code: string, name: string) {
  const context = await newContext({ baseURL });
  const page = await context.newPage();
  await page.goto(`/s/${code}`);
  await page.getByRole('textbox', { name: 'Seu nome' }).fill(name);
  await button(page, 'Entrar').click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
  return page;
}

// Perto do limite de 160 letras: com três assim, nem todas cabem na imagem (FRA-05.4).
const LONG =
  ', mas antes alguém me explica de novo as regras desde o início, porque eu juro que li tudo e mesmo assim não entendi quase nada do que é para fazer';

/** O navegador de teste não abre o compartilhamento do celular: guarda o que iria para ele. */
async function mockShare(page: Page, supported: boolean) {
  await page.evaluate((supported) => {
    const share = async ({ files }: { files: File[] }) => {
      const [file] = files;
      Object.assign(window, { shared: `${file.name} ${file.type} ${file.size}` });
    };
    Object.defineProperty(navigator, 'canShare', { value: () => supported });
    Object.defineProperty(navigator, 'share', { value: share });
  }, supported);
}

async function submit(page: Page, text: string) {
  await page.getByRole('textbox', { name: 'Sua frase' }).fill(text);
  await button(page, 'Enviar frase').click();
}

async function confirmGuess(page: Page) {
  await button(page, 'Acertou').click();
  await button(page, 'Sim, acertou').click();
}

async function vote(first: Page, second: Page, firstPhrase: string, secondPhrase: string) {
  await expect(button(first, `${firstPhrase} (sua frase)`)).toBeDisabled();
  await expect(button(second, `${secondPhrase} (sua frase)`)).toBeDisabled();
  await button(first, secondPhrase).click();
  await button(second, firstPhrase).click();
}

test('FRA-01 a FRA-04: sala, sigilo em três aparelhos, retomada e as duas opções de rodada', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(130_000);
  await page.clock.install();
  /** A frase fica 5 s na tela antes da próxima vez (FRA-03); adianta o relógio do host. */
  const nextTurn = async (result: string) => {
    await expect(page.getByText(result)).toBeVisible();
    await page.clock.fastForward(5_000);
  };
  await openHome(page);
  await createSession(page, 'Frases', ['Ana']);
  await button(page, OFFLINE).click();
  await expect(page.getByRole('radio', { name: 'Partida livre' })).toBeVisible();
  await expect(page.getByRole('radio', { name: /^Adivinhe a frase/ })).toHaveCount(0);
  await page.goBack();
  // Com um jogador só, nenhum jogo online pode ser escolhido (RF-10.13).
  await button(page, ONLINE).click();
  await expect(
    page.getByRole('radio', { name: 'Adivinhe a frase. Precisa de 3 jogadores. Faltam 2.' }),
  ).toBeDisabled();
  await page.goBack();
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent();

  const bruno = await join(newContext, baseURL!, code!, 'Bruno');
  try {
    await page.goBack();
    await openMenuTab(page, 'Jogar');
    await button(page, ONLINE).click();
    const phrase = page.getByRole('radio', { name: /^Adivinhe a frase/ });
    await expect(phrase).toBeDisabled();

    const carla = await join(newContext, baseURL!, code!, 'Carla');
    try {
      await phrase.click();
      await button(page, 'Começar Adivinhe a frase').click();
      await expect(page.getByText('O grupo está escolhendo a sua frase')).toBeVisible();
      // RF-01.15: o nome da vez tem a mesma cor em todos os aparelhos.
      const turnMark = (device: Page) =>
        device
          .getByText(/^Vez de/)
          .filter({ visible: true })
          .getByTestId('inline-player-color-mark');
      await expect(turnMark(bruno)).toHaveCount(1);
      const color = await turnMark(bruno).evaluate((mark) => getComputedStyle(mark).color);
      await expect(turnMark(carla)).toHaveCSS('color', color);
      await submit(bruno, `Bora lá${LONG}`);
      await submit(carla, `Fechou${LONG}`);
      await vote(bruno, carla, `Bora lá${LONG}`, `Fechou${LONG}`);
      await expect(page.getByText('Sua vez, Ana! Ouça as dicas')).toBeVisible();
      await expect(page.getByText(/^(Bora lá|Fechou)/)).toHaveCount(0);
      await expect(bruno.getByText(/^(Bora lá|Fechou)/)).toBeVisible();
      await expect(bruno.getByLabel(/^Tempo decorrido:/)).toBeVisible();

      await page.reload();
      await expect(page.getByText('Sua vez, Ana! Ouça as dicas')).toBeVisible();
      await expect(page.getByText(/^(Bora lá|Fechou)/)).toHaveCount(0);
      await bruno.reload();
      await expect(bruno.getByText(/^(Bora lá|Fechou)/)).toBeVisible();
      await button(bruno, 'Sair da sala').click();
      await button(bruno, 'Sair').click();
      await expect(bruno.getByText('Você saiu da sala')).toBeVisible();
      await expect(page.getByLabel('Aguardando reconexão: Bruno.')).toBeVisible();
      await bruno.goto(`/s/${code}`);
      await button(bruno, 'Bruno').click();
      await expect(bruno.getByText(/^(Bora lá|Fechou)/)).toBeVisible();
      // FRA-03.2: cancelar mantém a vez; só a confirmação revela a frase.
      await button(bruno, 'Acertou').click();
      await expect(bruno.getByRole('alert', { name: 'Ana acertou?' })).toBeVisible();
      await button(bruno, 'Cancelar').click();
      await expect(bruno.getByRole('alert', { name: 'Ana acertou?' })).toHaveCount(0);
      await expect(page.getByText('Sua vez, Ana! Ouça as dicas')).toBeVisible();
      await confirmGuess(bruno);
      await expect(page.getByText('Acertou!')).toBeVisible();
      await expect(page.getByText(/^(Bora lá|Fechou)/)).toBeVisible();
      await nextTurn('Acertou!');

      // A cor acompanha o jogador: na vez do Bruno, é outra.
      await expect(turnMark(page)).toHaveCount(1);
      await expect(turnMark(page)).not.toHaveCSS('color', color);
      await submit(page, 'Só mais uma');
      await submit(carla, 'Tô chegando');
      await vote(page, carla, 'Só mais uma', 'Tô chegando');
      await expect(bruno.getByText('Sua vez, Bruno! Ouça as dicas')).toBeVisible();
      await expect(bruno.getByText(/^(Só mais uma|Tô chegando)$/)).toHaveCount(0);
      // FRA-03.2: só quem adivinha pode desistir; os outros só marcam o acerto.
      await expect(button(bruno, 'Acertou')).toHaveCount(0);
      for (const device of [page, carla]) {
        await expect(button(device, 'Acertou')).toBeVisible();
        await expect(button(device, 'Desistir')).toHaveCount(0);
      }
      await button(bruno, 'Desistir').click();
      await expect(bruno.getByText('Não acertou')).toBeVisible();
      await nextTurn('Não acertou');

      await submit(page, `Vai dar bom${LONG}`);
      await submit(bruno, `Confia${LONG}`);
      await vote(page, bruno, `Vai dar bom${LONG}`, `Confia${LONG}`);
      await confirmGuess(page);
      await expect(carla.getByText('Acertou!')).toBeVisible();
      await nextTurn('Acertou!');
      await button(page, 'Usar as outras frases').click();

      await expect(page.getByText('Rodada 2')).toBeVisible();
      await expect(page.getByText('Sua vez, Ana! Ouça as dicas')).toBeVisible();
      await confirmGuess(bruno);
      await nextTurn('Acertou!');
      await expect(bruno.getByText('Sua vez, Bruno! Ouça as dicas')).toBeVisible();
      await confirmGuess(page);
      await nextTurn('Acertou!');
      await expect(carla.getByText('Sua vez, Carla! Ouça as dicas')).toBeVisible();
      await confirmGuess(page);
      await nextTurn('Acertou!');
      await button(page, 'Escrever frases novas').click();
      await expect(bruno.getByText('Rodada 3')).toBeVisible();
      await expect(bruno.getByRole('textbox', { name: 'Sua frase' })).toBeVisible();

      // FRA-01.4: com a frase em andamento, o Impostor não começa e o convidado segue na frase.
      await page.goBack();
      await button(page, ONLINE).click();
      await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
      await expect(
        page.getByText('Adivinhe a frase está em andamento na sala.', { exact: false }),
      ).toBeVisible();
      await expect(button(page, 'Começar Impostor')).toHaveCount(0);
      await expect(bruno.getByRole('textbox', { name: 'Sua frase' })).toBeVisible();
      await button(page, 'Continuar Adivinhe a frase').click();
      await expect(page.getByText('Rodada 3')).toBeVisible();

      await mockShare(page, false);
      await mockShare(bruno, true);
      await button(page, 'Encerrar').click();
      await page
        .getByRole('alert', { name: 'Encerrar partida?' })
        .getByRole('button', { name: 'Encerrar' })
        // Toque duplo: o segundo não pode tirar o host das pérolas.
        .evaluate((button: HTMLElement) => {
          button.click();
          button.click();
        });

      // FRA-05: todos veem as pérolas até o host voltar ao menu.
      for (const device of [page, bruno, carla]) {
        await expect(device.getByLabel(/^Acerto mais rápido: \w+, \d+:\d\d$/)).toBeVisible();
        await expect(device.getByLabel(/^Acerto mais demorado: \w+, \d+:\d\d$/)).toBeVisible();
        await expect(device.getByLabel(/Vez de \w+\. Escrita por \w+\./)).toHaveCount(6);
        await expect(
          device.getByLabel(/Vez de Bruno\. Escrita por \w+\. 1 voto\. Não acertou\.$/),
        ).toHaveCount(1);
        await expect(device.getByLabel(/Sem votação\. Acertou em \d+:\d\d\.$/)).toHaveCount(3);
      }

      // FRA-05.4: sem compartilhar arquivos, o aparelho baixa a imagem; com, ela vai para o celular.
      const downloading = page.waitForEvent('download');
      await button(page, 'Baixar imagem').click();
      const download = await downloading;
      expect(download.suggestedFilename()).toBe('perolas-da-partida.png');
      const png = readFileSync(await download.path());
      expect(png.readUInt32BE(16)).toBe(1080);
      expect(png.readUInt32BE(20)).toBeLessThanOrEqual(2000);
      await button(bruno, 'Compartilhar imagem').click();
      await expect
        .poll(() => bruno.evaluate(() => (window as unknown as { shared?: string }).shared))
        .toMatch(/^perolas-da-partida\.png image\/png [1-9]\d+$/);

      await page.reload();
      await expect(page.getByLabel(/^Acerto mais rápido:/)).toBeVisible();
      await expect(bruno.getByLabel(/^Acerto mais rápido:/)).toBeVisible();
      await button(page, 'Voltar ao menu').click();
      await expect(button(page, ONLINE)).toBeVisible();
      await expect(bruno.getByRole('heading', { name: 'Bruno', exact: true })).toBeVisible();

      // RF-09.5: a mesma tela abre pelo histórico, só no celular do host.
      await openMenuTab(page, 'Sessão');
      await button(page, 'Histórico de partidas').click();
      await page.getByRole('button', { name: /^Adivinhe a frase, .*5 de 6 frases/ }).click();
      await expect(page.getByLabel(/Vez de \w+\. Escrita por \w+\./)).toHaveCount(6);
      await expect(button(page, 'Voltar ao menu')).toHaveCount(0);
      await expect(bruno.getByRole('heading', { name: 'Bruno', exact: true })).toBeVisible();
    } finally {
      await carla.context().close();
    }
  } finally {
    await bruno.context().close();
  }
});
