import type { BrowserContext, Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { ONLINE, createSession, openHome, openMenuTab, visibleText } from './helpers';
import { swipe } from './swipe';

test.skip(({ browserName }) => browserName !== 'chromium', 'Mesmo navegador dos testes da sala.');

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });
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
  await page.getByRole('radio', { name: 'Quem sou eu?', exact: true }).click();
  await page.getByRole('radio', { name: 'Escritos pelo grupo' }).click();
  await button(page, 'Começar Quem sou eu?').click();

  // QSE-07.3: Bia escreve no próprio aparelho antes de Ana, no do host. Caio está sem aparelho.
  await bia.getByRole('textbox', { name: 'Quem Caio vai ser?' }).fill('Saci');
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
  // QSE-07.8: antes de começar, a lista já vem aberta, com os personagens ocultos (QSE-07.6).
  for (const [guest, own, other, character] of [
    [bia, 'Bia', 'Caio', 'Saci'],
    [caio, 'Caio', 'Bia', 'Shrek'],
  ] as const) {
    await expect(guest.getByText('Veja quem são os outros. O seu fica escondido.')).toBeVisible();
    await expect(button(guest, 'Esconder outros jogadores')).toBeVisible();
    await expect(row(guest, `${own}: escondido`)).toBeVisible();
    await expect(row(guest, `${other}: personagem oculto`)).toBeVisible();
    await expect(guest.getByText(character, { exact: true })).toHaveCount(0);
    await button(guest, 'Segure para ver os personagens').hover();
    await guest.mouse.down();
    await expect(row(guest, `${other}: ${character}`)).toBeVisible();
    await expect(row(guest, `${own}: escondido`)).toBeVisible();
    await guest.mouse.up();
    await expect(row(guest, `${other}: personagem oculto`)).toBeVisible();
  }
  await button(page, 'Começar o jogo').click();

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
  await button(page, 'Não, passar a vez').click();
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
  await button(page, 'Não, passar a vez').click();
  await expect(bia.getByText('Sua vez, Bia!')).toBeVisible();

  // QSE-07.7: a caixa mostra só o personagem de quem está na vez, e só enquanto a pessoa segura.
  const caixa = 'Aperte e segure para exibir o personagem';
  await expect(button(bia, caixa)).toHaveCount(0);
  for (const device of [page, caio]) {
    await expect(device.getByText('Shrek')).toHaveCount(0);
    await button(device, caixa).hover();
    await device.mouse.down();
    await expect(button(device, 'Personagem de Bia: Shrek')).toBeVisible();
    await device.mouse.up();
    await expect(button(device, caixa)).toBeVisible();
    await expect(device.getByText('Shrek')).toHaveCount(0);
  }

  // QSE-07.8: com o jogo começado, os outros jogadores ficam recolhidos, sem repetir quem está na vez.
  for (const [device, own, others] of [
    [page, 'Ana', ['Caio: Saci']],
    [bia, null, ['Ana: Batman', 'Caio: Saci']],
    [caio, 'Caio', ['Ana: Batman']],
  ] as const) {
    await expect(row(device, `${others[0].split(':')[0]}: personagem oculto`)).toHaveCount(0);
    await button(device, 'Exibir outros jogadores').click();
    await expect(button(device, 'Esconder outros jogadores')).toBeVisible();
    await expect(device.getByLabel(/^Bia: /).filter({ visible: true })).toHaveCount(0);
    if (own) await expect(row(device, `${own}: escondido`)).toBeVisible();
    // QSE-07.6: o dos outros só aparece enquanto a pessoa segura; o próprio, nunca.
    for (const other of others) {
      await expect(row(device, `${other.split(':')[0]}: personagem oculto`)).toBeVisible();
      await expect(device.getByText(other.split(': ')[1], { exact: true })).toHaveCount(0);
    }
    await button(device, 'Segure para ver os personagens').hover();
    await device.mouse.down();
    for (const other of others) await expect(row(device, other)).toBeVisible();
    if (own) await expect(row(device, `${own}: escondido`)).toBeVisible();
    await device.mouse.up();
    for (const other of others) await expect(row(device, other)).toHaveCount(0);
  }
  await expect(bia.getByText('Shrek')).toHaveCount(0);
  // Leitor de tela na web: só o clique, sem dedo, alterna.
  await button(bia, 'Segure para ver os personagens').dispatchEvent('click');
  await expect(row(bia, 'Ana: Batman')).toBeVisible();
  await button(bia, 'Esconder os personagens').dispatchEvent('click');
  await expect(row(bia, 'Ana: personagem oculto')).toBeVisible();

  await button(page, 'Acertou').click();
  await expect(bia.getByLabel(/^1º Bia, Shrek, Rodada 2 · /)).toBeVisible();
  // A lista aberta continua aberta quando a vez muda, e a caixa não aparece na própria vez.
  await expect(caio.getByText('Sua vez, Caio!')).toBeVisible();
  await expect(button(caio, 'Esconder outros jogadores')).toBeVisible();
  await expect(button(caio, caixa)).toHaveCount(0);
  await expect(visibleText(page, 'Você é o próximo')).toBeVisible();

  // Recarregar mantém o jogo nos dois lados (RF-14.9).
  await bia.reload();
  await expect(bia.getByLabel(/^1º Bia, Shrek, Rodada 2 · /)).toBeVisible();
  await page.reload();
  await expect(button(page, caixa)).toBeVisible();
  await expect(caio.getByText('Sua vez, Caio!')).toBeVisible();

  // Sem aparelho, Caio joga pelo celular do host, que esconde também o dele.
  await caio.context().close();
  await expect(button(page, caixa)).toHaveCount(0);
  await button(page, 'Exibir outros jogadores').click();
  await expect(row(page, 'Ana: escondido')).toBeVisible();
  await expect(page.getByText('Saci')).toHaveCount(0);

  await button(page, 'Acertou').click();
  await expect(row(bia, '3º Ana, Batman')).toBeVisible();
  await expect(bia.getByText(/perdeu!/)).toHaveCount(0);
  await button(page, 'Voltar ao menu').click();
  await expect(bia.getByText('Aguardando o host')).toBeVisible();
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
  await button(page, 'Começar Quem sou eu?').click();

  await bia.getByRole('textbox', { name: 'Quem Caio vai ser?' }).fill('Saci');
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
