import type { Page } from '@playwright/test';

import { expect, test, type NewContext } from './fixtures';
import { createSession, OFFLINE, ONLINE, openHome, openMenuTab, visibleText } from './helpers';
import { hold, swipe } from './swipe';

test.skip(({ browserName }) => browserName !== 'chromium', 'Mesmo navegador dos testes da sala.');

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
const heading = (page: Page, name: string | RegExp) =>
  page.getByRole('heading', { name, exact: true }).filter({ visible: true });

async function join(
  newContext: NewContext,
  baseURL: string | undefined,
  code: string,
  name: string,
) {
  const guest = await (await newContext({ baseURL })).newPage();
  await guest.goto(`/s/${code}`);
  await button(guest, name).click();
  await expect(guest.getByRole('heading', { name })).toBeVisible();
  return guest;
}

/** Ana abre a sala e sorteia sempre os mesmos times: Ana e Bia contra Caio e Duda. */
async function openGame(
  page: Page,
  newContext: NewContext,
  baseURL: string | undefined,
  mode = ONLINE,
) {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio', 'Duda']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
  const [bia, caio, duda] = await Promise.all(
    ['Bia', 'Caio', 'Duda'].map((name) => join(newContext, baseURL, code, name)),
  );
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, mode).click();
  await page.getByRole('radio', { name: 'Palavra proibida', exact: true }).click();
  // O menu também tem "Sortear times": espera a configuração do jogo.
  await expect(button(page, 'Começar Palavra proibida')).toBeDisabled();
  await button(page, 'Sortear times').click();
  await page.evaluate(() => {
    let seed = 1;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  });
  await button(page, 'Sortear').click();
  await button(page, 'Voltar para Palavra proibida').click();
  return { code, bia, caio, duda };
}

const option = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true });
const word = (page: Page) => visibleText(page, 'Não pode falar:');
const covered = (page: Page) => button(page, 'Segure para ver a palavra');

/** PRO-06.2: nos outros times, a palavra só aparece enquanto a pessoa segura. Devolve a palavra. */
async function peek(page: Page) {
  await expect(covered(page)).toBeVisible();
  await expect(word(page)).toHaveCount(0);
  await hold(page);
  await expect(word(page)).toBeVisible();
  const label = await page.getByLabel(/^Palavra: /).getAttribute('aria-label');
  await page.mouse.up();
  await expect(word(page)).toHaveCount(0);
  return /^Palavra: (.+?)\. Não pode falar: /.exec(label!)![1];
}
/** PRO-06.2: a proibida só vale depois de confirmar. */
async function foul(page: Page) {
  await button(page, 'Disse uma proibida').click();
  await page
    .getByRole('alert', { name: 'Falou palavra proibida?' })
    .getByRole('button', { name: 'Confirmar', exact: true })
    .click();
}
const dots = (page: Page) => page.getByTestId('inline-player-color-mark').filter({ visible: true });
const score = (page: Page, team: string, points: string) =>
  expect(
    page.getByLabel(`${team}: ${points}`, { exact: true }).filter({ visible: true }),
  ).toBeVisible();

