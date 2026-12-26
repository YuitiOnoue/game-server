import type { Page } from '@playwright/test';

import { expect, test, type NewContext } from './fixtures';
import { ONLINE, createSession, openHome, openMenuTab, visibleText } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

const onde = (page: Page, name: string | RegExp) => page.getByRole('radio', { name, exact: true });

/** Bia entra na sala aberta na tela, porque a Partida online pede um convidado (RF-14.16). */
async function entrarBia(page: Page, newContext: NewContext, baseURL: string) {
  const codigo = await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent();
  const bia = await (await newContext({ baseURL })).newPage();
  await bia.goto(`/s/${codigo}`);
  await button(bia, 'Bia').click();
  await expect(bia.getByRole('heading', { name: 'Bia' })).toBeVisible();
}

test('RF-19: cada um aperta no próprio aparelho, todos veem a mesma ordem e o host zera', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await openHome(page);
  await createSession(page, 'Campainha', ['Ana', 'Bia', 'Caio']);

  // RF-19.1: sem sala aberta, só a campainha de um celular.
  await openMenuTab(page, 'Ferramentas');
  await expect(button(page, 'Campainha')).toBeVisible();
  await button(page, 'Campainha').click();
  await expect(button(page, 'Jogador 1')).toBeVisible();
  await expect(onde(page, 'Só neste celular')).toHaveCount(0);
  await page.goBack();

  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const codigo = await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent();

  const entrar = async (nome: string) => {
    const contexto = await newContext({ baseURL });
    const aparelho = await contexto.newPage();
    await aparelho.goto(`/s/${codigo}`);
    await button(aparelho, nome).click();
    return aparelho;
  };
  const bia = await entrar('Bia');
  await expect(bia.getByRole('heading', { name: 'Bia' })).toBeVisible();

  await page.goBack();
  await openMenuTab(page, 'Ferramentas');
  // RF-01.13: a legenda diz o que acontece agora, e a Campainha é um botão só.
  await expect(button(page, 'Campainha')).toHaveAccessibleDescription(
    'Sala aberta: aparece no celular de todos',
  );
  await button(page, 'Campainha').click();
  await expect(page.getByText('1 convidado conectado.')).toBeVisible();
  await expect(button(page, 'Zerar')).toBeDisabled();
  await expect(button(bia, 'Apertar a campainha')).toBeEnabled();
  // Quem entra com a campainha aberta já cai nela.
  const caio = await entrar('Caio');
  await expect(button(caio, 'Apertar a campainha')).toBeEnabled();

  // RF-19.2: vale ao encostar o dedo, antes de soltar.
  await button(bia, 'Apertar a campainha').hover();
  await bia.mouse.down();
  for (const aparelho of [page, bia, caio]) {
    await expect(aparelho.getByLabel('Bia venceu!')).toBeVisible();
  }
  await expect(button(bia, 'Você venceu!')).toBeDisabled();
  await button(page, 'Apertar a campainha').click();
  await expect(caio.getByLabel('2º Ana')).toBeVisible();
  await button(caio, 'Apertar a campainha').click();
  for (const aparelho of [page, bia, caio]) {
    await expect(aparelho.getByLabel('2º Ana')).toBeVisible();
    await expect(aparelho.getByLabel('3º Caio')).toBeVisible();
  }
  await expect(button(page, 'Você foi o 2º')).toBeDisabled();

  // Recarregar mantém o lugar na ordem (RF-14.9).
  await caio.reload();
  await expect(button(caio, 'Você foi o 3º')).toBeVisible();

  // RF-19.4: rodada nova para todos; o dedo que ficou na tela não conta.
  await button(page, 'Zerar').click();
  for (const aparelho of [page, bia, caio]) {
    await expect(button(aparelho, 'Apertar a campainha')).toBeEnabled();
  }
  await bia.mouse.up();
  await button(page, 'Apertar a campainha').click();
  for (const aparelho of [page, bia, caio]) {
    await expect(aparelho.getByLabel('Ana venceu!')).toBeVisible();
  }
  await expect(page.getByLabel(/^2º/)).toHaveCount(0);

  // RF-19.1: "Só neste celular" abre as duas áreas, e os convidados voltam para a espera.
  await expect(onde(page, 'Cada um no seu celular')).toBeChecked();
  await onde(page, 'Só neste celular').click();
  await expect(button(page, 'Jogador 2')).toBeVisible();
  await expect(bia.getByText('O anfitrião vai começar o próximo jogo.')).toBeVisible();
  await button(page, 'Jogador 1').click();
  await expect(page.getByText('Jogador 1 venceu!')).toBeVisible();
  await button(page, 'Jogar novamente').click();
  await onde(page, 'Cada um no seu celular').click();
  await expect(button(bia, 'Apertar a campainha')).toBeEnabled();

  // Ao sair, os convidados voltam para a espera e a próxima abertura começa vazia.
  await page.goBack();
  await expect(bia.getByText('O anfitrião vai começar o próximo jogo.')).toBeVisible();
  await button(page, 'Campainha').click();
  await expect(button(bia, 'Apertar a campainha')).toBeEnabled();
  await expect(bia.getByLabel('Ana venceu!')).toHaveCount(0);
});

