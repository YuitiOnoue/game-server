import { expect, test } from './fixtures';

import { OFFLINE, createSession, openHome, openMenuTab, visibleText } from './helpers';
import { entrarComoConvidado } from './sala-helpers';

test.describe('Jogadores da sessão (RF-01.7)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Truco', ['Ana', 'Bruno']);
    await openMenuTab(page, 'Sessão');
    await page.getByText('Jogadores', { exact: true }).click();
    await expect(page.getByLabel('Nome do novo jogador')).toBeVisible();
  });

  test('adiciona, renomeia, reordena e remove refletindo no menu', async ({ page }) => {
    const input = page.getByLabel('Nome do novo jogador');
    await input.fill('Carla');
    await input.press('Enter');
    await expect(visibleText(page, 'Jogadores (3)')).toBeVisible();

    await input.fill('ana');
    await input.press('Enter');
    await expect(visibleText(page, 'Já existe um jogador com esse nome.')).toBeVisible();
    await input.fill('');

    await page.getByRole('button', { name: 'Bruno', exact: true }).click();
    const edit = page.getByLabel('Editar nome de Bruno');
    await edit.fill('Beto');
    await edit.press('Enter');
    await page.getByLabel('Mover Carla para cima').click();
    await page.getByLabel('Remover Ana').click();
    await expect(visibleText(page, 'Jogadores (2)')).toBeVisible();

    await page.goBack();
    await openMenuTab(page, 'Jogar');
    const chips = visibleText(page, /^(Carla|Beto)$/);
    await expect(chips).toHaveText(['Carla', 'Beto']);
    await expect(visibleText(page, 'Jogadores (2)')).toBeVisible();
  });

  test('não permite remover o último jogador e esconde Sortear times em Jogar com um jogador', async ({
    page,
  }) => {
    await page.goBack();
    await openMenuTab(page, 'Jogar');
    const sort = page
      .getByRole('button', { name: 'Sortear times', exact: true })
      .filter({ visible: true });
    await expect(sort).toBeVisible();
    await openMenuTab(page, 'Sessão');
    await visibleText(page, 'Jogadores').click();
    await page.getByLabel('Remover Ana').click();
    await expect(page.getByLabel('Remover Bruno')).toBeDisabled();
    await expect(visibleText(page, 'A sessão precisa de pelo menos 1 jogador.')).toBeVisible();
    await page.goBack();
    await openMenuTab(page, 'Jogar');
    await expect(sort).toHaveCount(0);
  });
});

