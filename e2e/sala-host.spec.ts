import { expect, test } from './fixtures';

import { FECHAMENTO } from '../src/domain/online/protocolo';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';
import { entrarComoConvidado } from './sala-helpers';

/**
 * Sala online do host (RF-14.2, RF-14.4, RF-14.6, RF-14.10): o app abre a sala no `wrangler dev`
 * e o teste faz o papel do aparelho do convidado, direto por WebSocket.
 */
test.skip(({ browserName }) => browserName !== 'chromium', 'Só no Chrome, como a sala.');

test('host abre a sala, vê o convidado escolher o nome, desliga e fecha', async ({ page }) => {
  await openHome(page);
  await createSession(page, 'Online', ['Ana', 'Bia', 'Caio']);
  await openMenuTab(page, 'Sessão');
  await page.getByRole('button', { name: 'Sala online', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Abrir sala' })).toBeDisabled();
  await page.getByRole('radio', { name: 'Caio', exact: true }).click();
  // Simula uma resposta inválida da sala sem provocar erro de rede no console.
  await page.route('**/api/sala', (route) => route.fulfill({ status: 200, json: {} }), {
    times: 1,
  });
  await page.getByRole('button', { name: 'Abrir sala' }).click();
  await expect(visibleText(page, /Não deu para abrir a sala/)).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Caio', exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Abrir sala' }).click();

  const codigoTexto = visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/);
  await expect(codigoTexto).toBeVisible();
  const codigo = (await codigoTexto.textContent()) as string;
  await expect(visibleText(page, 'Sala aberta.')).toBeVisible();
  await expect(page.getByLabel('QR code para entrar na sala')).toBeVisible();
  await expect(visibleText(page, new RegExp(`/s/${codigo}$`))).toBeVisible();
  await expect(page.getByLabel('Ana: Sem aparelho')).toBeVisible();

  await expect(page.getByLabel('Caio: Você (host)')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Ana' })).toHaveCount(0);

  // O convidado entra e recebe a lista de nomes livres.
  const [convidado] = await entrarComoConvidado(codigo, 'c'.repeat(32));
  const escolher = (await convidado.proxima()) as {
    dados: { tela: string; jogadores: { id: number; name: string; cor: number }[] };
  };
  expect(escolher.dados.tela).toBe('escolher');
  expect(escolher.dados.jogadores.map((j) => j.name)).toEqual(['Ana', 'Bia']);
  expect(escolher.dados.jogadores.map((j) => j.cor)).toEqual([0, 1]);
  await expect(visibleText(page, '1 aparelho escolhendo o nome.')).toBeVisible();

  const ana = escolher.dados.jogadores[0];
  await convidado.enviar({ t: 'enviar', dados: { acao: 'sou', jogador: ana.id } });
  expect(await convidado.proxima()).toEqual({
    t: 'dados',
    dados: { tela: 'espera', nome: 'Ana', cor: ana.cor },
  });
  await expect(page.getByLabel('Ana: Conectado')).toBeVisible();

  // O botão do menu mostra o código com a sala aberta.
  await page.goBack();
  await expect(
    page.getByRole('button', { name: `Sala online (${codigo})` }).filter({ visible: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: `Sala online (${codigo})` })
    .filter({ visible: true })
    .click();

  // Desligar solta Ana e derruba o aparelho (RF-14.4).
  await page.getByLabel('Desligar o aparelho de Ana').click();
  expect(await convidado.fechou).toBe(FECHAMENTO.desligado);
  await expect(page.getByLabel('Ana: Sem aparelho')).toBeVisible();

  await page.reload();
  await expect(codigoTexto).toHaveText(codigo);
  await expect(page.getByLabel('Caio: Você (host)')).toBeVisible();
  await expect(visibleText(page, 'Sala aberta.')).toBeVisible();

  // Fechar a sala derruba quem estiver nela (RF-14.10).
  const [outro] = await entrarComoConvidado(codigo, 'd'.repeat(32));
  await page.getByRole('button', { name: 'Fechar sala' }).click();
  await page.getByRole('button', { name: 'Fechar', exact: true }).filter({ visible: true }).click();
  expect(await outro.fechou).toBe(FECHAMENTO.encerrada);
  await expect(page.getByRole('button', { name: 'Abrir sala' })).toBeVisible();
});