test('PRO-06: cada um joga no próprio celular, e o colega nunca recebe a palavra', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await page.clock.install();
  const { bia, caio, duda } = await openGame(page, newContext, baseURL);
  await page.getByRole('radio', { name: '30 s' }).click();
  await button(page, 'Diminuir rodadas').click();
  await button(page, 'Aumentar pontos perdidos').click();
  await button(page, 'Aumentar pontos perdidos').click();
  await expect(option(page, 'Outro time pode ver a palavra')).toBeChecked();
  await expect(option(page, 'Som')).not.toBeChecked();
  await expect(option(page, 'Vibrar')).not.toBeChecked();
  await button(page, 'Começar Palavra proibida').click();

  // PRO-06.2 e PRO-06.3: Ana, a host, descreve no dela. O outro time fiscaliza; Bia adivinha.
  await expect(bia.getByText('Bia, você é do Time 1')).toBeVisible();
  // RF-01.15: a cor de Bia no topo e na linha do time, e a de Ana na vez.
  await expect(dots(bia)).toHaveCount(3);
  await swipe(page);
  await expect(word(page)).toBeVisible();
  await expect(page.getByRole('heading', { name: await peek(caio) })).toBeVisible();
  await peek(duda);
  await expect(bia.getByText('Adivinhe a palavra!')).toBeVisible();
  await expect(word(bia)).toHaveCount(0);
  await expect(button(bia, 'Disse uma proibida')).toHaveCount(0);
  await button(page, 'Acertou').click();
  await expect(bia.getByText(/· 1 acerto$/)).toBeVisible();
  const before = await peek(caio);
  await button(caio, 'Disse uma proibida').click();
  await button(caio, 'Cancelar').click();
  await expect(caio.getByRole('alert', { name: 'Falou palavra proibida?' })).toHaveCount(0);
  expect(await peek(caio)).toBe(before);
  // Duda pergunta, mas Caio confirma antes: a palavra muda, e a pergunta de Duda some.
  await button(duda, 'Disse uma proibida').click();
  await expect(duda.getByRole('alert', { name: 'Falou palavra proibida?' })).toBeVisible();
  await foul(caio);
  await expect(duda.getByRole('alert', { name: 'Falou palavra proibida?' })).toHaveCount(0);
  // Quem já está segurando vê a palavra seguinte no lugar da anterior.
  await hold(duda);
  await expect(word(duda)).toBeVisible();
  await expect(duda.getByLabel(`Palavra: ${before}.`)).toHaveCount(0);
  await duda.mouse.up();
  await page.clock.fastForward(31_000);
  await expect(visibleText(page, 'Time 1: -1 ponto nesta vez')).toBeVisible();

  // PRO-06.4: a correção do host aparece nos aparelhos.
  await page.getByRole('radio', { name: 'Acertou' }).nth(1).click();
  for (const guest of [bia, caio]) {
    await expect(guest.getByText('Time 1: 2 pontos nesta vez')).toBeVisible();
  }
  await button(page, 'Confirmar e passar a vez').click();

  // PRO-06.1: Caio começa no aparelho dele. A host, do outro time, fiscaliza.
  await expect(heading(page, 'Vez de Caio (Time 2)')).toBeVisible();
  await button(caio, 'Começar').click();
  await expect(word(caio)).toBeVisible();
  await peek(page);
  await expect(button(page, 'Acertou')).toHaveCount(0);
  await expect(word(duda)).toHaveCount(0);
  await button(caio, 'Acertou').click();
  await expect(duda.getByText(/· 1 acerto$/)).toBeVisible();
  await foul(page);

  // PRO-03.6: a pausa esconde a palavra em todos, e quem descreve continua.
  await button(caio, 'Pausar').click();
  for (const device of [page, bia, caio, duda]) {
    await expect(visibleText(device, /^Pausa/)).toBeVisible();
    await expect(word(device)).toHaveCount(0);
    await expect(covered(device)).toHaveCount(0);
  }
  await button(caio, 'Continuar').click();
  await peek(bia);

  // PRO-06.6: Caio cai. A vez para, e ele continua pelo celular da host.
  await caio.context().close();
  await expect(visibleText(page, /^Pausa. Vire o celular/)).toBeVisible();
  await expect(covered(bia)).toHaveCount(0);
  await button(page, 'Continuar').click();
  await expect(button(page, 'Acertou')).toBeVisible();
  await peek(bia);
  await page.clock.fastForward(31_000);
  await button(page, 'Confirmar e passar a vez').click();
  await score(bia, 'Time 1', '2 pontos');

  // PRO-06.3: na vez de Bia, a host é do time dela e não vê a palavra.
  await button(bia, 'Começar').click();
  await expect(word(bia)).toBeVisible();
  await expect(visibleText(page, 'Adivinhe a palavra!')).toBeVisible();
  await expect(word(page)).toHaveCount(0);
  await expect(button(page, 'Disse uma proibida')).toHaveCount(0);

  // RF-14.9: recarregar mantém o aparelho na vez; no host, a vez volta pausada.
  await page.reload();
  await expect(button(page, 'Jogar neste celular')).toBeVisible();
  await expect(bia.getByText(/^Pausa/)).toBeVisible();
  await expect(bia.getByText(/^Aguardando o anfitrião/)).toHaveCount(0);
  await button(bia, 'Continuar').click();
  await expect(word(bia)).toBeVisible();
  await page.clock.fastForward(31_000);
  await expect(bia.getByText('Tempo esgotado!')).toBeVisible();

  // PRO-05.1: encerrar mostra o resultado em todos.
  await button(page, 'Encerrar').click();
  await page
    .getByRole('alert', { name: 'Encerrar partida?' })
    .getByRole('button', { name: 'Encerrar', exact: true })
    .click();
  await expect(bia.getByText('Time 1 venceu!')).toBeVisible();
  await score(duda, '1º Time 1', '2 pontos');
  await button(page, 'Voltar ao menu').click();
  await expect(bia.getByText('Aguardando o anfitrião')).toBeVisible();
});

