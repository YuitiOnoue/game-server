import type { BrowserContext, Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ONLINE, createSession, openHome, openMenuTab, visibleText } from './helpers';
import { expectCovered, swipe } from './swipe';

test.skip(({ browserName }) => browserName !== 'chromium', 'Mesmo navegador dos testes da sala.');

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
/** QSE-07.12: a linha de outro jogador no aparelho do convidado, que mostra só o personagem dele. */
const segurar = (name: string) => `Segure para ver o personagem de ${name}`;
const row = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).filter({ visible: true });

type NewContext = (options: { baseURL?: string }) => Promise<BrowserContext>;

const entrar = async (
  newContext: NewContext,
  baseURL: string | undefined,
  code: string,
  name: string,
) => {
  const guest = await (await newContext({ baseURL })).newPage();
  await guest.goto(`/s/${code}`);
  await button(guest, name).click();
  await expect(guest.getByRole('heading', { name })).toBeVisible();
  return guest;
};

test('QSE-01.7: o convidado escreve sem saber o destinatário na Surpresa', async ({
  page,
  newContext,
  baseURL,
}) => {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
  const bia = await entrar(newContext, baseURL, code, 'Bia');
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Quem sou eu?', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Surpresa' })).toBeChecked();
  await button(page, 'Começar Quem sou eu?').click();

  await bia.getByRole('textbox', { name: 'Qual personagem você escolhe?' }).fill('Saci');
  await button(bia, 'Salvar personagem').click();
  await expect(bia.getByText('Personagem enviado')).toBeVisible();
  await expect(bia.getByLabel('Faltam: Ana, Caio')).toBeVisible();
  await expect(bia.getByText('Já escolhidos')).toHaveCount(0);
});

