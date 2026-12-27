import type { Page } from '@playwright/test';

import { expect, test, type NewContext } from './fixtures';
import { createSession, OFFLINE, ONLINE, openHome, openMenuTab, visibleText } from './helpers';
import { expectCovered, hold, swipe } from './swipe';

test.skip(({ browserName }) => browserName !== 'chromium', 'Mesmo navegador dos testes da sala.');

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
const option = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
const covered = (page: Page) => button(page, 'Segure para ver a palavra');

/** Ana abre a sala, e os convidados (Bia, Caio e Duda) entram. */
async function openRoom(
  page: Page,
  newContext: NewContext,
  baseURL: string | undefined,
  guests = ['Bia', 'Caio', 'Duda'],
) {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', ...guests]);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await option(page, 'Ana').click();
  await button(page, 'Abrir sala').click();
  const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
  const [bia, caio, duda] = await Promise.all(
    guests.map(async (name) => {
      const guest = await (await newContext({ baseURL })).newPage();
      await guest.goto(`/s/${code}`);
      await button(guest, name).click();
      await expect(guest.getByRole('heading', { name })).toBeVisible();
      return guest;
    }),
  );
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  return { bia, caio, duda };
}

/** Sorteia sempre os mesmos times: Ana e Bia contra Caio e Duda. */
async function chooseMime(page: Page) {
  await button(page, ONLINE).click();
  await option(page, 'Mímica').click();
  await expect(button(page, 'Começar Mímica')).toBeDisabled();
  await button(page, 'Sortear times').click();
  await page.evaluate(() => {
    let seed = 1;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  });
  await button(page, 'Sortear').click();
  await button(page, 'Voltar para Mímica').click();
}

/** MIM-02: a palavra só aparece enquanto a pessoa segura, e nunca traz proibidas. */
async function peek(page: Page) {
  await expect(covered(page)).toBeVisible();
  await expect(page.getByLabel(/^Palavra: /)).toHaveCount(0);
  await hold(page);
  const shown = page.getByLabel(/^Palavra: /);
  await expect(shown).toBeVisible();
  await expect(visibleText(page, 'Não pode falar:')).toHaveCount(0);
  const label = (await shown.getAttribute('aria-label'))!;
  await page.mouse.up();
  await expect(shown).toHaveCount(0);
  return label.replace('Palavra: ', '');
}

test('MIM-02: quem faz a mímica e os outros times seguram para ver, e o colega nunca recebe', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await page.clock.install();
  const { bia, caio, duda } = await openRoom(page, newContext, baseURL);
  await chooseMime(page);
  // RF-14.17: o convidado vê o jogo escolhido e, depois, o resumo recolhido.
  await expect(bia.getByRole('heading', { name: 'Mímica', exact: true })).toBeVisible();
  await expect(option(page, 'Ações para mímica')).toBeChecked();
  await expect(option(page, 'Várias')).toBeChecked();
  await expect(option(page, 'Por rodadas')).toBeChecked();
  await option(page, '30 s').click();
  await button(page, 'Diminuir rodadas').click();
  await button(page, 'Diminuir rodadas').click();
  await button(page, 'Começar Mímica').click();

  // Ana, a host, faz a mímica no dela: a palavra também fica coberta.
  await expect(bia.getByText('Placar · Rodada 1 de 1')).toBeVisible();
  await button(bia, 'Mímica. Como se joga').click();
  await expect(bia.getByText(/faz a mímica sem falar/)).toBeVisible();
  await button(bia, 'Mímica. Como se joga').click();
  await swipe(page);
  const first = await peek(page);
  expect(await peek(caio)).toBe(first);
  // RNF-11: já vista, a palavra coberta muda de cor, e continua assim depois de pausar.
  await expectCovered(caio, 'Segure para ver a palavra', 'visto');
  await button(page, 'Pausar').click();
  await expect(covered(caio)).toHaveCount(0);
  await button(page, 'Continuar').click();
  await expectCovered(caio, 'Segure para ver a palavra', 'visto');
  await expect(bia.getByText('Adivinhe a mímica!')).toBeVisible();
  await expect(covered(bia)).toHaveCount(0);
  for (const device of [page, bia, caio, duda]) {
    await expect(button(device, 'Disse uma proibida')).toHaveCount(0);
  }
  await expect(button(caio, 'Acertou')).toHaveCount(0);
  // MIM-01.4: com várias palavras, o acerto traz a próxima.
  await button(page, 'Acertou').click();
  await expect(bia.getByText(/· 1 acerto$/)).toBeVisible();
  await expectCovered(caio, 'Segure para ver a palavra', 'novo');
  expect(await peek(page)).not.toBe(first);
  await page.clock.fastForward(31_000);
  await expect(bia.getByText('Time 1: 1 ponto nesta vez')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Proibida', exact: true })).toHaveCount(0);
  await button(page, 'Confirmar e passar a vez').click();

  // MIM-02.1: Caio joga no aparelho dele; Bia, do outro time, confere.
  await expect(caio.getByRole('heading', { name: 'Sua vez, Caio!' })).toBeVisible();
  await button(caio, 'Começar').click();
  expect(await peek(caio)).toBe(await peek(bia));
  await expect(covered(duda)).toHaveCount(0);
  await button(caio, 'Pular').click();
  await expect(duda.getByText(/· 0 acertos$/)).toBeVisible();
  await page.clock.fastForward(31_000);
  await button(page, 'Confirmar e ver o resultado').click();
  await expect(duda.getByText('Time 1 venceu!')).toBeVisible();

  // MIM-04.1: "Jogar de novo" volta para a Mímica, com a mesma configuração.
  await button(page, 'Jogar de novo').click();
  await expect(button(page, 'Começar Mímica')).toBeEnabled();
  await expect(option(page, '30 s')).toBeChecked();
});

