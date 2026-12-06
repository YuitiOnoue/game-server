import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, visibleText } from './helpers';

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true }).filter({ visible: true });
}

test.describe('Timer (RF-04)', () => {
  test.beforeEach(async ({ page }) => {
    // Relógio falso: o teste avança o tempo sem esperar.
    await page.clock.install();
    await openHome(page);
    await createSession(page, 'Noite', ['Ana', 'Bia']);
  });

  test('tempo por turno: inicia, pausa, zera e reinicia', async ({ page }) => {
    await button(page, 'Timer').click();
    await expect(page.getByLabel('Tempo restante: 1:00')).toBeVisible();
    await button(page, 'Diminuir duração').click();
    await expect(page.getByLabel('Tempo restante: 0:50')).toBeVisible();

    await button(page, 'Iniciar').click();
    await page.clock.fastForward(10_000);
    await expect(page.getByLabel('Tempo restante: 0:40')).toBeVisible();
    await button(page, 'Pausar').click();
    await page.clock.fastForward(10_000);
    await expect(page.getByLabel('Tempo restante: 0:40')).toBeVisible();
    await button(page, 'Retomar').click();
    await page.clock.fastForward(41_000);
    await expect(visibleText(page, 'Tempo esgotado!')).toBeVisible();
    await button(page, 'Reiniciar').click();
    await expect(page.getByLabel('Tempo restante: 0:50')).toBeVisible();
  });

  test('relógio de xadrez: passa a vez, desconta de quem joga e avisa quando acaba', async ({
    page,
  }) => {
    await button(page, 'Timer').click();
    await page.getByRole('radio', { name: 'Relógio de xadrez' }).click();
    for (let i = 0; i < 5; i++) await button(page, 'Diminuir duração').click();
    await expect(page.getByLabel('duração: 0:10')).toBeVisible();
    await button(page, 'Começar relógio').click();
    await expect(page.getByLabel('Vez de Ana')).toBeVisible();

    await button(page, 'Iniciar').click();
    await page.clock.fastForward(4_000);
    await expect(page.getByLabel('Ana: 0:06', { exact: true })).toBeVisible();
    await button(page, 'Próximo').click();
    await expect(page.getByLabel('Vez de Bia')).toBeVisible();
    await page.clock.fastForward(11_000);
    await expect(page.getByLabel('Bia: 0:00', { exact: true })).toBeVisible();
    await expect(visibleText(page, 'Tempo esgotado: Bia.')).toBeVisible();
    // Só avisa: a roda continua (RF-04.7).
    await button(page, 'Próximo').click();
    await expect(page.getByLabel('Vez de Ana')).toBeVisible();
    await expect(page.getByLabel('Ana: 0:06', { exact: true })).toBeVisible();

    // Ao sair e voltar, o relógio volta pausado de onde parou.
    await page.clock.fastForward(1_000);
    await page.goBack();
    await button(page, 'Timer').click();
    await expect(page.getByLabel('Ana: 0:05', { exact: true })).toBeVisible();
    await expect(button(page, 'Retomar')).toBeVisible();

    await button(page, 'Novo relógio').click();
    await button(page, 'Novo relógio').last().click();
    await expect(button(page, 'Começar relógio')).toBeVisible();
  });

  test('timer por turno na partida passa a vez sozinho (RF-04.6)', async ({ page }) => {
    await button(page, 'Nova partida').click();
    await page.getByRole('checkbox', { name: 'Usar timer por turno' }).click();
    for (let i = 0; i < 5; i++) await button(page, 'Diminuir tempo de cada turno').click();
    await page.getByRole('radio', { name: 'Avisar e passar a vez' }).click();
    await button(page, 'Começar partida').click();

    await expect(page.getByLabel('Vez de Ana')).toBeVisible();
    await expect(page.getByLabel('Tempo restante: 0:10')).toBeVisible();
    await page.clock.fastForward(11_000);
    await expect(visibleText(page, 'Passe o celular para')).toBeVisible();
    await button(page, 'Pronto').click();
    await expect(page.getByLabel('Vez de Bia')).toBeVisible();
    await expect(page.getByLabel('Tempo restante: 0:10')).toBeVisible();
  });
});
