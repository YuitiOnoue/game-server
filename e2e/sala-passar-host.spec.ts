import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, createSession, openHome, openMenuTab, visibleText } from './helpers';
import { entrarComoConvidado } from './sala-helpers';

/** Passar o host para o navegador de um convidado (RF-14.15). */

test.skip(
  ({ browserName }) => browserName === 'webkit',
  'O segundo navegador é um contexto efêmero, em que o WebKit recusa o banco (RF-15.13).',
);

const botao = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

/** Caio abre a sala e Ana entra em outro navegador. */
async function abrirSala(page: Page, convidado: Page): Promise<string> {
  await openHome(page);
  await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await botao(page, 'Sala online').click();
  await page.getByRole('radio', { name: 'Caio', exact: true }).click();
  await botao(page, 'Abrir sala').click();
  const codigoTexto = visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/);
  await expect(codigoTexto).toBeVisible();
  const codigo = (await codigoTexto.textContent()) as string;
  await expect(botao(page, 'Trocar anfitrião')).toHaveCount(0);

  await convidado.goto(`/s/${codigo}`);
  await botao(convidado, 'Ana').click();
  await expect(convidado.getByRole('heading', { name: 'Ana' })).toBeVisible();
  await expect(page.getByLabel('Ana: Conectado')).toBeVisible();
  return codigo;
}

async function convidarAna(page: Page) {
  await botao(page, 'Trocar anfitrião').click();
  await expect(page.getByRole('radio', { name: 'Ana', exact: true })).toBeChecked();
  await botao(page, 'Convidar').click();
}

test('host passa a sessão para um convidado e vira convidado; os outros continuam na sala', async ({
  page,
  newContext,
  baseURL,
}) => {
  const convidado = await (await newContext({ baseURL })).newPage();
  const codigo = await abrirSala(page, convidado);
  const [bia] = await entrarComoConvidado(codigo, 'b'.repeat(32));
  const lista = (await bia.proxima()) as { dados: { jogadores: { id: number; name: string }[] } };
  const idBia = lista.dados.jogadores.find((j) => j.name === 'Bia')!.id;
  await bia.enviar({ t: 'enviar', dados: { acao: 'sou', jogador: idBia } });
  await expect(page.getByLabel('Bia: Conectado')).toBeVisible();

  // Recusar deixa tudo como estava.
  await botao(page, 'Trocar anfitrião').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await botao(page, 'Convidar').click();
  await expect(visibleText(page, 'Esperando Ana aceitar o convite.')).toBeVisible();
  await botao(convidado, 'Recusar').click();
  await expect(
    visibleText(page, 'O convidado recusou. Você continua como anfitrião.'),
  ).toBeVisible();
  await expect(convidado.getByRole('heading', { name: 'Ana' })).toBeVisible();

  await botao(page, 'Trocar anfitrião').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await botao(page, 'Convidar').click();
  await botao(convidado, 'Aceitar').click();

  // A mesma sala, agora no navegador de Ana, que cai no menu da sessão.
  await expect(convidado.getByRole('tab', { name: 'Sessão', exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await openMenuTab(convidado, 'Sessão');
  await botao(convidado, `Sala online (${codigo})`).click();
  await expect(convidado.getByLabel('Ana: Você (anfitrião)')).toBeVisible({ timeout: 30_000 });
  await expect(visibleText(convidado, new RegExp(`^${codigo}$`))).toBeVisible();
  await expect(convidado.getByLabel('Bia: Conectado')).toBeVisible();
  // Caio entra como ele mesmo, sem escolher o nome.
  await expect(page.getByRole('heading', { name: 'Caio' })).toBeVisible();
  await expect(convidado.getByLabel('Caio: Conectado')).toBeVisible();

  // O novo host recarrega e continua com a sala e a sessão salvas (RF-14.9).
  await convidado.reload();
  await expect(convidado.getByLabel('Ana: Você (anfitrião)')).toBeVisible({ timeout: 30_000 });
  await expect(visibleText(convidado, 'Sala aberta.')).toBeVisible();
  await expect(convidado.getByLabel('Caio: Conectado')).toBeVisible();
  await openHome(convidado);
  await botao(convidado, 'Retomar sessão').click();
  await expect(visibleText(convidado, /Noite/)).toBeVisible();

  // A sessão continua no aparelho antigo, como cópia.
  await openHome(page);
  await botao(page, 'Retomar sessão').click();
  await expect(visibleText(page, /Noite/)).toBeVisible();
  bia.fechar();
});

test('com partida em andamento, o host não passa (RF-14.15)', async ({
  page,
  newContext,
  baseURL,
}) => {
  const convidado = await (await newContext({ baseURL })).newPage();
  await abrirSala(page, convidado);
  await convidarAna(page);
  await expect(botao(convidado, 'Aceitar')).toBeVisible();
  await botao(page, 'Cancelar convite').click();
  await expect(convidado.getByRole('heading', { name: 'Ana' })).toBeVisible();

  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await botao(page, OFFLINE).click();
  await botao(page, 'Começar partida').click();
  await expect(botao(page, 'Passar a vez')).toBeVisible();
  await page.goBack();
  await openMenuTab(page, 'Sessão');
  await page
    .getByRole('button', { name: /^Sala online/ })
    .filter({ visible: true })
    .click();
  await expect(botao(page, 'Trocar anfitrião')).toBeDisabled();
  await expect(visibleText(page, 'Encerre a partida para trocar de anfitrião.')).toBeVisible();
});