test('RF-19.7: todos os aparelhos tocam e vibram, e cada um liga e desliga só o seu', async ({
  page,
  newContext,
  baseURL,
}) => {
  // Conta os alertas em cada aparelho, como no teste da campainha offline (RF-17.1).
  const contar = () => {
    const alertas = { som: 0, vibrar: 0 };
    Object.assign(window, { alertas });
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: () => {
        alertas.vibrar += 1;
        return true;
      },
    });
    HTMLMediaElement.prototype.play = () => {
      alertas.som += 1;
      return Promise.resolve();
    };
  };
  const alertas = (aparelho: Page) =>
    aparelho.evaluate(
      () => (window as unknown as { alertas: { som: number; vibrar: number } }).alertas,
    );
  const opcao = (aparelho: Page, name: string) =>
    aparelho.getByRole('checkbox', { name, exact: true });

  await page.addInitScript(contar);
  await openHome(page);
  await createSession(page, 'Alertas', ['Ana', 'Bia']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const codigo = await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent();
  const contexto = await newContext({ baseURL });
  const bia = await contexto.newPage();
  await bia.addInitScript(contar);
  await bia.goto(`/s/${codigo}`);
  await button(bia, 'Bia').click();
  await expect(bia.getByRole('heading', { name: 'Bia' })).toBeVisible();
  await expect(button(bia, 'Configurar campainha')).toHaveCount(0);

  await page.goBack();
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Campainha').click();
  await button(bia, 'Apertar a campainha').click();
  await expect.poll(() => alertas(page)).toEqual({ som: 0, vibrar: 1 });
  await expect.poll(() => alertas(bia)).toEqual({ som: 0, vibrar: 1 });

  // Quem aperta depois não toca de novo, nem quem muda uma opção com o vencedor na tela.
  await button(page, 'Apertar a campainha').click();
  await expect(bia.getByLabel('2º Ana')).toBeVisible();
  await button(bia, 'Configurar campainha').click();
  await expect(opcao(bia, 'Som')).not.toBeChecked();
  await opcao(bia, 'Som').click();
  await expect(opcao(bia, 'Som')).toBeChecked();
  await expect(opcao(bia, 'Vibrar')).toBeChecked();
  await button(bia, 'Pronto').click();
  await button(page, 'Configurar campainha').click();
  await expect(opcao(page, 'Som')).not.toBeChecked();
  await opcao(page, 'Vibrar').click();
  await button(page, 'Pronto').click();
  expect(await alertas(page)).toEqual({ som: 0, vibrar: 1 });
  expect(await alertas(bia)).toEqual({ som: 0, vibrar: 1 });

  // A Bia vence outra vez: na rodada nova, cada aparelho segue a própria escolha.
  await button(page, 'Zerar').click();
  await button(bia, 'Apertar a campainha').click();
  await expect.poll(() => alertas(page)).toEqual({ som: 0, vibrar: 1 });
  await expect.poll(() => alertas(bia)).toEqual({ som: 1, vibrar: 2 });

  // Recarregar com a rodada vencida não toca, e o convidado volta ao padrão.
  await bia.reload();
  await expect(button(bia, 'Você venceu!')).toBeVisible();
  expect(await alertas(bia)).toEqual({ som: 0, vibrar: 0 });
  await button(bia, 'Configurar campainha').click();
  await expect(opcao(bia, 'Som')).not.toBeChecked();
  await button(bia, 'Pronto').click();

  // No host, a escolha continua salva. O som não muda o da campainha de um celular só.
  await button(page, 'Configurar campainha').click();
  await opcao(page, 'Som').click();
  await button(page, 'Pronto').click();
  await page.goBack();
  await expect(button(bia, 'Configurar campainha')).toHaveCount(0);
  await button(page, 'Campainha').click();
  await button(page, 'Configurar campainha').click();
  await expect(opcao(page, 'Som')).toBeChecked();
  await expect(opcao(page, 'Vibrar')).not.toBeChecked();
  await button(page, 'Pronto').click();

  // A janela aberta no convidado some com a campainha e não volta sozinha na próxima.
  await button(bia, 'Configurar campainha').click();
  await page.goBack();
  await expect(bia.getByText('O anfitrião vai começar o próximo jogo.')).toBeVisible();
  await button(page, 'Campainha').click();
  await expect(button(bia, 'Apertar a campainha')).toBeVisible();
  await expect(opcao(bia, 'Som')).toHaveCount(0);
});