test('PRO-01.9: sem a palavra nos outros times, quem descreve marca a proibida', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await page.clock.install();
  const { bia, caio, duda } = await openGame(page, newContext, baseURL);
  await option(page, 'Outro time pode ver a palavra').click();
  await button(page, 'Começar Palavra proibida').click();
  await swipe(page);
  await expect(caio.getByText('O grupo está jogando')).toBeVisible();
  await button(page, 'Pausar').click();
  await button(page, 'Encerrar').click();
  await button(page, 'Encerrar sem vencedor').click();
  // PRO-01.6: a escolha volta na próxima partida.
  await button(page, 'Jogar de novo').click();
  await expect(option(page, 'Outro time pode ver a palavra')).not.toBeChecked();
  await button(page, 'Começar Palavra proibida').click();
  await swipe(page);
  await button(page, 'Pular').click();
  await button(page, 'Pausar').click();
  await expect(caio.getByText(/^Pausa/)).toBeVisible();
  await button(page, 'Continuar').click();
  for (const device of [bia, caio, duda]) {
    await expect(device.getByText(/^(Adivinhe a palavra!|O grupo está jogando)$/)).toBeVisible();
    await expect(covered(device)).toHaveCount(0);
    await expect(word(device)).toHaveCount(0);
    await expect(button(device, 'Disse uma proibida')).toHaveCount(0);
  }
  await page.clock.fastForward(61_000);
  await button(page, 'Confirmar e passar a vez').click();

  // PRO-06.1: no próprio aparelho, Caio marca e confirma. Ninguém mais tem o botão.
  await button(caio, 'Começar').click();
  await expect(word(caio)).toBeVisible();
  for (const device of [page, bia, duda]) {
    await expect(button(device, 'Disse uma proibida')).toHaveCount(0);
  }
  await foul(caio);
  await page.clock.fastForward(61_000);
  await expect(page.getByRole('radio', { name: 'Proibida', exact: true }).first()).toBeChecked();
});

