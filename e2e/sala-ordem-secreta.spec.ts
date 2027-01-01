import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, ONLINE, visibleText } from './helpers';
import { hold, swipe } from './swipe';

const tema = 'Sons, do mais baixo ao mais alto';
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
const segredo = (page: Page) => button(page, /^Seu número é \d+$/);
const posicao = (page: Page, name: string) => page.getByLabel(new RegExp(`^${name}, \\d+º lugar$`));

async function verNumero(page: Page) {
  await expect(segredo(page)).toHaveCount(0);
  await hold(page);
  await expect(segredo(page)).toBeVisible();
  const label = await segredo(page).getAttribute('aria-label');
  await page.mouse.up();
  await expect(segredo(page)).toHaveCount(0);
  return Number(label?.split(' ').at(-1));
}

async function abrirSala(page: Page, players = ['Ana', 'Bia', 'Caio']) {
  await openHome(page);
  await createSession(page, 'Noite de jogos', players);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const codigo = await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent();
  return codigo!;
}

async function entrar(page: Page, codigo: string, nome: string) {
  await page.goto(`/s/${codigo}`);
  await button(page, nome).click();
  await expect(visibleText(page, 'Aguardando o host')).toBeVisible();
}

async function comecar(page: Page, { allowSwap = false, shuffleOrder = false } = {}) {
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Ordem Secreta', exact: true }).click();
  await page.getByRole('textbox', { name: 'Tema' }).fill(tema);
  const swapOption = page.getByRole('checkbox', { name: 'Permitir trocar dois nomes' });
  await expect(swapOption).not.toBeChecked();
  if (allowSwap) await swapOption.check();
  const shuffleOption = page.getByRole('checkbox', { name: 'Ordem inicial aleatória' });
  await expect(shuffleOption).not.toBeChecked();
  if (shuffleOrder) await shuffleOption.check();
  await button(page, 'Começar Ordem Secreta').click();
}

