import { expect, test } from './fixtures';

import { createSession, openHome, openMenuTab, visibleText } from './helpers';

/**
 * Convidado do modo online pelo navegador (RF-14.3, RF-14.4, RF-14.9, RF-14.10, RF-14.14): o
 * host abre a sala na prévia e o convidado entra em outro navegador, contra a sala local.
 */
test.skip(({ browserName }) => browserName !== 'chromium', 'Só no Chrome, como a sala.');

test('convidado entra pelo link, escolhe o nome, volta ao recarregar e vê a sala fechar', async ({
  page,
  browser,
  baseURL,
}) => {
  await openHome(page);
  await createSession(page, 'Online', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await page.getByRole('button', { name: 'Sala online', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Abrir sala' })).toBeDisabled();
  await page.getByRole('radio', { name: 'Caio', exact: true }).click();
  await page.getByRole('button', { name: 'Abrir sala' }).click();
  const codigoTexto = visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/);
  await expect(codigoTexto).toBeVisible();
  const codigo = (await codigoTexto.textContent()) as string;

  const outro = await browser.newContext({ baseURL, colorScheme: 'light' });
  const convidado = await outro.newPage();
  const erros: string[] = [];
  convidado.on('pageerror', (e) => erros.push(e.message));

  // Entra digitando o código (sem o QR code).
  await convidado.goto('/s');
  // A prévia monta a página de novo logo depois de abrir: repete até o campo responder.
  await expect(async () => {
    await convidado.getByLabel('Código da sala').fill(codigo.toLowerCase());
    await expect(convidado.getByRole('button', { name: 'Entrar' })).toBeEnabled({ timeout: 1000 });
  }).toPass();
  await convidado.getByRole('button', { name: 'Entrar' }).click();
  await expect(convidado.getByText('Quem é você?')).toBeVisible();
  const ana = convidado.getByRole('button', { name: 'Ana', exact: true });
  await expect(ana.getByTestId('player-color-mark')).toHaveCSS(
    'background-color',
    'rgb(37, 125, 224)',
  );
  await ana.click();
  await expect(
    convidado.getByRole('heading', { name: 'Ana' }).getByTestId('inline-player-color-mark'),
  ).toHaveCSS('color', 'rgb(37, 125, 224)');
  await expect(convidado.getByRole('heading', { name: 'Ana' })).toBeVisible();
  await expect(page.getByLabel('Ana: Conectado')).toBeVisible();

  // Recarregar volta como Ana, sem escolher de novo (RF-14.9).
  await convidado.reload();
  await expect(convidado.getByRole('heading', { name: 'Ana' })).toBeVisible();
  await expect(convidado.getByText('Quem é você?')).toHaveCount(0);

  // "Não sou Ana" solta o nome.
  await convidado.getByRole('button', { name: 'Não sou Ana' }).click();
  await expect(convidado.getByText('Quem é você?')).toBeVisible();
  await expect(page.getByLabel('Ana: Sem aparelho')).toBeVisible();
  await convidado.getByRole('button', { name: 'Bia', exact: true }).click();
  await expect(page.getByLabel('Bia: Conectado')).toBeVisible();

  // O host desliga o aparelho (RF-14.4); o convidado pode entrar de novo.
  await page.getByLabel('Desligar o aparelho de Bia').click();
  await expect(convidado.getByText('Aparelho desligado')).toBeVisible();
  await convidado.getByRole('button', { name: 'Entrar de novo' }).click();
  await expect(convidado.getByText('Quem é você?')).toBeVisible();

  // O host fecha a sala (RF-14.10).
  await page.getByRole('button', { name: 'Fechar sala' }).click();
  await page.getByRole('button', { name: 'Fechar', exact: true }).filter({ visible: true }).click();
  await expect(convidado.getByText('Sala encerrada')).toBeVisible();

  // Código de uma sala que não existe mais.
  await convidado.goto(`/s/${codigo}`);
  await expect(convidado.getByText('Sala não encontrada')).toBeVisible();

  expect(erros).toEqual([]);
  await outro.close();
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