test('PRO-06.7: cada um escreve as palavras do grupo no próprio celular', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { bia, caio, duda } = await openGame(page, newContext, baseURL);
  const write = async (device: Page, text: string, action: string) => {
    await device.getByRole('textbox', { name: 'Palavra 1', exact: true }).fill(text);
    await device.getByRole('textbox', { name: 'Proibidas da palavra 1' }).fill(`dica de ${text}`);
    await button(device, action).click();
  };
  await page.getByRole('radio', { name: 'Escritas pelo grupo' }).click();
  await button(page, 'Diminuir Palavras por jogador').click();
  await button(page, 'Diminuir Palavras por jogador').click();
  await button(page, 'Escrever palavras').click();

  await write(duda, 'Sol', 'Enviar palavra');
  await expect(duda.getByText(/^Palavras enviadas/)).toBeVisible();
  // Uma palavra repetida volta com o motivo e o que foi digitado.
  await write(caio, 'sol', 'Enviar palavra');
  await expect(caio.getByText(/^Escolha palavras diferentes/)).toBeVisible();
  await write(caio, 'Mar', 'Enviar palavra');
  await swipe(page);
  await write(page, 'Lua', 'Guardar palavra');
  await expect(visibleText(page, '3 de 4 já escreveram')).toBeVisible();
  await write(bia, 'Rio', 'Enviar palavra');

  // PRO-01.7: Ana, do Time 1, recebe só as palavras de Caio e Duda.
  await swipe(page);
  expect(['Sol', 'Mar']).toContain(await peek(caio));
  await button(page, 'Acertou').click();
  await expect(bia.getByText(/· 1 acerto$/)).toBeVisible();
  await button(page, 'Acertou').click();
  await expect(bia.getByText('Acabaram as palavras!')).toBeVisible();
  await button(page, 'Confirmar e passar a vez').click();
  await button(caio, 'Começar').click();
  // PRO-06.2: só o primeiro toque em cada palavra vale, então espera a seguinte aparecer.
  const first = await heading(caio, /^(Lua|Rio)$/).textContent();
  await button(caio, 'Pular').click();
  await expect(heading(caio, first === 'Lua' ? 'Rio' : 'Lua')).toBeVisible();
  await button(caio, 'Pular').click();
  await button(page, 'Confirmar e passar a vez').click();

  // PRO-01.8: acabaram as palavras, e a rodada nova também vai para os aparelhos.
  await expect(bia.getByText(/^Acabaram as palavras para o Time 1/)).toBeVisible();
  await button(page, 'Nova rodada de palavras').click();
  await write(bia, 'Pedra', 'Enviar palavra');
  await expect(bia.getByText(/^Palavras enviadas/)).toBeVisible();
  await button(page, 'Cancelar rodada de palavras').click();
  await expect(bia.getByText(/^Acabaram as palavras para o Time 1/)).toBeVisible();
});

test('RF-14.16: pela Partida offline, o jogo fica só no celular do host', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { bia } = await openGame(page, newContext, baseURL, OFFLINE);
  await button(page, 'Começar Palavra proibida').click();
  await swipe(page);
  await button(page, 'Acertou').click();
  await button(page, 'Pausar').click();
  await expect(bia.getByText('Aguardando o anfitrião')).toBeVisible();

  // PRO-05.1: "Jogar de novo" continua no mesmo modo.
  await button(page, 'Encerrar').click();
  await page
    .getByRole('alert', { name: 'Encerrar partida?' })
    .getByRole('button', { name: 'Encerrar', exact: true })
    .click();
  await button(page, 'Jogar de novo').click();
  await button(page, 'Começar Palavra proibida').click();
  await swipe(page);
  await expect(word(page)).toBeVisible();
  await expect(bia.getByText('Aguardando o anfitrião')).toBeVisible();
});

