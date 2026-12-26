import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, createSession, openHome, openRules, visibleText } from './helpers';

const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).filter({ visible: true });

test('timer usa a duração salva e volta pausado à partida (RF-04.6, RF-04.15)', async ({
  page,
}) => {
  await page.clock.install();
  await openHome(page);
  await createSession(page, 'Mesa', ['Ana', 'Bia']);
  await button(page, OFFLINE).click();
  await openRules(page);
  await page.getByRole('checkbox', { name: 'Usar timer por turno' }).click();
  await page.getByRole('radio', { name: 'Avisar e passar a vez' }).click();
  await button(page, 'Começar partida').click();
  await expect(page.getByLabel('Tempo restante: 1:00').filter({ visible: true })).toBeVisible();

  await button(page, 'Ajustes').click();
  await button(page, 'Diminuir tempo de cada turno').click();
  await button(page, 'Salvar').click();
  const ready = page.getByLabel('Tempo restante: 0:50').filter({ visible: true });
  await expect(ready).toBeVisible();

  // Abrir outra tela pausa: o tempo não anda lá e volta de onde parou.
  await button(page, 'Começar').click();
  await page.clock.fastForward(20_000);
  await button(page, 'Pausar').click();
  // O relógio do teste também anda sozinho: aceita alguns segundos a menos.
  const paused = page.getByLabel(/^Tempo restante: 0:(2\d|30)$/).filter({ visible: true });
  await expect(paused).toBeVisible();
  for (const [shortcut, inside] of [
    ['Ajustes', 'Mostrar a ordem'],
    ['Dados e moeda', 'Dados e moeda'],
  ]) {
    await button(page, 'Retomar').click();
    await button(page, shortcut).click();
    await expect(visibleText(page, inside).first()).toBeVisible();
    // "Dados e moeda" também é o texto do atalho na partida: só adianta o relógio depois
    // que a partida saiu de foco e o timer dela foi desmontado.
    await expect(page.getByLabel(/^Tempo restante/)).toHaveCount(0);
    await page.clock.fastForward(60_000);
    await expect(visibleText(page, 'Passe o celular para')).toHaveCount(0);
    await page.goBack();
    await expect(button(page, 'Retomar')).toBeVisible();
    await expect(paused).toBeVisible();
    await expect(page.getByLabel('Vez de Ana').filter({ visible: true })).toBeVisible();
  }

  // Duração nova em Ajustes: volta parado no tempo cheio.
  await button(page, 'Ajustes').click();
  await button(page, 'Diminuir tempo de cada turno').click();
  await button(page, 'Salvar').click();
  const shorter = page.getByLabel('Tempo restante: 0:40').filter({ visible: true });
  await expect(shorter).toBeVisible();

  await button(page, 'Começar').click();
  await page.clock.fastForward(41_000);
  await expect(visibleText(page, 'Passe o celular para')).toBeVisible();
  await button(page, 'Pronto').click();
  await expect(page.getByLabel('Vez de Bia').filter({ visible: true })).toBeVisible();
  await expect(shorter).toBeVisible();
});