test('ORD-05: distribuição mista, reconexão, troca e resultado aparecem nos aparelhos', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const codigo = await abrirSala(page);
  const bia = await (await newContext({ baseURL })).newPage();
  await entrar(bia, codigo, 'Bia');
  await comecar(page, { allowSwap: true });

  // Bia vê seu número e recarrega antes de confirmar. Caio ainda está sem aparelho.
  const biaNumero = await verNumero(bia);
  await bia.reload();
  await expect(button(bia, 'Já vi meu número')).toBeDisabled();
  expect(await verNumero(bia)).toBe(biaNumero);
  const anaNumero = await verNumero(page);
  await swipe(page);
  await expect(page.getByRole('heading', { name: 'Caio', exact: true })).toBeVisible();

  const endereco = page.url();
  await button(bia, 'Segure para ver seu número').dispatchEvent('click');
  await expect(segredo(bia)).toBeVisible();
  await page.goto('about:blank');
  const aguardando = visibleText(bia, /^Aguardando o host voltar\./);
  await expect(aguardando).toBeVisible();
  await expect(segredo(bia)).toHaveCount(0);
  // O cartão ainda funciona durante a queda, mas volta coberto quando o host retorna.
  await button(bia, 'Segure para ver seu número').dispatchEvent('click');
  await expect(segredo(bia)).toBeVisible();
  await page.goto(endereco);
  await expect(aguardando).toHaveCount(0);
  await expect(segredo(bia)).toHaveCount(0);

  await page.goto('about:blank');
  await expect(aguardando).toBeVisible();
  await button(bia, 'Já vi meu número').click();
  await expect(visibleText(bia, /Sua jogada está guardada/)).toBeVisible();
  await page.goto(endereco);
  await expect(visibleText(page, '2 de 3 já viram')).toBeVisible();

  const duda = await (await newContext({ baseURL })).newPage();
  await duda.goto(`/s/${codigo}`);
  await duda.getByRole('textbox', { name: 'Seu nome' }).fill('Duda');
  await button(duda, 'Entrar').click();
  await expect(
    visibleText(duda, 'Tem uma partida em andamento. Você entra na próxima.'),
  ).toBeVisible();
  await expect(button(duda, 'Segure para ver seu número')).toHaveCount(0);

  // FRA-01.4: a Roleta fica local enquanto a Ordem Secreta ocupa a sala.
  await page.goto(endereco.replace(/\/ordem-secreta.*/, ''));
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Roleta').click();
  await expect(visibleText(page, /^Tem um jogo na sala online/)).toBeVisible();
  await expect(duda.getByLabel(/^Roleta com/)).toHaveCount(0);
  await page.goto(endereco);

  const caioNumero = await verNumero(page);
  await swipe(page);
  await expect(visibleText(bia, 'Ordem proposta')).toBeVisible();
  await expect(bia.getByLabel('1º Ana: Oculto')).toBeVisible();
  expect(await verNumero(page)).toBe(anaNumero);
  await expect(bia.getByLabel('1º Ana: Oculto')).toBeVisible();

  const [first, second, third] = [
    { player: 'Ana', number: anaNumero },
    { player: 'Bia', number: biaNumero },
    { player: 'Caio', number: caioNumero },
  ].sort((a, b) => a.number - b.number);
  await posicao(page, first.player).focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await posicao(page, third.player).focus();
  if ((await posicao(page, third.player).getAttribute('aria-label'))?.endsWith('3º lugar')) {
    await page.keyboard.press('ArrowUp');
  }
  await expect(bia.getByLabel(`2º ${third.player}: Oculto`)).toBeVisible();
  await button(page, 'Confirmar ordem').click();
  expect(await verNumero(page)).toBe(anaNumero);
  const revelar = button(page, 'Revelar próximo número');
  await revelar.click();
  await expect(bia.getByLabel(`1º ${first.player}: ${first.number}`)).toBeVisible();
  await expect(bia.getByLabel(`2º ${third.player}: Oculto`)).toBeVisible();
  await button(page, 'Trocar dois nomes').click();
  await page.getByRole('checkbox', { name: `2º ${third.player}` }).click();
  await page.getByRole('checkbox', { name: `3º ${second.player}` }).click();
  await button(page, 'Trocar posições').click();
  await expect(bia.getByLabel(`2º ${second.player}: Oculto`)).toBeVisible();
  await revelar.click();
  await revelar.click();
  await expect(bia.getByRole('heading', { name: 'O grupo venceu' })).toBeVisible();
  await expect(bia.getByLabel(`3º ${third.player}: ${third.number}`)).toBeVisible();
  await expect(button(page, 'Segure para ver seu número')).toHaveCount(0);
  await button(page, 'Voltar ao menu').click();
  await expect(visibleText(bia, 'Aguardando o host')).toBeVisible();
  await openMenuTab(page, 'Sessão');
  await button(page, 'Histórico de partidas').click();
  await expect(page.getByLabel(/^Ordem Secreta, .*O grupo venceu\.$/)).toHaveCount(1);
});

test('ORD-05.1: host e convidado veem a mesma ordem inicial ao retomar', async ({
  page,
  newContext,
  baseURL,
}) => {
  const nomes = ['Ana', 'Bia', 'Caio'];
  const codigo = await abrirSala(page, nomes);
  const bia = await (await newContext({ baseURL })).newPage();
  await entrar(bia, codigo, 'Bia');
  await comecar(page, { shuffleOrder: true });

  await verNumero(bia);
  await button(bia, 'Já vi meu número').click();
  for (const nome of ['Ana', 'Caio']) {
    await expect(page.getByRole('heading', { name: nome, exact: true })).toBeVisible();
    await verNumero(page);
    await swipe(page);
  }
  await expect(visibleText(bia, 'Ordem proposta')).toBeVisible();
  const labels = await Promise.all(
    nomes.map((nome) => posicao(page, nome).getAttribute('aria-label')),
  );

  await page.reload();
  for (const [index, nome] of nomes.entries()) {
    const lugar = labels[index]?.match(/\d+º/)?.[0];
    await expect(posicao(page, nome)).toHaveAccessibleName(`${nome}, ${lugar} lugar`);
    await expect(bia.getByLabel(`${lugar} ${nome}: Oculto`)).toBeVisible();
  }
  await button(page, 'Confirmar ordem').click();
  await expect(button(page, 'Revelar próximo número')).toBeVisible();
});

