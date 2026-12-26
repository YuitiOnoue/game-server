import type { Page } from '@playwright/test';

import { expect, test, type NewContext } from './fixtures';
import {
  countAlerts,
  createSession,
  OFFLINE,
  ONLINE,
  openHome,
  openMenuTab,
  visibleText,
} from './helpers';

test.skip(({ browserName }) => browserName !== 'chromium', 'Mesmo navegador dos testes da sala.');

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
const field = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });
const heading = (page: Page, name: string | RegExp) =>
  page.getByRole('heading', { name }).filter({ visible: true });
const label = (page: Page, text: string | RegExp) =>
  expect(page.getByLabel(text, { exact: true }).filter({ visible: true })).toBeVisible();

async function join(
  newContext: NewContext,
  baseURL: string | undefined,
  code: string,
  name: string,
) {
  const guest = await (await newContext({ baseURL })).newPage();
  const alerts = await countAlerts(guest);
  await guest.goto(`/s/${code}`);
  await button(guest, name).click();
  await expect(guest.getByRole('heading', { name })).toBeVisible();
  return { guest, alerts };
}

/** Ana é a host, Bia e Caio entram com o próprio celular e Duda escreve no papel. */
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
  const [{ guest: bia, alerts: biaAlerts }, { guest: caio }] = await Promise.all(
    ['Bia', 'Caio'].map((name) => join(newContext, baseURL, code, name)),
  );
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, mode).click();
  await page.getByRole('radio', { name: 'Stop', exact: true }).click();
  for (const category of ['Comida', 'Objeto', 'Cor', 'Lugar']) {
    await page.getByRole('checkbox', { name: category, exact: true }).click();
  }
  return { bia, caio, biaAlerts };
}

/** Letra em jogo, igual em todos os aparelhos. */
async function currentLetter(...devices: Page[]) {
  const name = await heading(devices[0], /^Letra [A-Z]$/).getAttribute('aria-label');
  for (const device of devices) await expect(heading(device, name!)).toBeVisible();
  return name!.at(-1)!;
}

test('STP-05: cada um escreve no próprio celular, e "Stop!" para todos', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { bia, caio, biaAlerts } = await openGame(page, newContext, baseURL);
  await button(page, 'Começar Stop').click();
  await expect(bia.getByText('O host vai sortear a letra.', { exact: false })).toBeVisible();
  await button(page, 'Sortear letra').click();
  const letter = await currentLetter(page, bia, caio);

  // STP-05.3: o botão só libera com tudo preenchido.
  await field(bia, 'Nome').fill(`${letter}abc`);
  await expect(button(bia, 'Stop!')).toBeDisabled();
  await field(page, 'Nome').fill(`${letter}xyz`);
  await field(caio, 'Nome').fill(`${letter.toLowerCase()}ÁBC`);

  // RF-14.9: recarregar no meio mantém o que já foi escrito.
  await field(bia, 'Animal').focus();
  await expect(async () => {
    await bia.reload();
    await expect(field(bia, 'Nome')).toHaveValue(`${letter}abc`, { timeout: 3_000 });
  }).toPass();
  await field(bia, 'Animal').fill(`${letter}nimal`);
  await button(bia, 'Stop!').click();

  // STP-05.5: Bia e Caio repetiram; Ana é única; Duda está no papel. STP-05.6: todos acompanham.
  for (const device of [page, caio]) {
    await expect(visibleText(device, 'Bia tocou em "Stop!"')).toBeVisible();
    await expect(heading(device, `Nome com ${letter}`)).toBeVisible();
  }
  await label(bia, `Ana: ${letter}xyz, 10 pontos`);
  await label(bia, `Bia: ${letter}abc, 5 pontos`);
  await label(bia, `Caio: ${letter.toLowerCase()}ÁBC, 5 pontos`);
  await label(bia, 'Duda: No papel, 10 pontos');
  await expect(page.getByRole('radio', { name: 'Caio: 5 pontos' })).toBeChecked();
  await page.getByRole('radio', { name: 'Duda: 0 pontos' }).click();
  await label(caio, 'Duda: No papel, 0 pontos');
  await button(page, 'Próxima categoria').click();
  await label(caio, `Bia: ${letter}nimal, 10 pontos`);
  await label(caio, 'Caio: Sem resposta, 0 pontos');
  await button(page, 'Fechar rodada').click();

  // STP-01.7: a pergunta aparece em todos, e só o host responde.
  await expect(heading(page, 'Mais uma rodada?')).toBeVisible();
  await expect(bia.getByText('Mais uma rodada?')).toBeVisible();
  await label(bia, 'Bia: 15 pontos');
  await button(page, 'Mais uma rodada').click();
  const second = await currentLetter(page, bia, caio);
  expect(second).not.toBe(letter);
  await expect(field(bia, 'Nome')).toHaveValue('');

  // STP-05.4: o fim da escrita toca e vibra no aparelho do convidado.
  // (a contagem do teste recomeçou quando a página recarregou)
  await expect.poll(biaAlerts).toEqual({ sound: 1, vibrate: 1 });

  // STP-05.3: a host para a rodada, e o que os outros tinham escrito vai junto.
  await field(caio, 'Nome').fill(`${second}ovo`);
  await button(page, 'Stop!').click();
  await label(caio, `Caio: ${second}ovo, 10 pontos`);
  await label(bia, 'Bia: Sem resposta, 0 pontos');
  await button(page, 'Próxima categoria').click();
  await button(page, 'Fechar rodada').click();
  await button(page, 'Encerrar e ver o resultado').click();

  // STP-05.7: a colocação final em todos, enquanto a host está nela.
  await expect(bia.getByText('Colocação final')).toBeVisible();
  await label(bia, '1º Duda: 30 pontos');

  // RF-14.16: "Jogar de novo" segue online, então precisa de um convidado conectado.
  await button(page, 'Jogar de novo').click();
  await expect(bia.getByText('Aguardando o anfitrião')).toBeVisible();
  await expect(button(page, 'Começar Stop')).toBeVisible();
  await bia.context().close();
  await caio.context().close();
  await expect(button(page, 'Ver sala online')).toBeVisible();
  await expect(button(page, 'Começar Stop')).toHaveCount(0);
});