test('RF-19.5: com um Impostor em andamento, a campainha fica só neste celular', async ({
  page,
  newContext,
  baseURL,
}) => {
  await openHome(page);
  await createSession(page, 'Um jogo por vez', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  await entrarBia(page, newContext, baseURL!);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await page.getByRole('radio', { name: 'Dicionário', exact: true }).click();
  await button(page, 'Começar Impostor').click();
  await expect(page).toHaveURL(/impostor-partida/);
  await page.goBack();
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Campainha').click();
  await expect(onde(page, 'Cada um no seu celular. Na sala agora: Impostor')).toBeDisabled();
  await expect(button(page, 'Jogador 1')).toBeVisible();
  await expect(button(page, 'Apertar a campainha')).toHaveCount(0);
});

test('RF-19.5: com Quem sou eu? em andamento, a campainha fica só neste celular', async ({
  page,
  newContext,
  baseURL,
}) => {
  await openHome(page);
  await createSession(page, 'Um jogo por vez', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  await entrarBia(page, newContext, baseURL!);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Quem sou eu?', exact: true }).click();
  await page.getByRole('radio', { name: 'Escritos pelo grupo' }).click();
  await button(page, 'Começar Quem sou eu?').click();
  await expect(button(page, 'Encerrar')).toBeVisible();
  await page.goBack();
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Campainha').click();
  await expect(onde(page, 'Cada um no seu celular. Na sala agora: Quem sou eu?')).toBeDisabled();
  await expect(button(page, 'Jogador 1')).toBeVisible();
  await expect(button(page, 'Apertar a campainha')).toHaveCount(0);
});

test('RF-19.5: com Meu top 5 em andamento, a campainha fica só neste celular', async ({
  page,
  newContext,
  baseURL,
}) => {
  await openHome(page);
  await createSession(page, 'Um jogo por vez', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  await entrarBia(page, newContext, baseURL!);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Meu top 5', exact: true }).click();
  await page.getByRole('textbox', { name: 'Tema', exact: true }).fill('Frutas');
  await button(page, 'Começar Meu top 5').click();
  await expect(button(page, 'Encerrar')).toBeVisible();
  await page.goBack();
  await openMenuTab(page, 'Ferramentas');
  await button(page, 'Campainha').click();
  await expect(onde(page, 'Cada um no seu celular. Na sala agora: Meu top 5')).toBeDisabled();
  await expect(button(page, 'Jogador 1')).toBeVisible();
  await expect(button(page, 'Apertar a campainha')).toHaveCount(0);
});