test('ORD-05: sala fechada mantém sorteio e confirmações no passa e repassa', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const codigo = await abrirSala(page);
  const bia = await (await newContext({ baseURL })).newPage();
  const caio = await (await newContext({ baseURL })).newPage();
  await entrar(bia, codigo, 'Bia');
  await entrar(caio, codigo, 'Caio');
  await comecar(page);

  const biaNumero = await verNumero(bia);
  const caioNumero = await verNumero(caio);
  expect(caioNumero).not.toBe(biaNumero);
  await button(bia, 'Já vi meu número').click();
  const anaNumero = await verNumero(page);
  await swipe(page);
  await expect(visibleText(page, 'Faltam: Caio')).toBeVisible();
  await expect(visibleText(page, 'Aguardando os números')).toBeVisible();
  expect(await verNumero(page)).toBe(anaNumero);
  await expect(visibleText(page, 'Faltam: Caio')).toBeVisible();

  const endereco = page.url();
  await page.goto(endereco.replace(/ordem-secreta.*/, 'sala'));
  await button(page, 'Fechar sala').click();
  await page.getByRole('alert').getByRole('button', { name: 'Fechar', exact: true }).click();
  await expect(visibleText(caio, 'Sala encerrada')).toBeVisible();
  await page.goto(endereco);
  await expect(page.getByRole('heading', { name: 'Caio', exact: true })).toBeVisible();
  expect(await verNumero(page)).toBe(caioNumero);
  await swipe(page);
  await expect(button(page, 'Confirmar ordem')).toBeVisible();
  await expect(button(page, 'Segure para ver seu número')).toHaveCount(0);
  await button(page, 'Confirmar ordem').click();
  await expect(button(page, 'Revelar próximo número')).toBeVisible();
  await expect(button(page, 'Segure para ver seu número')).toHaveCount(0);
});

test('ORD-05.3: cartão do host em tela estreita mantém arraste, rolagem e rodapé', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 320, height: 740 });
  const names = ['Ana', 'Bia', ...Array.from({ length: 10 }, (_, i) => `Pessoa ${i + 3}`)];
  const codigo = await abrirSala(page, names);
  const bia = await (await newContext({ baseURL })).newPage();
  await entrar(bia, codigo, 'Bia');
  await comecar(page);
  await verNumero(bia);
  await button(bia, 'Já vi meu número').click();
  const anaNumero = await verNumero(page);
  await swipe(page);
  for (const name of names.slice(2)) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await verNumero(page);
    await swipe(page);
  }

  const confirmar = button(page, 'Confirmar ordem');
  await expect(confirmar).toBeInViewport({ ratio: 0.9 });
  expect(await verNumero(page)).toBe(anaNumero);
  const last = posicao(page, 'Pessoa 12');
  await last.scrollIntoViewIfNeeded();
  const bounds = await last.evaluate((element) => {
    let view = element.parentElement;
    while (view && !/auto|scroll/.test(getComputedStyle(view).overflowY)) view = view.parentElement;
    if (!view) throw new Error('Lista rolável de jogadores não encontrada');
    const { top, bottom } = view.getBoundingClientRect();
    return { top, bottom };
  });
  await expect(last).toBeInViewport({ ratio: 0.9 });
  const box = (await last.boundingBox())!;
  const x = box.x + box.width / 2;
  await page.mouse.move(x, box.y + box.height / 2);
  await page.mouse.down();
  try {
    await page.mouse.move(x, bounds.top + 12, { steps: 10 });
    await expect(last).toHaveAccessibleName('Pessoa 12, 1º lugar');
  } finally {
    await page.mouse.up();
  }

  await expect(confirmar).toBeInViewport({ ratio: 0.9 });
  await confirmar.click();
  expect(await verNumero(page)).toBe(anaNumero);
  const revelar = button(page, 'Revelar próximo número');
  for (let i = 1; i < names.length; i++) {
    await expect(revelar).toBeInViewport({ ratio: 0.9 });
    await revelar.click();
    await expect(page.getByLabel(new RegExp(`^${i}º .+: [0-9]+$`))).toBeInViewport({
      ratio: 0.9,
    });
  }
  await revelar.click();
  await expect(button(page, 'Segure para ver seu número')).toHaveCount(0);
});

