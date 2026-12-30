import type { Page } from '@playwright/test';

import { expect, test, type NewContext } from './fixtures';
import {
  OFFLINE,
  ONLINE,
  createSession,
  openHome,
  openMenuTab,
  visibleText,
  undoMove,
} from './helpers';

import { seeRole, seeSharedRole, swipe as dragSwipe } from './swipe';

/**
 * Impostor no modo online (IMP-10): Bruno e Carla entram pelo navegador e veem o papel e votam
 * no próprio aparelho; Davi segue no passa e repassa no celular do host (RF-14.5).
 */

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

/** Arrasta a alça "Deslize para revelar" até o fim do trilho. */
async function swipe(page: Page) {
  await expect(page.getByTestId('swipe-track').filter({ visible: true })).toBeVisible();
  await dragSwipe(page);
}

async function convidado(newContext: NewContext, baseURL: string, codigo: string, nome: string) {
  const contexto = await newContext({ baseURL });
  const pagina = await contexto.newPage();
  await pagina.goto(`/s/${codigo}`);
  await pagina.getByRole('textbox', { name: 'Seu nome' }).fill(nome);
  await pagina.getByRole('button', { name: 'Entrar', exact: true }).click();
  await expect(pagina.getByRole('heading', { name: nome })).toBeVisible();
  return pagina;
}

/** Revela o papel no aparelho e confirma; devolve se é o impostor. */
async function verPapel(pagina: Page): Promise<boolean> {
  const cartao = pagina.getByRole('button', { name: 'Segure para ver o seu papel' });
  await expect(cartao).toBeVisible();
  const palavra = await seeRole(pagina);
  if (palavra !== null) expect(palavra).toBe('Praia');
  // Depois de confirmar, só na rodada dá para rever (IMP-10.9).
  await expect(cartao).toHaveCount(0);
  return palavra === null;
}

/** Sessão Ana, Bruno, Carla e Davi com a sala aberta; Bruno e Carla entram pelo navegador. */
async function salaComBrunoECarla(page: Page, newContext: NewContext, baseURL: string) {
  await openHome(page);
  await createSession(page, 'Online', ['Ana', 'Davi']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await expect(page.getByRole('button', { name: 'Abrir sala' })).toBeDisabled();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const codigoTexto = visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/);
  await expect(codigoTexto).toBeVisible();
  const codigo = (await codigoTexto.textContent()) as string;
  const bruno = await convidado(newContext, baseURL, codigo, 'Bruno');
  const carla = await convidado(newContext, baseURL, codigo, 'Carla');
  await expect(page.getByLabel('Carla: Conectado')).toBeVisible();
  return { bruno, carla, codigo };
}

/** Escreve a palavra e a dica no aparelho do convidado. */
async function escreverNoAparelho(pagina: Page, palavra: string, dica: string, botao: string) {
  await pagina.getByRole('textbox', { name: 'Palavra secreta' }).fill(palavra);
  await pagina.getByRole('textbox', { name: 'Dica' }).fill(dica);
  await pagina.getByRole('button', { name: botao }).click();
}

/** Sorteio fixo no host: com Ana de mestre, entre Davi, Bruno e Carla o impostor é Bruno. */
async function sortearBruno(page: Page) {
  await page.evaluate(() => {
    Math.random = () => 0;
  });
}