test('PRO-07: sem times, todos adivinham, e quem descreve diz quem acertou', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await page.clock.install();
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
  const [bia, caio] = await Promise.all(
    ['Bia', 'Caio'].map((name) => join(newContext, baseURL, code, name)),
  );
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Palavra proibida', exact: true }).click();
  // PRO-07.1: com 3 jogadores, "Sem times" já vem escolhido, com 1 rodada.
  await expect(page.getByRole('radio', { name: 'Sem times' })).toBeChecked();
  await expect(button(page, 'Sortear times')).toHaveCount(0);
  await expect(option(page, 'Outro time pode ver a palavra')).toHaveCount(0);
  await button(page, 'Aumentar pontos perdidos').click();
  await button(page, 'Começar Palavra proibida').click();

  // PRO-07.2: Ana descreve no celular da host, e ninguém mais recebe a palavra.
  await swipe(page);
  await expect(word(page)).toBeVisible();
  await expect(button(page, 'Disse uma proibida')).toHaveCount(0);
  for (const guest of [bia, caio]) {
    await expect(guest.getByText('Adivinhe a palavra!')).toBeVisible();
    await expect(word(guest)).toHaveCount(0);
    await expect(covered(guest)).toHaveCount(0);
  }
  await button(page, 'Acertou').click();
  await expect(heading(page, 'Quem acertou?')).toBeVisible();
  await button(page, 'Voltar à palavra').click();
  await button(page, 'Acertou').click();
  await button(page, 'Bia').click();
  await expect(caio.getByText(/· 1 acerto$/)).toBeVisible();
  // Se o tempo acaba na escolha do nome, a palavra vai para a conferência.
  await button(page, 'Acertou').click();
  await page.clock.fastForward(61_000);
  await expect(visibleText(page, 'Ana: 1 ponto nesta vez')).toBeVisible();
  await expect(bia.getByText('Bia acertou')).toBeVisible();

  // PRO-07.4: o acerto novo pede o nome antes de seguir.
  await page.getByRole('radio', { name: 'Acertou', exact: true }).nth(1).click();
  await expect(button(page, 'Confirmar e passar a vez')).toBeDisabled();
  await page
    .getByRole('radiogroup', { name: /^Quem acertou/ })
    .nth(1)
    .getByRole('radio', { name: 'Caio' })
    .click();
  await button(page, 'Confirmar e passar a vez').click();
  await score(bia, 'Ana', '2 pontos');
  await score(bia, 'Bia', '1 ponto');
  await score(bia, 'Caio', '1 ponto');

  // PRO-07.3: Bia descreve no aparelho dela, e a host adivinha.
  await expect(heading(page, 'Vez de Bia')).toBeVisible();
  await button(bia, 'Começar').click();
  await expect(word(bia)).toBeVisible();
  await expect(visibleText(page, 'Adivinhe a palavra!')).toBeVisible();
  await expect(word(page)).toHaveCount(0);
  await expect(button(bia, 'Disse uma proibida')).toHaveCount(0);
  await button(bia, 'Acertou').click();
  await expect(button(bia, 'Bia')).toHaveCount(0);
  await button(bia, 'Caio').click();
  await expect(word(bia)).toBeVisible();
  await page.clock.fastForward(61_000);
  // A proibida só entra na conferência e pesa em quem descreveu.
  await page.getByRole('radio', { name: 'Proibida', exact: true }).nth(1).click();
  await expect(caio.getByText('Bia: 0 pontos nesta vez')).toBeVisible();
  await button(page, 'Confirmar e passar a vez').click();

  await button(caio, 'Começar').click();
  await expect(word(caio)).toBeVisible();
  await page.clock.fastForward(61_000);
  await button(page, 'Confirmar e ver o resultado').click();
  await expect(visibleText(page, 'Empate: Ana e Caio')).toBeVisible();
  await expect(bia.getByText('Empate: Ana e Caio')).toBeVisible();
  await score(caio, '1º Ana', '2 pontos');
  await score(caio, '3º Bia', '1 ponto');

  // PRO-01.6: "Jogar de novo" mantém a escolha.
  await button(page, 'Jogar de novo').click();
  await expect(page.getByRole('radio', { name: 'Sem times' })).toBeChecked();

  // PRO-07.5: com palavras do grupo, quem escreveu a da vez é avisado para não responder.
  await page.getByRole('radio', { name: 'Escritas pelo grupo' }).click();
  await button(page, 'Diminuir Palavras por jogador').click();
  await button(page, 'Diminuir Palavras por jogador').click();
  await button(page, 'Escrever palavras').click();
  const write = async (device: Page, text: string, action: string) => {
    await device.getByRole('textbox', { name: 'Palavra 1', exact: true }).fill(text);
    await device.getByRole('textbox', { name: 'Proibidas da palavra 1' }).fill(`dica de ${text}`);
    await button(device, action).click();
  };
  await write(bia, 'Sol', 'Enviar palavra');
  await write(caio, 'Mar', 'Enviar palavra');
  await swipe(page);
  await write(page, 'Lua', 'Guardar palavra');
  await swipe(page);
  await expect(heading(page, /^(Sol|Mar)$/)).toBeVisible();
  for (const guest of [bia, caio]) {
    await expect(guest.getByText('Se a palavra é sua, não responda.')).toBeVisible();
  }
});
