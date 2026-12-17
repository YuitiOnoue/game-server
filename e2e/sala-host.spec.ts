import { expect, test } from './fixtures';

import { FECHAMENTO } from '../src/domain/online/protocolo';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';
import { entrarComoConvidado } from './sala-helpers';

/**
 * Sala online do host (RF-14.2, RF-14.4, RF-14.6, RF-14.10): o app abre a sala no `wrangler dev`
 * e o teste faz o papel do aparelho do convidado, direto por WebSocket.
 */
test.skip(({ browserName }) => browserName !== 'chromium', 'Só no Chrome, como a sala.');

test('host abre a sala, vê o convidado escolher ou digitar o nome, desliga e fecha', async ({
  page,
}) => {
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

  // RF-14.4: o convidado vê só os jogadores livres (sem o host) e pode digitar um nome novo.
  const livres = [
    { id: 1, name: 'Ana', cor: 0 },
    { id: 2, name: 'Bia', cor: 1 },
  ];
  const [convidado] = await entrarComoConvidado(codigo, 'c'.repeat(32));
  expect(await convidado.proxima()).toEqual({
    t: 'dados',
    dados: { tela: 'nome', jogadores: livres },
  });
  await expect(visibleText(page, '1 aparelho escolhendo o nome.')).toBeVisible();
  // Pedir para ser o host não liga o aparelho: a lista volta igual.
  await convidado.enviar({ t: 'enviar', dados: { acao: 'sou', jogador: 3 } });
  expect(await convidado.proxima()).toEqual({
    t: 'dados',
    dados: { tela: 'nome', jogadores: livres },
  });
  await convidado.enviar({ t: 'enviar', dados: { acao: 'entrar', nome: 'Davi' } });
  expect(await convidado.proxima()).toEqual({
    t: 'dados',
    dados: { tela: 'espera', nome: 'Davi', cor: 3 },
  });
  await expect(page.getByLabel('Davi: Conectado')).toBeVisible();
  await expect(page.getByLabel('Ana: Sem aparelho')).toBeVisible();

  // Outro aparelho escolhe Ana da lista; "Não sou" a solta de novo.
  const [segundo] = await entrarComoConvidado(codigo, 'e'.repeat(32));
  expect(await segundo.proxima()).toEqual({
    t: 'dados',
    dados: { tela: 'nome', jogadores: livres },
  });
  await segundo.enviar({ t: 'enviar', dados: { acao: 'sou', jogador: 1 } });
  expect(await segundo.proxima()).toEqual({
    t: 'dados',
    dados: { tela: 'espera', nome: 'Ana', cor: 0 },
  });
  await expect(page.getByLabel('Ana: Conectado')).toBeVisible();
  await segundo.enviar({ t: 'enviar', dados: { acao: 'nao-sou' } });
  expect(await segundo.proxima()).toEqual({
    t: 'dados',
    dados: { tela: 'nome', jogadores: livres },
  });
  await expect(page.getByLabel('Ana: Sem aparelho')).toBeVisible();

  // O botão do menu mostra o código com a sala aberta.
  await page.goBack();
  await expect(
    page.getByRole('button', { name: `Sala online (${codigo})` }).filter({ visible: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: `Sala online (${codigo})` })
    .filter({ visible: true })
    .click();

  // Desligar solta Davi e derruba o aparelho (RF-14.4).
  await page.getByLabel('Desligar o aparelho de Davi').click();
  expect(await convidado.fechou).toBe(FECHAMENTO.desligado);
  await expect(page.getByLabel('Davi: Sem aparelho')).toBeVisible();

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