test('STP-05.3: o tempo acaba para todos, mesmo com o host em outra tela', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await page.clock.install();
  const { bia, biaAlerts } = await openGame(page, newContext, baseURL);
  for (let i = 0; i < 2; i++) await button(page, 'Diminuir tempo da rodada').click();
  await page.getByRole('checkbox', { name: 'Som no fim da rodada' }).click();
  await button(page, 'Começar Stop').click();
  await button(page, 'Sortear letra').click();
  const letter = await currentLetter(page, bia);
  await field(page, 'Nome').fill(`${letter}na`);
  await field(bia, 'Nome').fill(`${letter}ia`);
  await page.goBack();
  await expect(button(page, 'Continuar Stop')).toBeVisible();
  await page.clock.fastForward(61_000);
  await expect(bia.getByText('O tempo acabou!')).toBeVisible();
  await label(bia, `Bia: ${letter}ia, 10 pontos`);
  // STP-01.8: com o som desligado pelo host, o aparelho do convidado só vibra.
  await expect.poll(biaAlerts).toEqual({ sound: 0, vibrate: 1 });

  // As respostas da host, guardadas ao sair da tela, valem quando ela volta.
  await button(page, 'Continuar Stop').click();
  await expect(
    page.getByText(`${letter}na`, { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await label(bia, `Ana: ${letter}na, 10 pontos`);
});

test('RF-14.16: pela Partida offline, o Stop fica no papel e no celular do host', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { bia } = await openGame(page, newContext, baseURL, OFFLINE);
  await button(page, 'Começar Stop').click();
  await button(page, 'Sortear letra').click();
  await expect(heading(page, /^Letra [A-Z]$/)).toBeVisible();
  await expect(field(page, 'Nome')).toHaveCount(0);
  await expect(bia.getByText('Aguardando o anfitrião')).toBeVisible();

  // A partida offline não segue pela online, que já abre no Stop (RF-10.15).
  await page.goBack();
  await button(page, ONLINE).click();
  await expect(page.getByRole('radio', { name: 'Stop', exact: true })).toBeChecked();
  await expect(visibleText(page, /^Stop está em andamento na Partida offline\./)).toBeVisible();
  await button(page, 'Continuar Stop').click();
  await expect(heading(page, /^Letra [A-Z]$/)).toBeVisible();
});