test('MIM-01: uma palavra por vez e fim por pontos, com as palavras do grupo', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { bia, caio, duda } = await openRoom(page, newContext, baseURL);
  await chooseMime(page);
  await option(page, 'Uma só').click();
  await option(page, 'Por pontos').click();
  for (let i = 0; i < 9; i++) await button(page, 'Diminuir pontos').click();
  await option(page, 'Escritas pelo grupo').click();
  await button(page, 'Diminuir Palavras por jogador').click();
  await button(page, 'Diminuir Palavras por jogador').click();
  await button(page, 'Escrever palavras').click();

  // MIM-01.3: sem campo de proibidas.
  const write = async (device: Page, text: string, action: string) => {
    const field = device.getByRole('textbox', { name: 'Palavra 1' }).filter({ visible: true });
    await field.fill(text);
    await expect(device.getByRole('textbox', { name: /^Proibidas/ })).toHaveCount(0);
    await button(device, action).click();
  };
  await write(bia, 'Remar', 'Enviar palavra');
  await write(caio, 'Nadar', 'Enviar palavra');
  await write(duda, 'Voar', 'Enviar palavra');
  await swipe(page);
  await write(page, 'Pular', 'Guardar palavra');

  // MIM-01.4: o acerto encerra a vez.
  await expect(bia.getByText('Placar · Rodada 1 · até 1 ponto')).toBeVisible();
  await swipe(page);
  expect(['Nadar', 'Voar']).toContain(await peek(page));
  await button(page, 'Acertou').click();
  await expect(bia.getByRole('heading', { name: 'Acertou!' })).toBeVisible();
  // MIM-01.5: o Time 1 chegou à meta, mas o Time 2 ainda joga nesta rodada.
  await button(page, 'Confirmar e passar a vez').click();
  await button(caio, 'Começar').click();
  await button(caio, 'Acertou').click();
  await button(page, 'Confirmar e ver o resultado').click();
  await expect(duda.getByText('Empate: Time 1 e Time 2')).toBeVisible();
});

test('MIM-06: sem times, todos adivinham, e quem faz a mímica diz quem acertou', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { bia, caio } = await openRoom(page, newContext, baseURL, ['Bia', 'Caio']);
  await button(page, ONLINE).click();
  await option(page, 'Mímica').click();
  // MIM-06.1: com 3 jogadores, "Sem times" já vem escolhido.
  await expect(option(page, 'Sem times')).toBeChecked();
  await expect(button(page, 'Sortear times')).toHaveCount(0);
  await option(page, 'Uma só').click();
  await option(page, 'Por pontos').click();
  for (let i = 0; i < 8; i++) await button(page, 'Diminuir pontos').click();
  await button(page, 'Começar Mímica').click();

  // MIM-06.2: Ana, a host, faz a mímica, e ninguém mais recebe a palavra.
  await swipe(page);
  await peek(page);
  for (const guest of [bia, caio]) {
    await expect(guest.getByText('Adivinhe a mímica!')).toBeVisible();
    await expect(covered(guest)).toHaveCount(0);
  }
  await button(page, 'Acertou').click();
  await expect(button(page, 'Ana')).toHaveCount(0);
  await button(page, 'Bia').click();
  // MIM-06.3: com uma palavra por vez, o nome encerra a vez, e os dois pontuam.
  await expect(caio.getByText('Bia acertou')).toBeVisible();
  await expect(option(page, 'Proibida')).toHaveCount(0);
  await button(page, 'Confirmar e passar a vez').click();
  await expect(caio.getByLabel('Ana: 1 ponto')).toBeVisible();
  await expect(caio.getByLabel('Bia: 1 ponto')).toBeVisible();

  // Bia faz a mímica no aparelho dela, e o host também adivinha.
  await button(bia, 'Começar').click();
  await peek(bia);
  await expect(visibleText(page, 'Adivinhe a mímica!')).toBeVisible();
  await expect(covered(page)).toHaveCount(0);
  await button(bia, 'Acertou').click();
  await button(bia, 'Caio').click();
  // Bia chegou à meta, mas Caio ainda joga nesta rodada.
  await button(page, 'Confirmar e passar a vez').click();
  await button(caio, 'Começar').click();
  await button(caio, 'Acertou').click();
  await button(caio, 'Bia').click();
  await button(page, 'Confirmar e ver o resultado').click();
  await expect(caio.getByText('Bia venceu!')).toBeVisible();
  await expect(caio.getByLabel('1º Bia: 3 pontos')).toBeVisible();
});

test('MIM-04.2: o jogo e o preset Mímica não andam ao mesmo tempo', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await openRoom(page, newContext, baseURL);
  await chooseMime(page);
  await button(page, 'Começar Mímica').click();
  await expect(visibleText(page, /^Placar · Rodada 1 de 3$/)).toBeVisible();
  await page.goBack();

  // Pela offline, o preset continua a partida da sala, e pelo menu ela abre na tela do jogo.
  await button(page, OFFLINE).click();
  await option(page, 'Mímica').click();
  await button(page, 'Continuar Mímica').click();
  await expect(visibleText(page, /^Placar · Rodada 1 de 3$/)).toBeVisible();
});
