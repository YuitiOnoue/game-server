import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, visibleText } from './helpers';

const PLAYERS = ['Ana', 'Bruno', 'Carla', 'Davi'];

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

/** Arrasta a alça "Deslize para revelar" até o fim do trilho (IMP-02.2). */
async function swipe(page: Page, distance = 1) {
  const handle = page.getByTestId('swipe-handle').filter({ visible: true });
  const track = page.getByTestId('swipe-track').filter({ visible: true });
  const h = (await handle.boundingBox())!;
  const t = (await track.boundingBox())!;
  const y = h.y + h.height / 2;
  await page.mouse.move(h.x + h.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 + (t.width - h.width) * distance, y, { steps: 10 });
  await page.mouse.up();
}

async function openImpostor(page: Page) {
  await button(page, 'Impostor').click();
  await expect(visibleText(page, 'Como funciona')).toBeVisible();
}

async function expectPassTo(page: Page, name: string) {
  await expect(visibleText(page, 'Passe o celular para')).toBeVisible();
  await expect(page.getByRole('heading', { name, exact: true }).filter({ visible: true })).toBeVisible();
}

test.describe('Impostor (IMP-01, IMP-02)', () => {
  test.beforeEach(async ({ page }) => {
    await openHome(page);
    await createSession(page, 'Noite', PLAYERS);
  });

  test('configura, mestre escreve a palavra e cada um vê seu papel', async ({ page }) => {
    await openImpostor(page);
    await button(page, 'Nova partida').click();

    // IMP-01: sem mestre não dá para continuar.
    await expect(visibleText(page, 'Escolha quem vai ser o mestre.')).toBeVisible();
    await expect(button(page, 'Continuar')).toBeDisabled();
    await page.getByRole('radio', { name: 'Ana' }).click();
    await expect(button(page, 'Continuar')).toBeEnabled();
    await button(page, 'Continuar').click();

    // IMP-03.4: o mestre desliza e escreve palavra e dica.
    await expectPassTo(page, 'Ana');
    await expect(page.getByLabel('Palavra secreta')).toHaveCount(0);
    // Um arraste curto não revela (IMP-09.1).
    await swipe(page, 0.3);
    await expect(page.getByLabel('Palavra secreta')).toHaveCount(0);
    await swipe(page);
    await page.getByRole('textbox', { name: 'Palavra secreta' }).fill('Praia');
    await button(page, 'Confirmar').click();
    await expect(visibleText(page, 'Escreva a dica para o impostor.')).toBeVisible();
    await page.getByRole('textbox', { name: 'Dica' }).fill('Verão');
    await button(page, 'Confirmar').click();

    // IMP-02.2: Bruno, Carla e Davi, nessa ordem; o mestre não joga.
    let impostors = 0;
    for (const name of ['Bruno', 'Carla', 'Davi']) {
      await expectPassTo(page, name);
      await expect(visibleText(page, 'Praia')).toHaveCount(0);
      await swipe(page);
      await expect(visibleText(page, /^(A palavra secreta é|Você é o impostor)$/)).toBeVisible();
      const isImpostor = await visibleText(page, 'Você é o impostor').isVisible();
      if (isImpostor) {
        impostors++;
        await expect(page.getByLabel('Dica: Verão')).toBeVisible();
        await expect(visibleText(page, 'Praia')).toHaveCount(0);
      } else {
        await expect(page.getByLabel('Palavra secreta: Praia')).toBeVisible();
      }
      await button(page, 'Confirmar').click();
    }
    expect(impostors).toBe(1);

    await expect(visibleText(page, 'Todos já sabem seu papel')).toBeVisible();

    // A partida fica salva: o menu oferece continuar ou encerrar.
    await page.goBack();
    await expect(button(page, 'Continuar partida')).toBeVisible();
    await button(page, 'Encerrar partida').click();
    await button(page, 'Encerrar').click();
    await expect(button(page, 'Nova partida')).toBeVisible();

    // IMP-01.9: a configuração volta preenchida.
    await button(page, 'Nova partida').click();
    await expect(page.getByRole('radio', { name: 'Ana' })).toBeChecked();
  });

  test('sair da tela esconde a palavra (IMP-08.2, IMP-09.1)', async ({ page }) => {
    await openImpostor(page);
    await button(page, 'Nova partida').click();
    await page.getByRole('radio', { name: 'Davi' }).click();
    await page.getByRole('checkbox', { name: 'Impostor recebe a dica' }).click();
    await button(page, 'Continuar').click();
    await swipe(page);
    await page.getByRole('textbox', { name: 'Palavra secreta' }).fill('Praia');
    await button(page, 'Confirmar').click();

    await expectPassTo(page, 'Ana');
    await swipe(page);
    await expect(visibleText(page, /Praia|Você é o impostor/)).toBeVisible();

    // Voltar ao menu e continuar: de novo em "Passe o celular para Ana".
    await page.goBack();
    await button(page, 'Continuar partida').click();
    await expectPassTo(page, 'Ana');
    await expect(visibleText(page, /Praia|Você é o impostor/)).toHaveCount(0);
  });

  test('várias rodadas limita os impostores (IMP-01.2) e precisa de 3 jogadores (IMP-01.8)', async ({
    page,
  }) => {
    await openImpostor(page);
    await button(page, 'Nova partida').click();
    await page.getByRole('radio', { name: 'Várias rodadas' }).click();
    // 4 jogadores menos o mestre = 3 participantes: no máximo 1 impostor.
    await expect(page.getByLabel('Aumentar número de impostores')).toBeDisabled();
    await page.getByRole('radio', { name: 'Ana' }).click();
    await page.getByRole('radio', { name: 'Fechada' }).click();
    await expect(visibleText(page, 'Chega numa próxima versão do app.')).toBeVisible();
    await expect(button(page, 'Continuar')).toBeDisabled();
  });
});