test('ORD-05: só repete a rodada online quando há convidado conectado', async ({
  page,
  newContext,
  baseURL,
}) => {
  const codigo = await abrirSala(page);
  const bia = await (await newContext({ baseURL })).newPage();
  await entrar(bia, codigo, 'Bia');
  await comecar(page);

  const endereco = page.url();
  await page.goto(endereco.replace(/\/ordem-secreta.*/, '/campainha'));
  await expect(
    page.getByRole('radio', { name: 'Cada um no seu celular. Na sala agora: Ordem Secreta' }),
  ).toBeDisabled();
  await page.goto(endereco);

  await verNumero(bia);
  await button(bia, 'Já vi meu número').click();
  await verNumero(page);
  await swipe(page);
  await verNumero(page);
  await swipe(page);
  await button(page, 'Confirmar ordem').click();
  const revelar = button(page, 'Revelar próximo número');
  for (let step = 0; step < 3; step++) {
    await expect(button(page, 'Trocar dois nomes')).toHaveCount(0);
    await revelar.click();
  }
  await expect(button(page, 'Trocar dois nomes')).toHaveCount(0);

  const repetir = button(page, 'Jogar de novo');
  await expect(repetir).toBeEnabled();
  await bia.context().close();
  await expect(repetir).toBeDisabled();

  const caio = await (await newContext({ baseURL })).newPage();
  await caio.goto(`/s/${codigo}`);
  await button(caio, 'Caio').click();
  await expect(repetir).toBeEnabled();
  await repetir.click();
  await expect(button(caio, 'Segure para ver seu número')).toBeVisible();
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`RF-01.15: cores online (${colorScheme})`, async ({ page, newContext, baseURL }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme });
    const codigo = await abrirSala(page);
    const bia = await (await newContext({ baseURL, colorScheme })).newPage();
    await entrar(bia, codigo, 'Bia');
    await comecar(page);

    const biaNumero = await verNumero(bia);
    await button(bia, 'Já vi meu número').click();
    const anaNumero = await verNumero(page);
    await swipe(page);
    await expect(page.getByRole('heading', { name: 'Caio', exact: true })).toBeVisible();
    const caioNumero = await verNumero(page);
    await swipe(page);
    await expect(visibleText(bia, 'Ordem proposta')).toBeVisible();

    const [azul, laranja, verde] =
      colorScheme === 'light'
        ? ['rgb(37, 125, 224)', 'rgb(244, 114, 48)', 'rgb(0, 184, 148)']
        : ['rgb(51, 140, 237)', 'rgb(231, 102, 36)', 'rgb(0, 168, 136)'];
    // Mover Caio não muda sua cor nem expõe seu número.
    await posicao(page, 'Caio').focus();
    await page.keyboard.press('ArrowUp');
    const ordem = [
      { nome: 'Ana', numero: anaNumero, cor: azul },
      { nome: 'Caio', numero: caioNumero, cor: verde },
      { nome: 'Bia', numero: biaNumero, cor: laranja },
    ];
    for (const [index, { nome, cor }] of ordem.entries()) {
      const label = `${index + 1}º ${nome}: Oculto`;
      await expect(posicao(page, nome).locator('..').getByTestId('player-color-mark')).toHaveCSS(
        'background-color',
        cor,
      );
      await expect(bia.getByLabel(label).getByTestId('player-color-mark')).toHaveCSS(
        'background-color',
        cor,
      );
    }

    await button(page, 'Confirmar ordem').click();
    const revelar = button(page, 'Revelar próximo número');
    await revelar.click();
    await expect(visibleText(bia, 'Revelação dos números')).toBeVisible();
    for (const [index, { nome, numero, cor }] of ordem.entries()) {
      const label = `${index + 1}º ${nome}: ${index === 0 ? numero : 'Oculto'}`;
      for (const aparelho of [page, bia]) {
        await expect(aparelho.getByLabel(label).getByTestId('player-color-mark')).toHaveCSS(
          'background-color',
          cor,
        );
      }
    }

    await revelar.click();
    await revelar.click();
    await expect(bia.getByRole('heading', { name: /^O grupo (venceu|perdeu)$/ })).toBeVisible();
    for (const [index, { nome, numero, cor }] of ordem.entries()) {
      const label = `${index + 1}º ${nome}: ${numero}`;
      for (const aparelho of [page, bia]) {
        await expect(aparelho.getByLabel(label).getByTestId('player-color-mark')).toHaveCSS(
          'background-color',
          cor,
        );
      }
    }
  });
}
