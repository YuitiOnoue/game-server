import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';

test.describe('Menu da sessão em abas (RF-01.13)', () => {
  test('separa Jogar, Ferramentas e Sessão, sem histórico de jogadas no menu', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Domingo', ['Ana', 'Bruno', 'Carla']);

    // Começa na aba Jogar, com jogadores e jogos.
    await expect(page.getByRole('tab', { name: 'Jogar', selected: true })).toBeVisible();
    await expect(visibleText(page, 'Jogadores (3)')).toBeVisible();
    await expect(visibleText(page, 'Nova partida')).toBeVisible();
    await expect(visibleText(page, 'Sortear times')).toBeVisible();
    // O Impostor fica dentro da Nova partida (IMP-01.8).
    await expect(visibleText(page, 'Impostor')).toHaveCount(0);
    await expect(visibleText(page, 'Dados e moeda')).toHaveCount(0);
    await expect(visibleText(page, 'Encerrar sessão')).toHaveCount(0);

    await openMenuTab(page, 'Ferramentas');
    await expect(page.getByRole('tab', { name: 'Ferramentas', selected: true })).toBeVisible();
    for (const label of ['Dados e moeda', 'Roleta', 'Timer', 'Contadores', 'Dedos na tela']) {
      await expect(visibleText(page, label)).toBeVisible();
    }
    // Presets e Dicionário ficam no fim da aba Ferramentas (RF-01.13).
    for (const label of ['Presets', 'Dicionário']) {
      await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible();
    }
    await expect(visibleText(page, 'Nova partida')).toHaveCount(0);

    // O histórico fica só no topo de Dados e moeda e da Roleta (RF-06.11).
    await expect(visibleText(page, 'Histórico de jogadas')).toHaveCount(0);

    // A aba escolhida continua ao voltar.
    await visibleText(page, 'Roleta').click();
    await expect(page).toHaveURL(/\/roleta(?:\?|$)/);
    await page.goBack();
    await expect(page.getByRole('tab', { name: 'Ferramentas', selected: true })).toBeVisible();

    await openMenuTab(page, 'Sessão');
    for (const label of ['Jogadores', 'Trocar sessão', 'Sair da sessão', 'Encerrar sessão']) {
      await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible();
    }
  });

  test('sem seta no topo: sai pelo "Sair da sessão" e o voltar pergunta (RF-01.14)', async ({
    page,
  }) => {
    await openHome(page);
    // A tela inicial não tem mais Presets nem Dicionário (RF-01.13).
    await expect(visibleText(page, 'Presets')).toHaveCount(0);
    await expect(visibleText(page, 'Dicionário')).toHaveCount(0);
    await createSession(page, 'Domingo', ['Ana', 'Bruno']);
    await expect(
      page.getByRole('button', { name: /voltar|back/i }).filter({ visible: true }),
    ).toHaveCount(0);

    // O voltar do celular (aqui, o do navegador) pergunta antes de sair.
    await page.goBack();
    await expect(visibleText(page, 'Sair da sessão?')).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).filter({ visible: true }).click();
    await expect(page.getByRole('tab', { name: 'Jogar' }).filter({ visible: true })).toBeVisible();

    await page.goBack();
    await page.getByRole('button', { name: 'Sair', exact: true }).filter({ visible: true }).click();
    await expect(visibleText(page, 'Nova sessão')).toBeVisible();

    // "Sair da sessão" vai direto, e a sessão continua aberta para retomar.
    await page.getByRole('button', { name: 'Retomar sessão' }).click();
    await page
      .getByRole('button', { name: /Domingo/ })
      .filter({ visible: true })
      .click();
    await openMenuTab(page, 'Sessão');
    await page
      .getByRole('button', { name: 'Sair da sessão', exact: true })
      .filter({ visible: true })
      .click();
    await expect(visibleText(page, 'Nova sessão')).toBeVisible();
    await expect(visibleText(page, 'Sair da sessão?')).toHaveCount(0);
  });

  test('dois toques seguidos na seta voltam só uma tela (RF-01.14)', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Domingo', ['Ana', 'Bruno']);
    await openMenuTab(page, 'Ferramentas');
    await page.getByRole('button', { name: 'Dados e moeda' }).click();
    await expect(visibleText(page, 'Escolha os dados com + e −.')).toBeVisible();

    // Os dois toques chegam antes de a tela sair, como num celular lento.
    await page
      .getByLabel(/back$/i)
      .filter({ visible: true })
      .evaluate((arrow: HTMLElement) => {
        arrow.click();
        arrow.click();
      });
    await expect(
      page.getByRole('tab', { name: 'Ferramentas' }).filter({ visible: true }),
    ).toBeVisible();
    // Um segundo voltar indevido levaria à tela inicial logo em seguida.
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/sessao\/\d+$/);
    await expect(visibleText(page, 'Nova sessão')).toHaveCount(0);
  });
});

test('jogos que pedem mais jogadores aparecem desabilitados, com quantos faltam (RF-10.13)', async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const radio = (name: string) =>
    page.getByRole('radio', { name, exact: true }).filter({ visible: true });
  await openHome(page);
  await createSession(page, 'Dupla', ['Ana', 'Bruno']);
  await expect(button('Stop')).toBeEnabled();
  await expect(button('Palavra proibida. Precisa de 4 jogadores. Faltam 2.')).toBeDisabled();
  await expect(visibleText(page, 'Precisa de 4 jogadores. Faltam 2.')).toHaveCount(1);

  await button('Nova partida').click();
  await expect(radio('Fodinha')).toBeEnabled();
  await expect(radio('Impostor. Precisa de 3 jogadores. Falta 1.')).toBeDisabled();
  await page.goBack();

  // Com jogadores suficientes, o jogo fica liberado.
  await openMenuTab(page, 'Sessão');
  await button('Jogadores').click();
  const input = page.getByLabel('Nome do novo jogador');
  for (const name of ['Carla', 'Davi']) {
    await input.fill(name);
    await input.press('Enter');
    await expect(input).toHaveValue('');
  }
  await page.goBack();
  await openMenuTab(page, 'Jogar');
  await expect(button('Palavra proibida')).toBeEnabled();
  await expect(visibleText(page, /^Precisa de/)).toHaveCount(0);
  await button('Nova partida').click();
  await radio('Impostor').click();
  await expect(radio('Impostor')).toBeChecked();
});