test('QSE-07: cada celular mostra os personagens dos outros, nunca o do dono', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const join = (code: string, name: string) => entrar(newContext, baseURL, code, name);

  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
  const bia = await join(code, 'Bia');
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Funções secretas', exact: true }).click();
  await page.getByLabel('Função 1', { exact: true }).fill('Lobisomem');
  await page.getByRole('textbox', { name: 'Função dos demais jogadores' }).fill('Vidente');
  await button(page, 'Distribuir').click();
  await expect(button(bia, 'Segure para ver a sua função')).toBeVisible();
  const menu = page.url().replace(/\/funcoes.*/, '');
  await page.goto(menu);
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Quem sou eu?', exact: true }).click();
  await page.getByRole('radio', { name: 'Escritos pelo grupo' }).click();
  await page.getByRole('radio', { name: 'Ordem da sala' }).click();
  await button(page, 'Começar Quem sou eu?').click();

  // QSE-07.3: Bia escreve no próprio aparelho antes de Ana, no do host. Caio está sem aparelho.
  const campo = bia.getByRole('textbox', { name: 'Quem Caio vai ser?' });
  await expect(campo).toHaveAttribute('placeholder', 'Pessoa real ou personagem');
  await expect(bia.getByText(/E nada de mostrar pra Caio!/)).toBeVisible();
  await campo.fill('Saci');
  await button(bia, 'Salvar personagem').click();
  await expect(bia.getByText('Personagem enviado')).toBeVisible();
  await expect(bia.getByLabel('Faltam: Ana, Caio')).toBeVisible();
  await expect(row(bia, 'Caio: Saci')).toBeVisible();
  await swipe(page);
  await page.getByLabel('Quem Bia vai ser?').fill('Shrek');
  await button(page, 'Salvar personagem').click();
  await expect(page.getByRole('heading', { name: 'Caio', exact: true })).toBeVisible();
  await swipe(page);
  await page.getByLabel('Quem Ana vai ser?').fill('Batman');
  await button(page, 'Salvar personagem').click();

  // QSE-07.4: a distribuição só é dispensada quando todos têm aparelho.
  await expect(page.getByRole('heading', { name: 'Ana, não olhe!' })).toBeVisible();
  const caio = await join(code, 'Caio');
  await expect(visibleText(page, 'Personagens prontos')).toBeVisible();
  // QSE-07.12: antes de começar, a lista já está à vista, com os personagens ocultos (QSE-07.6).
  for (const [guest, own, other, character] of [
    [bia, 'Bia', 'Caio', 'Saci'],
    [caio, 'Caio', 'Bia', 'Shrek'],
  ] as const) {
    await expect(guest.getByText('Veja quem são os outros. O seu fica escondido.')).toBeVisible();
    await expect(row(guest, `${own}: escondido`)).toBeVisible();
    await expect(guest.getByText(character, { exact: true })).toHaveCount(0);
    await expectCovered(guest, segurar(other), 'novo');
    await button(guest, segurar(other)).hover();
    await guest.mouse.down();
    await expect(button(guest, `${other}: ${character}`)).toBeVisible();
    await expect(row(guest, `${own}: escondido`)).toBeVisible();
    await guest.mouse.up();
    await expectCovered(guest, segurar(other), 'visto');
  }
  await button(page, 'Começar o jogo').click();
  await expect(bia.getByText('Vez de')).toBeVisible();
  await expectCovered(bia, segurar('Caio'), 'visto');
  await expectCovered(bia, segurar('Ana'), 'novo');

  // QSE-07.10: os convidados veem o timer do host, que na primeira vez espera "Começar".
  const tempo = (guest: Page) => guest.getByLabel(/^Tempo restante/);
  for (const guest of [bia, caio]) {
    await expect(tempo(guest)).toHaveText('1:00');
    await expect(guest.getByText('Timer parado')).toBeVisible();
  }
  await button(page, 'Começar').click();
  await expect(tempo(bia)).toHaveText(/^0:5\d$/);
  await button(page, 'Pausar').click();
  await expect(bia.getByText('Timer parado')).toBeVisible();

  // QSE-07.1 e QSE-07.2: na vez de Bia, o host vê o dela, mas nunca o próprio.
  await button(page, 'Passar a vez após “não”').click();
  await expect(bia.getByText('Sua vez, Bia!')).toBeVisible();
  // QSE-04.10: passar a vez já deixa o timer da seguinte correndo, no host e nos convidados.
  await expect(button(page, 'Pausar')).toBeVisible();
  for (const guest of [bia, caio]) {
    await expect(guest.getByText('Timer parado')).toHaveCount(0);
    await expect(tempo(guest)).toHaveText(/^0:5\d$/);
  }
  // QSE-04.8: quem vem depois.
  await expect(visibleText(page, 'Próximo:')).toBeVisible();
  await expect(bia.getByText(/^Próximo: .*Caio$/)).toBeVisible();
  await expect(caio.getByText('Você é o próximo')).toBeVisible();

  // QSE-07.11: só quem está na vez passa a vez no próprio aparelho, com o mesmo efeito do host.
  await expect(button(caio, 'Passar a vez')).toHaveCount(0);
  await button(bia, 'Passar a vez').click();
  await expect(caio.getByText('Sua vez, Caio!')).toBeVisible();
  await expect(button(bia, 'Passar a vez')).toHaveCount(0);
  await expect(button(page, 'Pausar')).toBeVisible();
  await expect(tempo(caio)).toHaveText(/^0:5\d$/);
  // Com a tela do jogo fechada no host, a vez passa e o timer fica parado.
  await page.goBack();
  await button(caio, 'Passar a vez').click();
  await expect(bia.getByText('Vez de')).toBeVisible();
  await expect(bia.getByText('Timer parado')).toBeVisible();
  await button(page, 'Continuar Quem sou eu?').click();
  await button(page, 'Passar a vez após “não”').click();
  await expect(bia.getByText('Sua vez, Bia!')).toBeVisible();

  // QSE-07.8: no host, a mesma lista do convidado, sempre à vista e com um personagem por vez.
  await expect(button(page, 'Exibir outros jogadores')).toHaveCount(0);
  await expect(visibleText(page, 'Segure um nome para ver o personagem.')).toBeVisible();
  await expect(visibleText(page, 'Na vez')).toBeVisible();
  await expect(row(page, 'Ana: escondido')).toBeVisible();
  for (const [other, character, outro] of [
    ['Bia', 'Shrek', 'Saci'],
    ['Caio', 'Saci', 'Shrek'],
  ]) {
    await expect(page.getByText(character)).toHaveCount(0);
    await button(page, segurar(other)).hover();
    await page.mouse.down();
    await expect(button(page, `${other}: ${character}`)).toBeVisible();
    await expect(page.getByText(outro)).toHaveCount(0);
    await expect(row(page, 'Ana: escondido')).toBeVisible();
    await page.mouse.up();
    await expect(button(page, segurar(other))).toBeVisible();
  }

  // QSE-07.12: no convidado, todos ficam na mesma lista e cada linha mostra só o próprio personagem.
  for (const [guest, own, others] of [
    [bia, 'Bia', { Ana: 'Batman', Caio: 'Saci' }],
    [caio, 'Caio', { Ana: 'Batman', Bia: 'Shrek' }],
  ] as const) {
    await expect(button(guest, 'Exibir outros jogadores')).toHaveCount(0);
    await expect(row(guest, `${own}: escondido`)).toBeVisible();
    for (const [other, character] of Object.entries(others)) {
      await expect(guest.getByText(character, { exact: true })).toHaveCount(0);
      await button(guest, segurar(other)).hover();
      await guest.mouse.down();
      await expect(button(guest, `${other}: ${character}`)).toBeVisible();
      for (const outro of Object.values(others).filter((nome) => nome !== character)) {
        await expect(guest.getByText(outro, { exact: true })).toHaveCount(0);
      }
      await guest.mouse.up();
      await expect(button(guest, segurar(other))).toBeVisible();
    }
  }
  await expect(caio.getByText('Na vez', { exact: true })).toBeVisible();
  await expect(bia.getByText('Na vez', { exact: true })).toHaveCount(0);
  await expect(bia.getByText('Shrek')).toHaveCount(0);
  // Leitor de tela na web: só o clique, sem dedo, alterna.
  await button(bia, segurar('Ana')).dispatchEvent('click');
  await expect(button(bia, 'Ana: Batman')).toBeVisible();
  await button(bia, 'Ana: Batman').dispatchEvent('click');
  await expect(button(bia, segurar('Ana'))).toBeVisible();

  await button(page, 'Acertou').click();
  await expect(bia.getByLabel(/^1º Bia, Shrek, Rodada 2 · /)).toBeVisible();
  // Quem acertou continua na lista, com o personagem à vista e sem precisar segurar.
  await expect(caio.getByText(/^Acertou · Rodada 2 · /)).toBeVisible();
  await expect(button(caio, segurar('Bia'))).toHaveCount(0);
  await expect(
    page.getByLabel(/^1º Bia, Shrek, Rodada 2 · /).filter({ visible: true }),
  ).toBeVisible();
  await expect(caio.getByText('Sua vez, Caio!')).toBeVisible();
  await expect(visibleText(page, 'Você é o próximo')).toBeVisible();

  // Recarregar mantém o jogo nos dois lados (RF-14.9).
  await bia.reload();
  await expect(bia.getByLabel(/^1º Bia, Shrek, Rodada 2 · /)).toBeVisible();
  await page.reload();
  await expect(button(page, segurar('Caio'))).toBeVisible();
  await expect(caio.getByText('Sua vez, Caio!')).toBeVisible();

  // Sem aparelho, Caio joga pelo celular do host, que esconde também o dele.
  await caio.context().close();
  await expect(button(page, segurar('Caio'))).toHaveCount(0);
  await expect(row(page, 'Caio: escondido')).toBeVisible();
  await expect(row(page, 'Ana: escondido')).toBeVisible();
  await expect(page.getByText('Saci')).toHaveCount(0);

  await button(page, 'Acertou').click();
  await expect(row(bia, '3º Ana, Batman')).toBeVisible();
  await expect(bia.getByText(/perdeu!/)).toHaveCount(0);

  // Com o jogo acabado, a sala está livre: a ferramenta passa na frente da colocação, que volta depois.
  const endereco = page.url();
  await page.goto(endereco.replace(/\/quem-sou-eu.*/, ''));
  await openMenuTab(page, 'Ferramentas');
  await expect(button(page, 'Campainha')).toHaveAccessibleDescription(
    'Sala aberta: aparece no celular de todos',
  );
  await button(page, 'Roleta').click();
  await expect(bia.getByLabel(/^Roleta com/)).toBeVisible();
  await page.goBack();
  await expect(row(bia, '3º Ana, Batman')).toBeVisible();
  await button(page, 'Palavras').click();
  await page
    .getByRole('radiogroup', { name: 'De quem é a vez' })
    .getByRole('radio', { name: 'Ana', exact: true })
    .click();
  await button(page, 'Sortear palavra').click();
  await expect(bia.getByText(/^A palavra é de/)).toBeVisible();
  await button(page, 'Passar a vez').click();
  await expect(row(bia, '3º Ana, Batman')).toBeVisible();
  await page.goBack();
  await button(page, 'Campainha').click();
  await expect(button(bia, 'Apertar a campainha')).toBeEnabled();
  await page.goto(endereco);
  await expect(row(bia, '3º Ana, Batman')).toBeVisible();
  await button(page, 'Voltar ao menu').click();
  await expect(button(bia, 'Segure para ver a sua função')).toBeVisible();
  await expect(button(page, ONLINE)).toBeVisible();
});

