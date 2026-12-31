import { expect, test } from './fixtures';

import { createSession, ONLINE, openHome, openMenuTab, visibleText } from './helpers';

/**
 * Convidado do modo online pelo navegador (RF-14.3, RF-14.4, RF-14.9, RF-14.10, RF-14.14): o
 * host abre a sala na prévia e o convidado entra em outro navegador, contra a sala local.
 */

test('convidado entra pelo link, escolhe ou digita o nome, volta ao recarregar e vê a sala fechar', async ({
  page,
  newContext,
  baseURL,
}) => {
  await openHome(page);
  await createSession(page, 'Online', ['Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await page.getByRole('button', { name: 'Sala online', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Abrir sala' })).toBeDisabled();
  await page.getByRole('radio', { name: 'Caio', exact: true }).click();
  await page.getByRole('button', { name: 'Abrir sala' }).click();
  const codigoTexto = visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/);
  await expect(codigoTexto).toBeVisible();
  const codigo = (await codigoTexto.textContent()) as string;

  const outro = await newContext({ baseURL, colorScheme: 'light' });
  const convidado = await outro.newPage();

  // Entra digitando o código (sem o QR code).
  await convidado.goto('/s');
  // A prévia monta a página de novo logo depois de abrir: repete até o campo responder.
  await expect(async () => {
    await convidado.getByLabel('Código da sala').fill(codigo.toLowerCase());
    await expect(convidado.getByRole('button', { name: 'Entrar' })).toBeEnabled({ timeout: 1000 });
  }).toPass();
  await convidado.getByRole('button', { name: 'Entrar' }).click();
  const nome = convidado.getByRole('textbox', { name: 'Seu nome' });
  const entrar = convidado.getByRole('button', { name: 'Entrar', exact: true });
  await expect(nome).toBeVisible();
  await expect(entrar).toBeDisabled();
  // RF-14.4: a lista mostra só quem está livre, sem o host.
  await expect(convidado.getByRole('button', { name: 'Bia', exact: true })).toBeVisible();
  await expect(convidado.getByRole('button', { name: 'Caio', exact: true })).toHaveCount(0);
  await nome.fill('  CÁIO ');
  await entrar.click();
  await expect(convidado.getByText('Já tem um jogador com esse nome.')).toBeVisible();
  await nome.fill('Ana');
  await entrar.click();
  await expect(
    convidado.getByRole('heading', { name: 'Ana' }).getByTestId('inline-player-color-mark'),
  ).toHaveCSS('color', 'rgb(0, 184, 148)');
  await expect(convidado.getByRole('heading', { name: 'Ana' })).toBeVisible();
  await expect(page.getByLabel('Ana: Conectado')).toBeVisible();

  // Recarregar volta como Ana, sem digitar de novo (RF-14.9).
  await convidado.reload();
  await expect(convidado.getByRole('heading', { name: 'Ana' })).toBeVisible();
  await expect(nome).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel('Ana: Conectado')).toBeVisible();
  await expect(convidado.getByRole('heading', { name: 'Ana' })).toBeVisible();

  // RF-14.4: corrige o próprio nome; o repetido é recusado, inclusive o do host.
  await convidado.getByRole('button', { name: 'Editar nome' }).click();
  await expect(nome).toHaveValue('Ana');
  await expect(
    convidado.getByText('Escolheu o nome errado? Saia da sala e entre de novo.'),
  ).toBeVisible();
  await nome.fill('caio');
  await convidado.getByRole('button', { name: 'Salvar' }).click();
  await expect(convidado.getByText('Já tem um jogador com esse nome.')).toBeVisible();
  await nome.fill('Ana Luísa');
  await convidado.getByRole('button', { name: 'Salvar' }).click();
  await expect(nome).toHaveCount(0);
  await expect(convidado.getByRole('heading', { name: 'Ana Luísa' })).toBeVisible();
  await expect(page.getByLabel('Ana Luísa: Conectado')).toBeVisible();
  await convidado.reload();
  await expect(convidado.getByRole('heading', { name: 'Ana Luísa' })).toBeVisible();
  await convidado.getByRole('button', { name: 'Editar nome' }).click();
  await nome.fill('Ana');
  await convidado.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByLabel('Ana: Conectado')).toBeVisible();

  // Desligar mantém a jogadora na sessão; o nome não pode ser digitado de novo, mas volta
  // para a lista (RF-14.4).
  await page.getByLabel('Desconectar o aparelho de Ana da sala').click();
  await expect(convidado.getByText('Aparelho desconectado')).toBeVisible();
  await expect(page.getByLabel('Ana: Sem aparelho')).toBeVisible();
  await convidado.getByRole('button', { name: 'Entrar de novo' }).click();
  await nome.fill('ana');
  await entrar.click();
  await expect(convidado.getByText('Já tem um jogador com esse nome.')).toBeVisible();
  await convidado.getByRole('button', { name: 'Ana', exact: true }).click();
  await expect(convidado.getByRole('heading', { name: 'Ana' })).toBeVisible();
  await expect(page.getByLabel('Ana: Conectado')).toBeVisible();

  // O host fecha a sala (RF-14.10).
  await page.getByRole('button', { name: 'Fechar sala' }).click();
  await page.getByRole('button', { name: 'Fechar', exact: true }).filter({ visible: true }).click();
  await expect(convidado.getByText('Sala encerrada')).toBeVisible();
  const inicial = convidado.getByRole('button', { name: 'Ir para a tela inicial' });
  await expect(inicial).toHaveCount(0);
  const digitar = convidado.getByRole('button', { name: 'Digitar o código' });
  const campo = convidado.getByLabel('Código da sala').filter({ visible: true });
  await digitar.click();
  await expect(campo).toBeVisible();

  // Código de uma sala que não existe mais.
  await convidado.goto(`/s/${codigo}`);
  await expect(convidado.getByText('Sala não encontrada')).toBeVisible();
  await expect(inicial).toHaveCount(0);
  await digitar.click();
  await expect(campo).toBeVisible();
});

