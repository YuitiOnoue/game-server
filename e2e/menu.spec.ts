import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';

test.describe('Menu da sessão em abas (RF-01.13)', () => {
  test('separa Jogar, Ferramentas e Sessão e abre o histórico de jogadas', async ({ page }) => {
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
    await expect(visibleText(page, 'Nova partida')).toHaveCount(0);

    // O histórico de jogadas (RF-06.11) também abre pelo menu.
    await visibleText(page, 'Histórico de jogadas').click();
    await expect(visibleText(page, 'Nenhuma jogada nesta sessão ainda.')).toBeVisible();
    await page.goBack();

    // A aba escolhida continua ao voltar.
    await expect(page.getByRole('tab', { name: 'Ferramentas', selected: true })).toBeVisible();

    await openMenuTab(page, 'Sessão');
    for (const label of ['Jogadores', 'Trocar sessão', 'Encerrar sessão']) {
      await expect(page.getByRole('button', { name: label, exact: true })).toBeVisible();
    }
  });

  test('a seta do topo pede confirmação antes de voltar para a tela inicial (RF-01.14)', async ({
    page,
  }) => {
    await openHome(page);
    await createSession(page, 'Domingo', ['Ana', 'Bruno']);

    await page.goBack();
    await expect(visibleText(page, 'Voltar para a tela inicial?')).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar' }).filter({ visible: true }).click();
    await expect(page.getByRole('tab', { name: 'Jogar' }).filter({ visible: true })).toBeVisible();

    await page.goBack();
    await page
      .getByRole('button', { name: 'Voltar', exact: true })
      .filter({ visible: true })
      .click();
    await expect(visibleText(page, 'Iniciar sessão')).toBeVisible();
  });
});
