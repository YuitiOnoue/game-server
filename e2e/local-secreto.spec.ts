import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, visibleText } from './helpers';

const PLAYERS = ['Ana', 'Bruno', 'Carla', 'Davi'];

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

const radio = (page: Page, name: string) =>
  page.getByRole('radio', { name, exact: true }).filter({ visible: true });

/** Arrasta a alça "Deslize para revelar" até o fim do trilho (IMP-02.2). */
async function swipe(page: Page) {
  const handle = page.getByTestId('swipe-handle').filter({ visible: true });
  const track = page.getByTestId('swipe-track').filter({ visible: true });
  const h = (await handle.boundingBox())!;
  const t = (await track.boundingBox())!;
  const y = h.y + h.height / 2;
  await page.mouse.move(h.x + h.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 + (t.width - h.width), y, { steps: 10 });
  await page.mouse.up();
}

/** Passa o celular por todos e devolve o impostor (espião) e o lugar. */
async function distribute(page: Page): Promise<{ spy: string; place: string }> {
  let spy = '';
  let place = '';
  for (const name of PLAYERS) {
    await expect(
      page.getByRole('heading', { name, exact: true }).filter({ visible: true }),
    ).toBeVisible();
    await swipe(page);
    await expect(visibleText(page, /^(A palavra secreta é|Você é o impostor)$/)).toBeVisible();
    if (await visibleText(page, 'Você é o impostor').isVisible()) {
      spy = name;
      // LOC-09.2: sem dica.
      await expect(
        visibleText(page, 'Sem dica nesta partida. Ouça os outros e disfarce.'),
      ).toBeVisible();
    } else {
      const label = await page
        .getByLabel(/^Palavra secreta: /)
        .filter({ visible: true })
        .getAttribute('aria-label');
      place = label!.replace('Palavra secreta: ', '');
    }
    await button(page, 'Confirmar').click();
  }
  return { spy, place };
}

test.describe('Local secreto: atalho do Impostor (LOC-09, IMP-01.12)', () => {
  test('não aparece com menos de 4 jogadores', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Trio', ['Ana', 'Bruno', 'Carla']);
    await button(page, 'Nova partida').click();
    await expect(radio(page, 'Impostor')).toBeVisible();
    await expect(radio(page, 'Local secreto')).toHaveCount(0);
  });

  test('preenche o Impostor, mostra os lugares e o palpite é escolhido na lista', async ({
    page,
  }) => {
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
    await button(page, 'Nova partida').click();
    await radio(page, 'Local secreto').click();

    // LOC-09.2: configuração do Impostor já preenchida.
    await expect(radio(page, 'Dicionário')).toBeChecked();
    await expect(radio(page, 'Lugares')).toBeChecked();
    await expect(radio(page, 'Rodada única')).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Impostor recebe a dica' })).not.toBeChecked();
    await expect(
      page.getByRole('checkbox', { name: 'Mostrar as palavras possíveis na rodada' }),
    ).toBeChecked();
    await expect(visibleText(page, '8:00')).toBeVisible();
    await expect(
      visibleText(page, '30 de 30 palavras ainda não saíram nesta sessão.'),
    ).toBeVisible();
    await button(page, 'Começar Local secreto').click();

    const { spy, place } = await distribute(page);
    expect(spy).not.toBe('');

    // IMP-01.12: palavras possíveis na rodada.
    await button(page, 'Ver palavras possíveis').click();
    await expect(visibleText(page, 'Palavras possíveis (Lugares, 30)')).toBeVisible();
    await expect(visibleText(page, 'Corpo de bombeiros')).toBeVisible();
    await button(page, 'Esconder palavras possíveis').click();

    // Votação aberta: o espião é pego e escolhe um lugar errado na lista.
    await button(page, 'Encerrar rodada').click();
    await radio(page, spy).click();
    await button(page, 'Confirmar votação').click();
    await expect(visibleText(page, 'Era impostor!')).toBeVisible();
    const wrong = place === 'Padaria' ? 'Cinema' : 'Padaria';
    await expect(button(page, 'Confirmar palpite')).toBeDisabled();
    await radio(page, wrong).click();
    await button(page, 'Confirmar palpite').click();
    await expect(visibleText(page, 'Os inocentes venceram!')).toBeVisible();
    await expect(page.getByLabel(`Palavra: ${place}`).filter({ visible: true })).toBeVisible();

    // Desfazer e acertar o lugar.
    await button(page, 'Desfazer última marcação').click();
    await radio(page, place).click();
    await button(page, 'Confirmar palpite').click();
    await expect(visibleText(page, 'O impostor venceu!')).toBeVisible();
    await expect(visibleText(page, `${spy} (impostor) acertou a palavra`)).toBeVisible();
  });

  test('"Impostor vai adivinhar" na rodada usa a lista', async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
    await button(page, 'Nova partida').click();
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
