import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, createSession, openHome, visibleText, undoMove } from './helpers';

import { seeSharedRole, swipe } from './swipe';

const PLAYERS = ['Ana', 'Bruno', 'Carla', 'Davi'];

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

const radio = (page: Page, name: string) =>
  page.getByRole('radio', { name, exact: true }).filter({ visible: true });

/** Passa o celular por todos e devolve o impostor (espião) e o lugar. */
async function distribute(page: Page): Promise<{ spy: string; place: string }> {
  let spy = '';
  let place = '';
  for (const name of PLAYERS) {
    await expect(
      page.getByRole('heading', { name, exact: true }).filter({ visible: true }),
    ).toBeVisible();
    // LOC-09.2: sem dica.
    const word = await seeSharedRole(page, { hint: null });
    if (word === null) spy = name;
    else place = word;
  }
  return { spy, place };
}

test.describe('Local secreto: preset do Impostor (LOC-09, IMP-01.12)', () => {
  test('fica desabilitado com menos de 4 jogadores', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Trio', ['Ana', 'Bruno', 'Carla']);
    await button(page, OFFLINE).click();
    await expect(radio(page, 'Impostor')).toBeVisible();
    await expect(radio(page, 'Local secreto. Precisa de 4 jogadores. Falta 1.')).toBeDisabled();
  });

  test('preenche o Impostor, mostra os lugares e o palpite é escolhido na lista', async ({
    page,
  }) => {
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
    await button(page, OFFLINE).click();
    await radio(page, 'Local secreto').click();

    // LOC-09.2: configuração do Impostor já preenchida.
    await expect(radio(page, 'Dicionário')).toBeChecked();
    await expect(radio(page, 'Lugares')).toBeChecked();
    await expect(radio(page, 'Dinâmica')).toBeChecked();
    await expect(radio(page, 'Fechada')).toBeChecked();
    await expect(button(page, 'Salvar no preset')).toHaveCount(0);
    await radio(page, 'Aberta').click();
    await expect(radio(page, 'Aberta')).toBeChecked();
    await radio(page, 'Fechada').click();
    await expect(button(page, 'Salvar no preset')).toHaveCount(0);
    await expect(page.getByRole('checkbox', { name: 'Impostor recebe a dica' })).not.toBeChecked();
    await expect(
      page.getByRole('checkbox', { name: 'Mostrar as palavras possíveis na rodada' }),
    ).toBeChecked();
    await expect(visibleText(page, '8:00')).toBeVisible();
    await expect(visibleText(page, 'Restam 100 de 100 nesta sessão.')).toBeVisible();
    await button(page, 'Começar Local secreto').click();

    const { spy, place } = await distribute(page);
    expect(spy).not.toBe('');

    // IMP-01.12: palavras possíveis na rodada.
    await button(page, 'Ver palavras possíveis').click();
    await expect(visibleText(page, 'Palavras possíveis (Lugares, 100)')).toBeVisible();
    await expect(visibleText(page, 'Corpo de bombeiros')).toBeVisible();
    await button(page, 'Esconder palavras possíveis').click();

    // Votação fechada: cada jogador vota em segredo no passa e repassa.
    await button(page, 'Fechar rodada').click();
    const innocent = PLAYERS.find((name) => name !== spy)!;
    for (const name of PLAYERS) {
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
      await swipe(page);
      await expect(radio(page, name)).toHaveCount(0);
      await radio(page, name === spy ? innocent : spy).click();
      await button(page, 'Confirmar voto').click();
    }
    // O espião é pego e escolhe um lugar errado na lista.
    await expect(visibleText(page, 'Era impostor!')).toBeVisible();
    const wrong = place === 'Padaria' ? 'Cinema' : 'Padaria';
    await expect(button(page, 'Confirmar palpite')).toBeDisabled();
    await radio(page, wrong).click();
    await button(page, 'Confirmar palpite').click();
    await expect(visibleText(page, 'Os inocentes venceram!')).toBeVisible();
    await expect(page.getByLabel(`Palavra: ${place}`).filter({ visible: true })).toBeVisible();

    // Desfazer e acertar o lugar.
    await undoMove(page, 'Desfazer resposta do palpite');
    await radio(page, place).click();
    await button(page, 'Confirmar palpite').click();
    await expect(visibleText(page, 'O impostor venceu!')).toBeVisible();
    await expect(visibleText(page, `${spy} (impostor) acertou a palavra`)).toBeVisible();

    // IMP-01.13: repete a configuração do preset.
    await button(page, 'Jogar de novo').click();
    await expect(radio(page, 'Lugares')).toBeChecked();
    await expect(radio(page, 'Fechada')).toBeChecked();
    await button(page, 'Começar Impostor').click();
    await expect(visibleText(page, 'Deslize para confirmar')).toBeVisible();
  });

  test('"Impostor vai adivinhar" na rodada usa a lista', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
    await button(page, OFFLINE).click();
    await radio(page, 'Local secreto').click();
    await button(page, 'Começar Local secreto').click();
    const { spy, place } = await distribute(page);

    await button(page, 'Impostor vai adivinhar').click();
    await radio(page, spy).click();
    await button(page, 'Conferir').click();
    await expect(visibleText(page, 'Qual é a palavra? Escolha na lista.')).toBeVisible();
    await radio(page, place).click();
    await button(page, 'Confirmar palpite').click();
    await expect(visibleText(page, `${spy} (impostor) acertou a palavra`)).toBeVisible();
  });
});