test('convidado pode cancelar a saída, sair e voltar pelo link da sala (RF-14.4)', async ({
  page,
  newContext,
  baseURL,
}) => {
  await openHome(page);
  await createSession(page, 'Online', ['Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await page.getByRole('button', { name: 'Sala online', exact: true }).click();
  await page.getByRole('radio', { name: 'Caio', exact: true }).click();
  await page.getByRole('button', { name: 'Abrir sala' }).click();
  const codigoTexto = visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/);
  await expect(codigoTexto).toBeVisible();
  const link = `/s/${await codigoTexto.textContent()}`;

  const outro = await newContext({ baseURL });
  const convidado = await outro.newPage();
  await convidado.goto(link);
  const sair = convidado.getByRole('button', { name: 'Sair da sala', exact: true });
  const cancelar = convidado.getByRole('button', { name: 'Cancelar', exact: true });
  const bia = convidado.getByRole('button', { name: 'Bia', exact: true });

  await expect(bia).toBeVisible();
  await sair.click();
  await expect(convidado.getByText('Sair da sala?', { exact: true })).toBeVisible();
  const aviso = visibleText(
    convidado,
    'Para entrar de novo, você vai precisar abrir o link da sala, ler o QR code ou digitar o código.',
  );
  await expect(aviso).toBeVisible();
  await cancelar.click();
  await expect(bia).toBeVisible();
  await bia.click();
  await expect(convidado.getByRole('heading', { name: 'Bia' })).toBeVisible();
  await expect(convidado.getByText('Aguardando o host', { exact: true })).toBeVisible();
  await expect(convidado.getByText('O host vai começar o próximo jogo.')).toBeVisible();

  await sair.click();
  await expect(aviso).toBeVisible();
  await cancelar.click();
  await expect(convidado.getByText('Aguardando o host', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Bia: Conectado')).toBeVisible();
  await convidado.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (chave, valor) {
      if (chave.startsWith('auxiliar-jogos:aparelho')) {
        throw new DOMException('Sem espaço', 'QuotaExceededError');
      }
      setItem.call(this, chave, valor);
    };
  });
  await sair.click();
  await convidado.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(convidado.getByRole('heading', { name: 'Você saiu da sala' })).toBeVisible();
  await expect(sair).toHaveCount(0);
  await expect(page.getByLabel('Bia: Sem aparelho')).toBeVisible();

  // Volta digitando o código, sem precisar do link.
  await convidado.getByRole('button', { name: 'Digitar o código' }).click();
  await convidado.getByLabel('Código da sala').fill(link.slice(3));
  await convidado.getByRole('button', { name: 'Entrar', exact: true }).click();
  await bia.click();
  await expect(page.getByLabel('Bia: Conectado')).toBeVisible();

  // A saída continua valendo se o convidado fechar a página antes de o host voltar.
  const enderecoHost = page.url();
  await page.goto('about:blank');
  await expect(convidado.getByRole('alert').filter({ hasText: 'Aguardando o host' })).toBeVisible();
  await sair.click();
  await convidado.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(convidado.getByRole('heading', { name: 'Você saiu da sala' })).toBeVisible();
  await convidado.goto('about:blank');
  await page.goto(enderecoHost);
  await expect(page.getByLabel('Bia: Sem aparelho')).toBeVisible();
  await convidado.goto(link);
  await expect(bia).toBeVisible();
});

test('código inválido no link pede para digitar de novo', async ({ page }) => {
  await page.goto('/s/abc');
  await expect(page.getByText('Código inválido')).toBeVisible();
  await expect(async () => {
    const digitar = page.getByRole('button', { name: 'Digitar o código' });
    if (await digitar.isVisible()) await digitar.click();
    await expect(page.getByLabel('Código da sala')).toBeVisible({ timeout: 2000 });
  }).toPass();
});

for (const entrada of ['link', 'codigo'] as const) {
  test(`RF-14.4: sair e ir à tela inicial (${entrada})`, async ({ page, newContext, baseURL }) => {
    await openHome(page);
    await createSession(page, 'Online', ['Ana', 'Bia', 'Caio']);
    await openMenuTab(page, 'Sessão');
    await page.getByRole('button', { name: 'Sala online', exact: true }).click();
    await page.getByRole('radio', { name: 'Ana', exact: true }).click();
    await page.getByRole('button', { name: 'Abrir sala' }).click();
    const codigoTexto = visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/);
    await expect(codigoTexto).toBeVisible();
    const codigo = (await codigoTexto.textContent())!;

    const outro = await newContext({ baseURL, viewport: { width: 320, height: 740 } });
    const convidado = await outro.newPage();
    if (entrada === 'link') {
      await convidado.goto(`/s/${codigo}`);
    } else {
      await convidado.goto('/s');
      await expect(async () => {
        await convidado.getByLabel('Código da sala').fill(codigo);
        await expect(convidado.getByRole('button', { name: 'Entrar' })).toBeEnabled();
      }).toPass();
      await convidado.getByRole('button', { name: 'Entrar', exact: true }).click();
    }
    await convidado.getByRole('button', { name: 'Bia', exact: true }).click();
    await expect(convidado.getByText('Aguardando o host', { exact: true })).toBeVisible();

    // O mesmo diálogo de saída funciona durante um jogo.
    await page.goBack();
    await openMenuTab(page, 'Jogar');
    await page.getByRole('button', { name: ONLINE, exact: true }).click();
    await page.getByRole('radio', { name: 'Ordem Secreta', exact: true }).click();
    await page.getByRole('textbox', { name: 'Tema' }).fill('Sons da cidade');
    await page.getByRole('button', { name: 'Começar Ordem Secreta' }).click();
    const segredo = convidado.getByRole('button', { name: 'Segure para ver seu número' });
    await expect(segredo).toBeVisible();

    const sair = convidado.getByRole('button', { name: 'Sair da sala', exact: true });
    await sair.click();
    await expect(
      visibleText(
        convidado,
        'Para entrar de novo, você vai precisar abrir o link da sala, ler o QR code ou digitar o código.',
      ),
    ).toBeVisible();
    await convidado.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(segredo).toBeVisible();
    await sair.click();
    await convidado.getByRole('button', { name: 'Sair', exact: true }).click();
    await expect(convidado.getByRole('heading', { name: 'Você saiu da sala' })).toBeVisible();

    const digitar = convidado.getByRole('button', { name: 'Digitar o código', exact: true });
    const inicial = convidado.getByRole('button', { name: 'Ir para a tela inicial', exact: true });
    for (const [botao, label] of [
      [digitar, 'Digitar o código'],
      [inicial, 'Ir para a tela inicial'],
    ] as const) {
      await expect(botao).toBeInViewport({ ratio: 1 });
      const box = (await botao.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(320);
      const texto = await botao.getByText(label, { exact: true }).boundingBox();
      expect(texto).not.toBeNull();
      expect(texto!.x).toBeGreaterThanOrEqual(box.x);
      expect(texto!.x + texto!.width).toBeLessThanOrEqual(box.x + box.width + 1);
    }
    expect((await digitar.boundingBox())!.y).toBeLessThan((await inicial.boundingBox())!.y);
    await inicial.click();
    await expect(convidado).toHaveURL(new URL('/', baseURL).href);
    await expect(convidado.getByText('Nova sessão', { exact: true })).toBeVisible();
    await convidado.goBack();
    await expect(convidado).not.toHaveURL(new RegExp('/s/' + codigo));
    await expect(convidado.getByText('Você saiu da sala', { exact: true })).toHaveCount(0);
  });
}