test('com partida em andamento, confirma antes de remover e devolve os pontos a quem volta (RF-01.7)', async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const input = page.getByLabel('Nome do novo jogador');
  const remove = async () => {
    await page.getByLabel('Remover Caio').click();
    await page
      .getByRole('alert', { name: 'Remover Caio?' })
      .getByRole('button', { name: 'Remover', exact: true })
      .click();
    await expect(visibleText(page, 'Jogadores (2)')).toBeVisible();
  };
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana', 'Bruno', 'Caio']);

  // Com a sala aberta, o celular do Caio está ligado a ele.
  await openMenuTab(page, 'Sessão');
  await button('Sala online').click();
  await page.getByRole('radio', { name: 'Ana', exact: true }).click();
  await button('Abrir sala').click();
  const code = visibleText(page, /^[2-9A-HJ-NP-Z]{5}$/);
  await expect(code).toBeVisible();
  const [guest] = await entrarComoConvidado((await code.textContent()) as string, 'c'.repeat(32));
  await guest.proxima();
  await guest.enviar({ t: 'enviar', dados: { acao: 'sou', jogador: 3 } });
  await expect(page.getByLabel('Caio: Conectado')).toBeVisible();
  await page.goBack();

  await openMenuTab(page, 'Jogar');
  await button(OFFLINE).click();
  await button('Começar partida').click();
  await page.getByLabel('Dar 1 ponto a Caio').click();
  await page.getByLabel('Dar 1 ponto a Caio').click();
  await expect(page.getByLabel(/^Pontos de Caio: 2/)).toBeVisible();
  await page.goBack();
  await openMenuTab(page, 'Sessão');
  await button('Jogadores').click();

  // Cancelar não muda nada.
  await page.getByLabel('Remover Caio').click();
  const dialog = page.getByRole('alert', { name: 'Remover Caio?' });
  await expect(dialog).toContainText(
    'Caio sai da partida em andamento. O celular de Caio é desconectado da sala.',
  );
  await dialog.getByRole('button', { name: 'Cancelar' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(visibleText(page, 'Jogadores (3)')).toBeVisible();

  await remove();
  await input.fill('caio');
  await input.press('Enter');
  const back = page.getByRole('alert', { name: 'Devolver os pontos de Caio?' });
  await expect(back).toContainText('Caio saiu da partida com 2 pontos.');
  await back.getByRole('button', { name: 'Devolver os pontos' }).click();
  await expect(visibleText(page, 'Jogadores (3)')).toBeVisible();
  await expect(input).toHaveValue('');
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button('Continuar partida').click();
  await expect(page.getByLabel(/^Pontos de Caio: 2/).filter({ visible: true })).toHaveCount(1);
  await expect(visibleText(page, /\(saiu\)/)).toHaveCount(0);

  // Entrar como novo: começa do zero e a linha de quem saiu continua no placar.
  await page.goBack();
  await openMenuTab(page, 'Sessão');
  await button('Jogadores').click();
  await remove();
  await input.fill('Caio');
  await input.press('Enter');
  await back.getByRole('button', { name: 'Entrar como novo' }).click();
  await expect(visibleText(page, 'Jogadores (3)')).toBeVisible();
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await button('Continuar partida').click();
  await expect(visibleText(page, 'Caio (saiu)')).toBeVisible();
  await expect(page.getByLabel(/^Pontos de Caio: 0/).filter({ visible: true })).toBeVisible();
});

test.describe('Ordenar jogadores (RF-01.12)', () => {
  const order = async (page: import('@playwright/test').Page) => {
    const labels = await page
      .getByLabel(/^Remover /)
      .filter({ visible: true })
      .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? ''));
    return labels.map((l) => l.replace('Remover ', ''));
  };
  const button = (page: import('@playwright/test').Page, name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true });

  test('ordena por nome, por cadastro e por colocação da última partida', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Mesa', ['Carla', 'Ana', 'Bruno']);

    // Partida: Bruno 2, Ana 1, Carla 0.
    await page.getByText('Partida offline').click();
    await button(page, 'Começar partida').click();
    await page.getByLabel('Dar 1 ponto a Bruno').click();
    await page.getByLabel('Dar 1 ponto a Bruno').click();
    await page.getByLabel('Dar 1 ponto a Ana').click();
    await button(page, 'Encerrar partida').click();
    await button(page, 'Encerrar').click();
    await button(page, 'Voltar ao menu').click();

    await openMenuTab(page, 'Sessão');
    await page.getByText('Jogadores', { exact: true }).click();
    await button(page, 'Ordenar').click();
    await button(page, 'Alfabética').click();
    await expect.poll(() => order(page)).toEqual(['Ana', 'Bruno', 'Carla']);
    await button(page, 'Por cadastro').click();
    await expect.poll(() => order(page)).toEqual(['Carla', 'Ana', 'Bruno']);
    await button(page, 'Por colocação').click();
    await expect.poll(() => order(page)).toEqual(['Bruno', 'Ana', 'Carla']);
    await button(page, 'Aleatória').click();
    await expect
      .poll(async () => [...(await order(page))].sort())
      .toEqual(['Ana', 'Bruno', 'Carla']);

    // A nova ordem aparece no menu.
    await button(page, 'Por colocação').click();
    await page.goBack();
    await openMenuTab(page, 'Jogar');
    await expect(visibleText(page, /^(Ana|Bruno|Carla)$/)).toHaveText(['Bruno', 'Ana', 'Carla']);
  });

  test('"Por colocação" fica desativado quando só há partida encerrada sem vencedor', async ({
    page,
  }) => {
    await openHome(page);
    await createSession(page, 'Mesa', ['Ana', 'Bruno']);
    await button(page, OFFLINE).click();
    await button(page, 'Começar partida').click();
    await button(page, 'Encerrar partida').click();
    await button(page, 'Encerrar sem vencedor').click();
    await button(page, 'Voltar ao menu').click();
    await openMenuTab(page, 'Sessão');
    await page.getByText('Jogadores', { exact: true }).click();
    await button(page, 'Ordenar').click();
    await expect(button(page, 'Por colocação')).toBeDisabled();
    await expect(visibleText(page, /depois que uma partida tiver colocação/)).toBeVisible();
  });
});
