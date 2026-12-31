import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import {
  OFFLINE,
  createSession,
  openAppList,
  openHome,
  openMenuTab,
  openRules,
  visibleText,
} from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

test.describe('Presets (RF-10)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
  });

  test('cria, duplica e exclui um preset; os exemplos já vêm no app', async ({ page }) => {
    await createSession(page, 'Noite', ['Ana']);
    await openAppList(page, 'Presets');
    for (const name of ['Truco', 'Tranca', 'Copas', 'Mímica']) {
      await expect(button(page, name)).toBeVisible();
    }
    await expect(button(page, 'Partida livre')).toHaveCount(0);
    // LOC-09: o Local secreto é um preset de exemplo do Impostor.
    await expect(button(page, 'Local secreto. Impostor')).toBeVisible();

    await button(page, 'Novo preset').click();
    await page.getByLabel('Nome do jogo').fill('truco');
    await button(page, 'Criar preset').click();
    await expect(visibleText(page, 'Já existe um preset com esse nome.')).toBeVisible();

    await page.getByLabel('Nome do jogo').fill('Buraco');
    await openRules(page);
    await page.getByRole('checkbox', { name: 'Permitir pontuação negativa' }).click();
    const adjust = page.getByRole('checkbox', { name: 'Alterar pontuação ao fechar rodada' });
    await adjust.click();
    await page.getByRole('checkbox', { name: 'Roleta' }).click();
    await page.getByLabel('Aumentar peso de pontos').click();
    await button(page, 'Criar preset').click();
    await expect(button(page, 'Buraco')).toBeVisible();

    await button(page, 'Buraco').click();
    await openRules(page);
    await expect(adjust).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Roleta' })).toBeChecked();

    // Compartilhar por QR code (RF-10.7).
    await button(page, 'Compartilhar por QR code').click();
    await expect(page.getByLabel('QR code do preset Buraco')).toBeVisible();
    await page.goBack();
    await button(page, 'Duplicar').click();
    await expect(page.getByLabel('Nome do jogo').filter({ visible: true })).toHaveValue(
      'Buraco (2)',
    );
    await button(page, 'Excluir').click();
    await button(page, 'Excluir').last().click();
    await expect(button(page, 'Buraco (2)')).toHaveCount(0);
    await expect(button(page, 'Buraco')).toBeVisible();
  });

  test('a Mímica de exemplo já vem com o atalho Palavras (RF-10.6)', async ({ page }) => {
    await createSession(page, 'Noite', ['Ana', 'Bruno', 'Caio', 'Duda']);
    await button(page, OFFLINE).click();
    await page.getByRole('radio', { name: 'Mímica', exact: true }).click();
    await expect(visibleText(page, 'Atalhos: Palavras')).toBeVisible();
    await openRules(page);
    await expect(page.getByRole('checkbox', { name: 'Palavras', exact: true })).toBeChecked();
  });

  test('partida a partir de um preset, com atalho e ajustes (RF-10.4, RF-10.5)', async ({
    page,
  }) => {
    await createSession(page, 'Noite', ['Ana', 'Bruno']);
    await page.getByText('Partida offline').click();
    await page.getByRole('radio', { name: 'Copas' }).click();
    await expect(page.getByLabel('Nome do jogo')).toHaveValue('Copas');
    await openRules(page);
    await page.getByRole('checkbox', { name: 'Dados e moeda' }).click();
    await button(page, 'Começar partida').click();

    // Atalho de dados ligado só nesta partida.
    await button(page, 'Dados e moeda').click();
    await expect(button(page, 'Jogar')).toBeVisible();
    await page.goBack();

    // Ajustes: liga o timer e salva também no preset.
    await button(page, 'Ajustes').click();
    await page.getByRole('checkbox', { name: 'Usar timer por turno' }).click();
    await page.getByRole('checkbox', { name: 'Salvar também no preset Copas' }).click();
    await button(page, 'Salvar').click();
    await expect(page.getByLabel('Vez de Ana')).toBeVisible();
    await expect(page.getByLabel(/^Tempo restante:/).filter({ visible: true })).toBeVisible();
  });

  test('a Campainha escolhida na Nova partida abre pelo atalho e fica salva no preset (RF-10.1)', async ({
    page,
  }) => {
    await createSession(page, 'Noite', ['Ana', 'Bruno']);
    await button(page, OFFLINE).click();
    const campainha = page.getByRole('checkbox', { name: 'Campainha', exact: true });
    const dados = page.getByRole('checkbox', { name: 'Dados e moeda', exact: true });
    await openRules(page);
    await expect(dados).toBeChecked();
    await expect(campainha).not.toBeChecked();
    await campainha.click();
    await button(page, 'Salvar como preset').click();
    await page.getByRole('textbox', { name: 'Nome do preset' }).fill('Duelo');
    await button(page, 'Criar preset').click();
    await expect(campainha).toBeChecked();

    await page.getByRole('radio', { name: 'Copas' }).click();
    await openRules(page);
    await expect(campainha).not.toBeChecked();
    await campainha.click();
    await button(page, 'Salvar no preset').click();
    await expect(button(page, 'Salvar no preset')).toHaveCount(0);
    await page.getByRole('radio', { name: 'Duelo' }).click();
    await openRules(page);
    await expect(campainha).toBeChecked();
    await page.getByRole('radio', { name: 'Copas' }).click();
    await openRules(page);
    await expect(campainha).toBeChecked();

    await button(page, 'Começar partida').click();
    await button(page, 'Campainha').click();
    await expect(button(page, 'Jogador 1')).toBeEnabled();
    await expect(button(page, 'Jogador 2')).toBeEnabled();
  });

  test('escolhe quais presets aparecem em Nova partida; Truco é sem turno (RF-10.8, RF-03.8)', async ({
    page,
  }) => {
    await createSession(page, 'Noite', ['Ana', 'Bruno']);
    await openAppList(page, 'Presets');
    await page.getByRole('checkbox', { name: 'Tranca' }).click();
    await expect(page.getByRole('checkbox', { name: 'Tranca' })).not.toBeChecked();
    // Continua na lista de presets.
    await expect(button(page, 'Tranca')).toBeVisible();
    await page.goBack();

    await openMenuTab(page, 'Jogar');
    await button(page, OFFLINE).click();
    await expect(page.getByRole('radio', { name: 'Tranca' })).toHaveCount(0);
    await page.getByRole('radio', { name: 'Truco' }).click();
    await expect(
      visibleText(page, 'Sem turno · placar por time · maior vence · até 12 pontos'),
    ).toBeVisible();
    await openRules(page);
    await expect(page.getByRole('radio', { name: 'Sem turno' })).toBeChecked();
  });

  test('preset do Impostor: cria na tela Presets e começa sem trocar a última configuração (RF-10.9)', async ({
    page,
  }) => {
    await createSession(page, 'Noite', ['Ana', 'Bruno', 'Carla']);
    await openAppList(page, 'Presets');
    await button(page, 'Novo preset').click();
    await page.getByRole('radio', { name: 'Impostor' }).click();
    await page.getByLabel('Nome do jogo').fill('Impostor relâmpago');
    // Sem mestre no preset: ele é escolhido ao começar.
    await page.getByRole('radio', { name: 'Mestre' }).click();
    await expect(visibleText(page, 'O mestre é escolhido ao começar a partida.')).toBeVisible();
    // Sem pesos do ranking no preset do Impostor.
    await expect(visibleText(page, 'Pesos do ranking')).toHaveCount(0);
    await page.getByRole('radio', { name: 'Escritas pelo grupo' }).click();
    await page.getByRole('checkbox', { name: 'Usar timer' }).click();
    await button(page, 'Criar preset').click();
    await expect(button(page, 'Impostor relâmpago. Impostor')).toBeVisible();

    // O tipo não muda depois de criado.
    await button(page, 'Impostor relâmpago. Impostor').click();
    await expect(page.getByRole('radio', { name: 'Partida livre' })).toHaveCount(0);
    await expect(page.getByRole('radio', { name: 'Escritas pelo grupo' })).toBeChecked();
    await page.goBack();
    await page.goBack();

    await openMenuTab(page, 'Jogar');
    await button(page, OFFLINE).click();
    // Com 3 jogadores: o preset sem lista está liberado; o Local secreto (com lista) pede 4.
    await expect(page.getByRole('radio', { name: 'Local secreto' })).toBeDisabled();
    await page.getByRole('radio', { name: 'Impostor relâmpago' }).click();
    await expect(page.getByRole('radio', { name: 'Escritas pelo grupo' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Usar timer' })).not.toBeChecked();
    await expect(button(page, 'Começar Impostor relâmpago')).toBeVisible();

    // O Impostor continua com a última configuração (aqui, a padrão).
    await page.getByRole('radio', { name: 'Impostor', exact: true }).click();
    await expect(page.getByRole('radio', { name: 'Dicionário' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Usar timer' })).toBeChecked();
  });

  test('salva a Partida livre como preset antes de começar (RF-10.10)', async ({ page }) => {
    await createSession(page, 'Noite', ['Ana', 'Bruno']);
    await page.getByText('Partida offline').click();
    await openRules(page);
    await page.getByRole('checkbox', { name: 'Roleta' }).click();
    const dialog = page.getByRole('alert', { name: 'Salvar como preset', exact: true });
    const draft = dialog.getByRole('textbox', { name: 'Nome do preset' });
    await button(page, 'Salvar como preset').click();
    await button(page, 'Criar preset').click();
    await expect(visibleText(page, 'Escreva o nome do jogo para salvar o preset.')).toBeVisible();
    await draft.fill('Copas');
    await button(page, 'Criar preset').click();
    await expect(visibleText(page, 'Já existe um preset com esse nome.')).toBeVisible();
    await draft.fill('Descartado');
    await button(page, 'Cancelar').click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('radio', { name: 'Descartado' })).toHaveCount(0);
    await expect(page.getByLabel('Nome do jogo')).toHaveValue('');
    await expect(page.getByRole('checkbox', { name: 'Roleta' })).toBeChecked();

    await page.getByLabel('Nome do jogo').fill('Minha partida');
    await button(page, 'Salvar como preset').click();
    await expect(draft).toHaveValue('Minha partida');
    await draft.fill('Uno');
    await button(page, 'Criar preset').click();
    await expect(dialog).toBeHidden();
    await expect(page.getByLabel('Nome do jogo')).toHaveValue('Uno');
    await expect(
      visibleText(page, 'Preset "Uno" salvo. Ele fica em Presets, na aba Ferramentas.'),
    ).toBeVisible();
    await expect(page.getByRole('radio', { name: 'Uno' })).toBeChecked();
    await expect(button(page, 'Salvar como preset')).toHaveCount(0);
    await button(page, 'Começar partida').click();
    await expect(button(page, 'Roleta')).toBeVisible();
  });

  test('Partida livre continua disponível com todos os outros jogos ocultos (RF-10.8)', async ({
    page,
  }) => {
    await createSession(page, 'Noite', ['Ana', 'Bruno', 'Carla', 'Davi']);
    await openAppList(page, 'Presets');
    await expect(page.getByRole('checkbox', { name: 'Impostor', exact: true })).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'Partida livre', exact: true })).toHaveCount(0);
    for (const checkbox of await page.getByRole('checkbox').all()) {
      if (await checkbox.isChecked()) await checkbox.click();
      await expect(checkbox).not.toBeChecked();
    }
    await openHome(page);
    await createSession(page, 'Outra', ['Ana', 'Bruno', 'Carla', 'Davi']);
    await button(page, OFFLINE).click();
    const games = page.getByRole('radiogroup', { name: 'Jogo', exact: true });
    await expect(games.getByRole('radio')).toHaveCount(1);
    await expect(games.getByRole('radio', { name: 'Partida livre' })).toBeChecked();
    await button(page, 'Começar partida').click();
    await expect(button(page, 'Encerrar partida')).toBeVisible();
  });

  test('mostra Local secreto sem Impostor, após reabrir (RF-10.8)', async ({ page }) => {
    await createSession(page, 'Noite', ['Ana', 'Bruno', 'Carla', 'Davi']);
    await openAppList(page, 'Presets');
    for (const name of ['Truco', 'Tranca', 'Copas', 'Mímica', 'Impostor', 'Fodinha']) {
      const checkbox = page.getByRole('checkbox', { name, exact: true });
      await checkbox.click();
      await expect(checkbox).not.toBeChecked();
    }
    await page.goBack();
    await openHome(page);
    await createSession(page, 'Outra', ['Ana', 'Bruno', 'Carla', 'Davi']);
    await button(page, OFFLINE).click();
    await expect(page.getByRole('radio', { name: 'Partida livre' })).toBeChecked();
    await page.getByRole('radio', { name: 'Local secreto' }).click();
    await expect(page.getByRole('radio', { name: 'Impostor', exact: true })).toHaveCount(0);
    await expect(button(page, 'Começar Local secreto')).toBeVisible();
  });

  test('cria e edita preset da Fodinha, oculta e restaura com a configuração (RF-10.12)', async ({
    page,
  }) => {
    await createSession(page, 'Noite', ['Ana', 'Bruno']);
    await openAppList(page, 'Presets');
    await button(page, 'Novo preset').click();
    await page.getByRole('radio', { name: 'Fodinha' }).click();
    await page.getByLabel('Nome do jogo').fill('Vida extra');
    await button(page, 'Aumentar vidas iniciais').click();
    await button(page, 'Criar preset').click();
    await button(page, 'Vida extra. Fodinha').click();
    await page.getByRole('radio', { name: 'Manual' }).click();
    await button(page, 'Salvar').click();
    const checkbox = page.getByRole('checkbox', { name: 'Vida extra' });
    await checkbox.click();
    await expect(checkbox).not.toBeChecked();
    await page.goBack();
    await openMenuTab(page, 'Jogar');
    await button(page, OFFLINE).click();
    await expect(page.getByRole('radio', { name: 'Fodinha', exact: true })).toBeVisible();
    const option = page.getByRole('radio', { name: 'Vida extra' });
    await expect(option).toHaveCount(0);
    await page.goBack();
    await openAppList(page, 'Presets');
    await checkbox.click();
    await expect(checkbox).toBeChecked();
    await page.goBack();
    await openMenuTab(page, 'Jogar');
    await button(page, OFFLINE).click();
    await option.click();
    await expect(page.getByRole('radio', { name: 'Manual' })).toBeChecked();
    await expect(page.getByLabel('vidas iniciais: 6', { exact: true })).toBeVisible();
    await button(page, 'Aumentar vidas iniciais').click();
    await button(page, 'Salvar no preset').click();
    await expect(button(page, 'Salvar no preset')).toHaveCount(0);
    await page.getByRole('radio', { name: 'Fodinha', exact: true }).click();
    await option.click();
    await button(page, 'Começar Vida extra').click();
    await expect(page.getByLabel('vidas de Ana: 7', { exact: true })).toBeVisible();
    await button(page, 'Fechar rodada').click();
    await expect(page.getByLabel('Rodada 2', { exact: true })).toBeVisible();
  });

  test('salva no preset só o que mudou na Nova partida (RF-10.11)', async ({ page }) => {
    await createSession(page, 'Noite', ['Ana', 'Bruno', 'Carla', 'Davi']);
    await page.getByText('Partida offline').click();

    // Preset de placar: sem mudança, sem botão.
    await page.getByRole('radio', { name: 'Copas' }).click();
    await expect(button(page, 'Salvar no preset')).toHaveCount(0);
    await openRules(page);
    await page.getByRole('checkbox', { name: 'Roleta' }).click();
    await button(page, 'Salvar no preset').click();
    await expect(visibleText(page, 'Preset "Copas" atualizado.')).toBeVisible();
    await expect(button(page, 'Salvar no preset')).toHaveCount(0);
    // Voltar ao preset mostra a mudança salva.
    await page.getByRole('radio', { name: 'Truco' }).click();
    await page.getByRole('radio', { name: 'Copas' }).click();
    await openRules(page);
    await expect(page.getByRole('checkbox', { name: 'Roleta' })).toBeChecked();
    await expect(button(page, 'Salvar no preset')).toHaveCount(0);

    // Preset do Impostor: mudar o timer mostra o botão.
    await page.getByRole('radio', { name: 'Local secreto' }).click();
    await expect(button(page, 'Salvar no preset')).toHaveCount(0);
    await page.getByLabel('Diminuir duração do timer').click();
    await button(page, 'Salvar no preset').click();
    await expect(visibleText(page, 'Preset "Local secreto" atualizado.')).toBeVisible();
    await expect(button(page, 'Salvar no preset')).toHaveCount(0);
    await expect(visibleText(page, '7:30')).toBeVisible();
  });
});