test('QSE-07.3: os convidados escrevem ao mesmo tempo, fora da ordem da roda', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
  const bia = await entrar(newContext, baseURL, code, 'Bia');
  const caio = await entrar(newContext, baseURL, code, 'Caio');
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Quem sou eu?', exact: true }).click();
  await page.getByRole('radio', { name: 'Escritos pelo grupo' }).click();
  await page.getByRole('radio', { name: 'Ordem da sala' }).click();
  await button(page, 'Começar Quem sou eu?').click();

  // Os dois têm o campo aberto; Caio, o último da roda, envia primeiro.
  const campoDaBia = bia.getByRole('textbox', { name: 'Quem Caio vai ser?' });
  await campoDaBia.fill('Saci');
  await caio.getByRole('textbox', { name: 'Quem Ana vai ser?' }).fill('Batman');
  await button(caio, 'Salvar personagem').click();
  await expect(caio.getByLabel('Faltam: Ana, Bia')).toBeVisible();
  // QSE-02.3: o enviado aparece para Bia, que continua digitando, e nunca para a dona, Ana.
  await expect(row(bia, 'Ana: Batman')).toBeVisible();
  await expect(row(bia, 'Bia: escondido')).toBeVisible();
  await expect(campoDaBia).toHaveValue('Saci');

  // O host escreve o dele e depois só acompanha, sem "Desfazer" nem "Passe o celular".
  await swipe(page);
  await page.getByLabel('Quem Bia vai ser?').fill('Shrek');
  await button(page, 'Salvar personagem').click();
  await expect(visibleText(page, '2 de 3 já escreveram')).toBeVisible();
  await expect(page.getByLabel('Faltam: Bia')).toBeVisible();
  await expect(button(page, 'Desfazer')).toBeDisabled();
  await expect(row(page, 'Ana: escondido')).toBeVisible();
  await expect(row(page, 'Bia: Shrek')).toBeVisible();
  await expect(page.getByText('Batman')).toHaveCount(0);
  // Caio já enviou e continua vendo a lista; Bia não recebe o dela.
  await expect(row(caio, 'Bia: Shrek')).toBeVisible();
  await expect(row(bia, 'Bia: escondido')).toBeVisible();
  await expect(bia.getByText('Shrek')).toHaveCount(0);

  // Bia caiu: o host pode escrever por aqui.
  await bia.context().close();
  await button(page, 'Escrever neste celular').click();
  await expect(page.getByRole('heading', { name: 'Bia', exact: true })).toBeVisible();
  await swipe(page);
  await page.getByLabel('Quem Caio vai ser?').fill('Elsa');
  await button(page, 'Salvar personagem').click();
  await expect(page.getByRole('heading', { name: 'Ana, não olhe!' })).toBeVisible();
});