test('papel e voto no aparelho de cada um, com passa e repassa para quem não tem', async ({
  page,
  newContext,
  baseURL,
}) => {
  const { bruno, carla, codigo } = await salaComBrunoECarla(page, newContext, baseURL!);

  // Impostor com mestre (Ana) e votação fechada.
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await page.getByRole('radio', { name: 'Mestre' }).click();
  await page.getByRole('radio', { name: 'Ana' }).click();
  await page.getByRole('radio', { name: 'Fechada' }).click();
  await button(page, 'Começar Impostor').click();
  await swipe(page);
  await page.getByRole('textbox', { name: 'Palavra secreta' }).fill('Praia');
  await page.getByRole('textbox', { name: 'Dica' }).fill('Verão');
  await sortearBruno(page);
  await button(page, 'Confirmar').click();

  // IMP-10.1: o host só passa o celular para Davi; Bruno e Carla veem no próprio aparelho.
  await expect(visibleText(page, 'Passe o celular para')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Davi', exact: true })).toBeVisible();
  // RF-14.4: quem chegou depois da distribuição não vê papel nem participa da votação.
  const eva = await convidado(newContext, baseURL!, codigo, 'Eva');
  await expect(eva.getByText('Aguardando o host')).toBeVisible();
  const papeis: Record<string, boolean> = {};
  papeis.Davi = (await seeSharedRole(page)) === null;
  await expect(visibleText(page, 'Cada um vê o papel no próprio celular')).toBeVisible();
  await expect(visibleText(page, '1 de 3 já viram')).toBeVisible();
  // IMP-10.5: a espera diz o que está acontecendo.
  await expect(eva.getByText('Tem uma partida em andamento. Você entra na próxima.')).toBeVisible();
  papeis.Bruno = await verPapel(bruno);
  await expect(bruno.getByText('Papel visto. Esperando os outros.')).toBeVisible();
  await expect(bruno.getByText('2 de 3 já viram')).toBeVisible();
  papeis.Carla = await verPapel(carla);
  expect(Object.values(papeis).filter(Boolean)).toHaveLength(1);

  // IMP-10.6: a rodada e o timer do host, só para ler, no aparelho de quem joga.
  await expect(button(page, 'Fechar rodada')).toBeVisible();
  for (const pagina of [bruno, carla]) {
    await expect(pagina.getByText('Rodada 1', { exact: true })).toBeVisible();
    await expect(pagina.getByLabel(/^Quem começa: /)).toBeVisible();
    await expect(pagina.getByLabel('Tempo restante: 2:00')).toBeVisible();
    await expect(pagina.getByText('Timer parado')).toBeVisible();
    await expect(pagina.getByText('Praia')).toHaveCount(0);
  }
  await button(page, 'Começar').click();
  await expect(bruno.getByLabel(/^Tempo restante: 1:5/)).toBeVisible();
  await expect(bruno.getByText('Timer parado')).toHaveCount(0);
  await expect(bruno.getByRole('button', { name: /Pausar|Reiniciar/ })).toHaveCount(0);
  await button(page, 'Pausar').click();
  await expect(bruno.getByText('Timer parado')).toBeVisible();
  await button(page, 'Reiniciar').click();
  await expect(bruno.getByText('Timer parado')).toHaveCount(0);
  // Fora da tela da partida, o timer fica parado também nos aparelhos (IMP-08.1).
  await page.goBack();
  await expect(bruno.getByText('Timer parado')).toBeVisible();
  await button(page, 'Continuar Impostor').click();
  await expect(eva.getByText('Aguardando o host')).toBeVisible();

  // IMP-10.4: votação fechada. Bruno e Carla votam no aparelho; Davi no celular do host.
  const impostor = Object.keys(papeis).find((n) => papeis[n])!;
  const inocente = Object.keys(papeis).find((n) => !papeis[n])!;
  const alvo = (nome: string) => (nome === impostor ? inocente : impostor);
  await button(page, 'Fechar rodada').click();
  await expect(visibleText(page, 'Passe o celular para')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Davi', exact: true })).toBeVisible();
  await swipe(page);
  await page.getByRole('radio', { name: alvo('Davi'), exact: true }).click();
  await button(page, 'Confirmar voto').click();
  await expect(visibleText(page, '1 de 3 já votaram')).toBeVisible();
  await expect(eva.getByText('Aguardando o host')).toBeVisible();
  await eva.context().close();

  for (const [nome, pagina] of [
    ['Bruno', bruno],
    ['Carla', carla],
  ] as const) {
    await expect(pagina.getByText('Em quem você vota?')).toBeVisible();
    await expect(pagina.getByRole('radio', { name: nome, exact: true })).toHaveCount(0);
    await pagina.getByRole('radio', { name: alvo(nome), exact: true }).click();
    await pagina.getByRole('button', { name: 'Confirmar voto' }).click();
    await expect(pagina.getByText('Voto registrado. Esperando os outros votarem.')).toBeVisible();
  }

  // O mais votado é o impostor: sai do jogo (IMP-05.4).
  await expect(visibleText(page, `${impostor} saiu do jogo`)).toBeVisible();
  await expect(visibleText(page, 'Era impostor!')).toBeVisible();

  // IMP-10.7: quem saiu e o resultado nos aparelhos; a palavra só no fim.
  const convidados = { Bruno: bruno, Carla: carla };
  for (const [nome, pagina] of Object.entries(convidados)) {
    await expect(
      pagina.getByRole('heading', {
        name: nome === impostor ? 'Você saiu do jogo' : `${impostor} saiu do jogo`,
      }),
    ).toBeVisible();
    // O impostor já vê o campo do palpite (IMP-10.8).
    if (nome !== impostor) await expect(pagina.getByText('Era impostor!')).toBeVisible();
    await expect(pagina.getByText('Praia')).toHaveCount(0);
  }
  // IMP-10.8: o palpite que não bate fica para o grupo decidir no host.
  expect(impostor).toBe('Bruno');
  await expect(page.getByLabel('Esperando o palpite de Bruno')).toBeVisible();
  await bruno.getByRole('textbox', { name: 'Palpite' }).fill('Praya');
  await button(bruno, 'Confirmar palpite').click();
  await expect(bruno.getByText('Palpite enviado. O grupo decide se você acertou.')).toBeVisible();
  await expect(page.getByLabel('Bruno chutou “Praya”. Acertou?')).toBeVisible();
  await button(page, 'Errou').click();
  await expect(visibleText(page, 'Os inocentes venceram!')).toBeVisible();
  for (const [nome, pagina] of Object.entries(convidados)) {
    await expect(
      pagina.getByRole('heading', { name: nome === impostor ? 'Você perdeu' : 'Você venceu' }),
    ).toBeVisible();
    await expect(pagina.getByText('Os inocentes eliminaram todos os impostores')).toBeVisible();
    await expect(pagina.getByLabel('Palavra: Praia')).toBeVisible();
  }
  // O host sai do resultado: os aparelhos voltam para a espera.
  await button(page, 'Voltar ao menu').click();
  await expect(bruno.getByText('Aguardando o host')).toBeVisible();
  // RF-14.14: os pontos ficam numa janela, aberta pelo ícone do topo.
  await expect(bruno.getByRole('heading', { name: 'Bruno', exact: true })).toBeVisible();
  const pontos = bruno.getByLabel(new RegExp(`^Pontos de ${inocente}: [1-9]`));
  await expect(pontos).toHaveCount(0);
  await button(bruno, 'Ver placar do Impostor').click();
  await expect(bruno.getByText('Pontos no Impostor')).toBeVisible();
  await expect(pontos).toBeVisible();
  await button(bruno, 'Fechar').click();
  await expect(pontos).toHaveCount(0);
  await expect(bruno.getByText('Praia', { exact: true })).toHaveCount(0);
  // Com o host fora, a janela aberta continua.
  await button(bruno, 'Ver placar do Impostor').click();
  await page.goto('about:blank');
  await expect(bruno.getByRole('alert').filter({ hasText: 'Aguardando o host' })).toHaveCount(1);
  await expect(pontos).toBeVisible();

  await bruno.context().close();
  await carla.context().close();
});

test('o mestre conectado escreve a palavra no próprio aparelho (IMP-10.3)', async ({
  page,
  newContext,
  baseURL,
}) => {
  const { bruno, carla } = await salaComBrunoECarla(page, newContext, baseURL!);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await page.getByRole('radio', { name: 'Mestre' }).click();
  await page.getByRole('radio', { name: 'Bruno' }).click();
  await button(page, 'Começar Impostor').click();

  await expect(visibleText(page, 'O mestre escreve a palavra no próprio celular')).toBeVisible();
  await expect(carla.getByText('Aguardando o host')).toBeVisible();
  await expect(bruno.getByText('A palavra secreta')).toBeVisible();
  // O host confere a palavra: sem a dica obrigatória, o aparelho mostra o erro.
  await escreverNoAparelho(bruno, 'Praia', '', 'Confirmar');
  await expect(bruno.getByText('Escreva a dica para o impostor.')).toBeVisible();
  await bruno.getByRole('textbox', { name: 'Dica' }).fill('Verão');
  await bruno.getByRole('button', { name: 'Confirmar' }).click();

  // A host Ana vê o próprio papel sem passar o aparelho.
  await expect(visibleText(page, 'Sua vez')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ana', exact: true })).toBeVisible();
  await expect(carla.getByRole('button', { name: 'Segure para ver o seu papel' })).toBeVisible();
  await expect(bruno.getByText('Aguardando o host')).toBeVisible();

  await bruno.context().close();
  await carla.context().close();
  await seeRole(page);
  await expect(visibleText(page, 'Passe o celular para')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Davi', exact: true })).toBeVisible();
  await seeSharedRole(page);
  await button(page, 'Mostrar neste celular').click();
  await expect(visibleText(page, 'Vire o celular para')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Carla', exact: true })).toBeVisible();
  await expect(visibleText(page, 'Praia')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Segure para ver o seu papel' })).toHaveCount(0);
  await seeSharedRole(page);
});

test('sair durante a escrita devolve a vez do mestre ao aparelho do host (IMP-10.5)', async ({
  page,
  newContext,
  baseURL,
}) => {
  const { bruno, carla } = await salaComBrunoECarla(page, newContext, baseURL!);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await page.getByRole('radio', { name: 'Mestre' }).click();
  await page.getByRole('radio', { name: 'Bruno' }).click();
  await button(page, 'Começar Impostor').click();

  await expect(bruno.getByText('A palavra secreta')).toBeVisible();
  await expect(visibleText(page, 'O mestre escreve a palavra no próprio celular')).toBeVisible();
  await button(bruno, 'Sair da sala').click();
  await button(bruno, 'Sair').click();

  await expect(bruno.getByRole('heading', { name: 'Você saiu da sala' })).toBeVisible();
  await expect(visibleText(page, 'Passe o celular para')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Bruno', exact: true })).toBeVisible();
  await expect(carla.getByText('Aguardando o host', { exact: true })).toBeVisible();

  await bruno.context().close();
  await carla.context().close();
});

test('cada jogador conectado escreve a sua palavra ao mesmo tempo (IMP-10.2)', async ({
  page,
  newContext,
  baseURL,
}) => {
  const { bruno, carla } = await salaComBrunoECarla(page, newContext, baseURL!);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await page.getByRole('radio', { name: 'Escritas pelo grupo' }).click();
  await button(page, 'Começar Impostor').click();

  // Bruno escreve enquanto o celular do host passa por Ana e Davi.
  await escreverNoAparelho(bruno, 'Praia', 'Verão', 'Salvar palavra');
  await expect(bruno.getByText('Palavra guardada. Esperando os outros.')).toBeVisible();
  for (const nome of ['Ana', 'Davi']) {
    await expect(page.getByRole('heading', { name: nome, exact: true })).toBeVisible();
    await swipe(page);
    await page.getByRole('textbox', { name: 'Palavra secreta' }).fill(`Palavra ${nome}`);
    await page.getByRole('textbox', { name: 'Dica' }).fill(`Dica ${nome}`);
    await button(page, 'Salvar palavra').click();
  }
  await expect(visibleText(page, 'Cada um escreve a palavra no próprio celular')).toBeVisible();
  await expect(visibleText(page, '3 de 4 já escreveram')).toBeVisible();
  await expect(page.getByLabel('Faltam: Carla', { exact: true })).toBeVisible();

  // Com a última palavra, a partida começa sozinha.
  await escreverNoAparelho(carla, 'Neve', 'Frio', 'Salvar palavra');
  await expect(
    visibleText(page, /^(Cada um vê o papel no próprio celular|Vire o celular|Sua vez)/),
  ).toBeVisible();
  await expect(carla.getByRole('button', { name: 'Segure para ver o seu papel' })).toBeVisible();

  await bruno.context().close();
  await carla.context().close();
});

test('mestre desconectado só escreve no host após escolha explícita (IMP-10.3)', async ({
  page,
  newContext,
  baseURL,
}) => {
  const { bruno, carla } = await salaComBrunoECarla(page, newContext, baseURL!);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await page.getByRole('radio', { name: 'Mestre' }).click();
  await page.getByRole('radio', { name: 'Bruno' }).click();
  await button(page, 'Começar Impostor').click();

  await expect(visibleText(page, 'O mestre escreve a palavra no próprio celular')).toBeVisible();
  await bruno.context().close();
  await button(page, 'Escrever neste celular').click();
  await expect(visibleText(page, 'Vire o celular para')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Bruno', exact: true })).toBeVisible();
  await carla.context().close();
});

test('impostor conectado arrisca a palavra no próprio aparelho durante a rodada (IMP-10.8)', async ({
  page,
  newContext,
  baseURL,
}) => {
  const { bruno, carla } = await salaComBrunoECarla(page, newContext, baseURL!);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await page.getByRole('radio', { name: 'Mestre' }).click();
  await page.getByRole('radio', { name: 'Ana' }).click();
  await button(page, 'Começar Impostor').click();
  await swipe(page);
  await page.getByRole('textbox', { name: 'Palavra secreta' }).fill('Praia');
  await page.getByRole('textbox', { name: 'Dica' }).fill('Verão');
  await sortearBruno(page);
  await button(page, 'Confirmar').click();
  await seeSharedRole(page);
  expect(await verPapel(bruno)).toBe(true);
  expect(await verPapel(carla)).toBe(false);

  await expect(carla.getByText('Rodada 1', { exact: true })).toBeVisible();
  await expect(carla.getByRole('button', { name: 'Arriscar a palavra' })).toHaveCount(0);
  await button(bruno, 'Arriscar a palavra').click();
  await expect(
    bruno.getByText('Você vai revelar que é o impostor. Se errar, sai do jogo.'),
  ).toBeVisible();
  await button(bruno, 'Arriscar').click();
  await expect(page.getByLabel('Esperando o palpite de Bruno')).toBeVisible();
  await expect(carla.getByRole('heading', { name: 'Bruno é impostor' })).toBeVisible();

  // RF-14.9: o host recarrega na tela da partida, e o palpite continua valendo.
  await page.reload();
  await expect(page.getByLabel('Esperando o palpite de Bruno')).toBeVisible({ timeout: 60_000 });
  await expect(bruno.getByRole('textbox', { name: 'Palpite' })).toBeVisible();

  // Acerto sem diferenciar maiúsculas: o app confere sozinho.
  await bruno.getByRole('textbox', { name: 'Palpite' }).fill('PRAIA');
  await button(bruno, 'Confirmar palpite').click();
  await expect(visibleText(page, 'O impostor venceu!')).toBeVisible();
  await expect(bruno.getByRole('heading', { name: 'Você venceu' })).toBeVisible();
  await expect(carla.getByRole('heading', { name: 'Você perdeu' })).toBeVisible();

  // IMP-06.4: desfazer volta à espera, e o host pode responder por quem caiu.
  await undoMove(page, 'Desfazer resposta do palpite');
  await expect(bruno.getByRole('textbox', { name: 'Palpite' })).toBeVisible();
  await bruno.context().close();
  await button(page, 'Responder neste celular').click();
  await button(page, 'Errou').click();
  await expect(visibleText(page, 'Bruno errou a palavra e saiu do jogo')).toBeVisible();
  await expect(
    carla.getByRole('heading', { name: 'Bruno errou a palavra e saiu do jogo' }),
  ).toBeVisible();
  await carla.context().close();
});

test('com o host fora, o voto fica guardado e chega quando ele volta (RF-14.9)', async ({
  page,
  newContext,
  baseURL,
}) => {
  const { bruno, carla } = await salaComBrunoECarla(page, newContext, baseURL!);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await page.getByRole('radio', { name: 'Mestre' }).click();
  await page.getByRole('radio', { name: 'Ana' }).click();
  await page.getByRole('radio', { name: 'Fechada' }).click();
  await button(page, 'Começar Impostor').click();
  await swipe(page);
  await page.getByRole('textbox', { name: 'Palavra secreta' }).fill('Praia');
  await page.getByRole('textbox', { name: 'Dica' }).fill('Verão');
  await sortearBruno(page);
  await button(page, 'Confirmar').click();
  await seeSharedRole(page);
  await verPapel(bruno);
  await verPapel(carla);
  await button(page, 'Fechar rodada').click();
  await swipe(page);
  await page.getByRole('radio', { name: 'Bruno', exact: true }).click();
  await button(page, 'Confirmar voto').click();
  await expect(visibleText(page, '1 de 3 já votaram')).toBeVisible();

  // Bruno já tinha marcado a escolha quando o host saiu: ela continua na tela.
  await bruno.getByRole('radio', { name: 'Carla', exact: true }).click();
  const enderecoHost = page.url();
  await page.goto('about:blank');
  for (const pagina of [bruno, carla]) {
    await expect(pagina.getByRole('alert')).toContainText('Pode jogar.');
  }
  await expect(bruno.getByRole('radio', { name: 'Carla', exact: true })).toBeChecked();
  await button(bruno, 'Confirmar voto').click();
  await expect(bruno.getByRole('alert')).toContainText('Sua jogada está guardada');
  await carla.getByRole('radio', { name: 'Bruno', exact: true }).click();
  await button(carla, 'Confirmar voto').click();
  // Recarregar a página também não perde o voto.
  await carla.reload();
  await expect(carla.getByText('Aguardando o host')).toBeVisible();

  await page.goto(enderecoHost);
  await expect(visibleText(page, 'Bruno saiu do jogo')).toBeVisible();
  await expect(bruno.getByRole('heading', { name: 'Você saiu do jogo' })).toBeVisible();
  await expect(carla.getByRole('heading', { name: 'Bruno saiu do jogo' })).toBeVisible();
  await expect(bruno.getByRole('alert')).toHaveCount(0);
  await bruno.context().close();
  await carla.context().close();
});

test('RF-14.16: na Partida offline, o Impostor fica só no celular do host com a sala aberta', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { bruno } = await salaComBrunoECarla(page, newContext, baseURL!);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, OFFLINE).click();
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  // O mestre com aparelho também escreve aqui.
  await page.getByRole('radio', { name: 'Mestre' }).click();
  await page.getByRole('radio', { name: 'Bruno' }).click();
  await button(page, 'Começar Impostor').click();
  await swipe(page);
  await page.getByRole('textbox', { name: 'Palavra secreta' }).fill('Praia');
  await page.getByRole('textbox', { name: 'Dica' }).fill('Verão');
  await button(page, 'Confirmar').click();
  await expect(page).toHaveURL(/impostor-partida/);
  await expect(visibleText(page, 'no próprio celular')).toHaveCount(0);
  await expect(bruno.getByText('Aguardando o host')).toBeVisible();

  // A sala continua livre para um jogo online (FRA-01.4).
  await page.goBack();
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Meu top 5', exact: true }).click();
  await expect(page.getByText('Impostor está em andamento na sala.')).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Tema', exact: true })).toBeVisible();
});

test('votação aberta avisa os aparelhos, e cada um revê o papel no próprio celular (IMP-10.9)', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const { bruno, carla, codigo } = await salaComBrunoECarla(page, newContext, baseURL!);
  const davi = await (await newContext({ baseURL: baseURL! })).newPage();
  await davi.goto(`/s/${codigo}`);
  await button(davi, 'Davi').click();
  await expect(davi.getByText('O host vai começar o próximo jogo.')).toBeVisible();

  // Bruno é o mestre; Ana, a host, joga com Carla e Davi.
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await page.getByRole('radio', { name: 'Mestre' }).click();
  await page.getByRole('radio', { name: 'Bruno' }).click();
  await button(page, 'Começar Impostor').click();
  await escreverNoAparelho(bruno, 'Praia', 'Verão', 'Confirmar');
  await expect(bruno.getByText('Os outros estão vendo o papel.')).toBeVisible();
  await seeRole(page);
  const papeis = new Map([
    [carla, await verPapel(carla)],
    [davi, await verPapel(davi)],
  ]);

  const rever = (pagina: Page) =>
    pagina.getByRole('button', { name: 'Segure para rever o seu papel' }).filter({ visible: true });
  const aVista = (pagina: Page) =>
    pagina.getByLabel(/^(Palavra secreta: |Você é o impostor)/).filter({ visible: true });
  const conferir = async (pagina: Page, impostor: boolean) => {
    await rever(pagina).hover();
    await pagina.mouse.down();
    await expect(aVista(pagina)).toHaveAttribute(
      'aria-label',
      impostor ? 'Você é o impostor. Dica: Verão' : 'Palavra secreta: Praia',
    );
    await pagina.mouse.up();
    await expect(aVista(pagina)).toHaveCount(0);
  };
  for (const [pagina, impostor] of papeis) await conferir(pagina, impostor);
  await conferir(page, ![...papeis.values()].includes(true));
  // O mestre não tem papel para rever.
  await expect(bruno.getByText('Rodada 1', { exact: true })).toBeVisible();
  await expect(rever(bruno)).toHaveCount(0);
  await carla.reload();
  await conferir(carla, papeis.get(carla)!);

  // Host: só com todos os outros conectados.
  await davi.goto('about:blank');
  await expect(rever(page)).toHaveCount(0);
  await davi.goto(`/s/${codigo}`);
  await expect(rever(page)).toBeVisible();

  const aviso = 'Hora de votar: combinem em voz alta quem sai.';
  await button(page, 'Fechar rodada').click();
  for (const pagina of [bruno, carla, davi]) {
    await expect(pagina.getByText(aviso)).toBeVisible();
    await expect(pagina.getByText('Timer parado')).toHaveCount(0);
  }
  await button(page, 'Voltar à rodada').click();
  await expect(carla.getByText(aviso)).toHaveCount(0);
  await expect(carla.getByText('Timer parado')).toBeVisible();

  // Quem sai da sala perde o papel guardado, mesmo voltando como o mesmo jogador.
  await button(carla, 'Sair da sala').click();
  await button(carla, 'Sair').click();
  await expect(carla.getByRole('heading', { name: 'Você saiu da sala' })).toBeVisible();
  await carla.goto(`/s/${codigo}`);
  await button(carla, 'Carla').click();
  await expect(carla.getByText('Rodada 1', { exact: true })).toBeVisible();
  await expect(rever(carla)).toHaveCount(0);
});

test('Local secreto: votação fechada por padrão e palpite na lista (LOC-09.2)', async ({
  page,
  newContext,
  baseURL,
}) => {
  const { bruno, carla } = await salaComBrunoECarla(page, newContext, baseURL!);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Local secreto', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Fechada' })).toBeChecked();
  await expect(button(page, 'Salvar no preset')).toHaveCount(0);
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Aberta' })).toBeChecked();
  await page.getByRole('radio', { name: 'Local secreto', exact: true }).click();
  await button(page, 'Começar Local secreto').click();

  const words = {
    Ana: await seeRole(page, { hint: null }),
    Davi: await seeSharedRole(page, { hint: null }),
    Bruno: await seeRole(bruno, { hint: null }),
    Carla: await seeRole(carla, { hint: null }),
  };
  const spy = Object.entries(words).find(([, word]) => word === null)![0];
  const [innocent, place] = Object.entries(words).find(([, word]) => word !== null)!;
  const target = (name: string) => (name === spy ? innocent : spy);

  await button(page, 'Fechar rodada').click();
  for (const name of ['Ana', 'Davi']) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await swipe(page);
    await page.getByRole('radio', { name: target(name), exact: true }).click();
    await button(page, 'Confirmar voto').click();
  }
  for (const [name, guest] of [
    ['Bruno', bruno],
    ['Carla', carla],
  ] as const) {
    await expect(guest.getByText('Em quem você vota?')).toBeVisible();
    await guest.getByRole('radio', { name: target(name), exact: true }).click();
    await button(guest, 'Confirmar voto').click();
  }
  await expect(visibleText(page, 'Era impostor!')).toBeVisible();
  const guessPage = spy === 'Bruno' ? bruno : spy === 'Carla' ? carla : page;
  await guessPage.getByRole('radio', { name: place!, exact: true }).click();
  await button(guessPage, 'Confirmar palpite').click();
  await expect(visibleText(page, 'O impostor venceu!')).toBeVisible();
});

test('Local secreto: salva a escolha explícita de votação aberta online (LOC-09.2)', async ({
  page,
  newContext,
  baseURL,
}) => {
  await salaComBrunoECarla(page, newContext, baseURL!);
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Local secreto', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Fechada' })).toBeChecked();
  await page.getByRole('radio', { name: 'Aberta' }).click();
  await button(page, 'Salvar no preset').click();
  await expect(button(page, 'Salvar no preset')).toHaveCount(0);
  await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
  await page.getByRole('radio', { name: 'Local secreto', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Aberta' })).toBeChecked();
  await expect(button(page, 'Salvar no preset')).toHaveCount(0);
});