test('QSE-02.3: esconde na espera o personagem de quem escreveu no celular do host e entrou na sala', async ({
  page,
  newContext,
  baseURL,
}) => {
  test.setTimeout(120_000);
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio', 'Davi']);
  await openMenuTab(page, 'Sessão');
  await button(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button(page, 'Abrir sala').click();
  const code = (await visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/).textContent())!;
  const bia = await entrar(newContext, baseURL, code, 'Bia');
  await entrar(newContext, baseURL, code, 'Davi');
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button(page, ONLINE).click();
  await page.getByRole('radio', { name: 'Quem sou eu?', exact: true }).click();
  await page.getByRole('radio', { name: 'Escritos pelo grupo' }).click();
  await page.getByRole('radio', { name: 'Ordem da sala' }).click();
  await button(page, 'Começar Quem sou eu?').click();

  const campoCaio = bia.getByRole('textbox', { name: 'Quem Caio vai ser?' });
  await expect(campoCaio).toHaveAttribute('placeholder', 'Pessoa real ou personagem');
  await expect(bia.getByText(/E nada de mostrar pra Caio!/)).toBeVisible();
  await campoCaio.fill('Saci');
  await button(bia, 'Salvar personagem').click();
  await swipe(page);
  await page.getByLabel('Quem Bia vai ser?').fill('Shrek');
  await button(page, 'Salvar personagem').click();

  // Caio entra na sala com o formulário dele ainda aberto no celular do host.
  await expect(page.getByRole('heading', { name: 'Caio', exact: true })).toBeVisible();
  await swipe(page);
  await page.getByLabel('Quem Davi vai ser?').fill('Elsa');
  await entrar(newContext, baseURL, code, 'Caio');
  await button(page, 'Salvar personagem').click();
  await expect(visibleText(page, '3 de 4 já escreveram')).toBeVisible();
  await expect(row(page, 'Bia: Shrek')).toBeVisible();
  await expect(row(page, 'Caio: escondido')).toBeVisible();
  await expect(page.getByText('Saci')).toHaveCount(0);
});
