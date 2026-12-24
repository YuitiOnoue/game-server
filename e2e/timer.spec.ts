import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { OFFLINE, createSession, openHome, openMenuTab, openRules, visibleText } from './helpers';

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
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Timer').click();
    await expect(page.getByLabel('Tempo restante: 1:00')).toBeVisible();
    await button(page, 'Diminuir duração').click();
    await expect(page.getByLabel('Tempo restante: 0:50')).toBeVisible();

    await button(page, 'Começar').click();
    await page.clock.fastForward(10_000);
    await expect(page.getByLabel('Tempo restante: 0:40')).toBeVisible();
    // Correndo, só "Pausar"; "Reiniciar" aparece com o tempo parado (RF-04.15).
    await expect(button(page, 'Reiniciar')).toHaveCount(0);
    await button(page, 'Pausar').click();
    await expect(button(page, 'Reiniciar')).toBeVisible();
    await page.clock.fastForward(10_000);
    await expect(page.getByLabel('Tempo restante: 0:40')).toBeVisible();
    await button(page, 'Retomar').click();
    await page.clock.fastForward(41_000);
    await expect(visibleText(page, 'Tempo esgotado!')).toBeVisible();
    await expect(button(page, 'Pausar')).toHaveCount(0);
    await expect(button(page, 'Retomar')).toHaveCount(0);
    await button(page, 'Reiniciar').click();
    await expect(page.getByLabel('Tempo restante: 0:50')).toBeVisible();
    // Reiniciar com o tempo pausado também volta ao tempo cheio, já correndo.
    await page.clock.fastForward(10_000);
    await button(page, 'Pausar').click();
    await button(page, 'Reiniciar').click();
    await expect(page.getByLabel('Tempo restante: 0:50')).toBeVisible();
    await expect(button(page, 'Pausar')).toBeVisible();
  });

  test('por jogador: passa a vez, desconta de quem joga e avisa quando acaba', async ({ page }) => {
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Timer').click();
    await page.getByRole('radio', { name: 'Por jogador' }).click();
    for (let i = 0; i < 5; i++) await button(page, 'Diminuir duração').click();
    await expect(page.getByLabel('duração: 0:10')).toBeVisible();
    await button(page, 'Começar relógio').click();
    await expect(page.getByLabel('Vez de Ana')).toBeVisible();

    await button(page, 'Começar').click();
    await page.clock.fastForward(4_000);
    await expect(page.getByLabel('Ana: 0:06', { exact: true })).toBeVisible();
    await button(page, 'Próximo').click();
    await expect(page.getByLabel('Vez de Bia')).toBeVisible();
    await page.clock.fastForward(11_000);
    await expect(page.getByLabel('Bia: 0:00', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Tempo esgotado: Bia.', { exact: true })).toBeVisible();
    // Só avisa: a roda continua (RF-04.7).
    await button(page, 'Próximo').click();
    await expect(page.getByLabel('Vez de Ana')).toBeVisible();
    await expect(page.getByLabel('Ana: 0:06', { exact: true })).toBeVisible();

    // Ao sair e voltar, o relógio volta pausado de onde parou.
    await page.clock.fastForward(1_000);
    await page.goBack();
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Timer').click();
    await expect(page.getByLabel('Ana: 0:05', { exact: true })).toBeVisible();
    await expect(button(page, 'Retomar')).toBeVisible();

    // "Voltar" descarta o relógio e volta para a configuração, com confirmação (RF-04.14).
    await button(page, 'Voltar para a configuração').click();
    await expect(visibleText(page, 'Voltar para a configuração?')).toBeVisible();
    await button(page, 'Voltar').last().click();
    await expect(button(page, 'Começar relógio')).toBeVisible();
  });

  test('por jogador com "resetar ao passar": quem passa volta ao tempo inicial (RF-04.11)', async ({
    page,
  }) => {
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Timer').click();
    await page.getByRole('radio', { name: 'Por jogador' }).click();
    await page.getByRole('checkbox', { name: 'Resetar o tempo ao passar a vez' }).click();
    await button(page, 'Começar relógio').click();
    await button(page, 'Começar').click();
    await page.clock.fastForward(20_000);
    await expect(page.getByLabel('Ana: 0:40', { exact: true })).toBeVisible();
    await button(page, 'Próximo').click();
    await expect(page.getByLabel('Ana: 1:00', { exact: true })).toBeVisible();
  });

  test('por time: sem sorteio leva ao sorteio e volta; desconta o tempo de cada time (RF-04.16)', async ({
    page,
  }) => {
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Timer').click();
    await page.getByRole('radio', { name: 'Por time' }).click();
    await expect(visibleText(page, /usa os times do último sorteio/)).toBeVisible();
    await expect(button(page, 'Começar relógio')).toHaveCount(0);

    // "Sortear times" leva ao sorteio e o resultado volta para o Timer.
    await button(page, 'Sortear times').click();
    await button(page, 'Sortear').click();
    await button(page, 'Voltar para o Timer').click();
    await expect(page.getByRole('radio', { name: 'Por time' })).toBeChecked();
    await expect(page.getByRole('radio', { name: 'Ordem dos times' })).toBeChecked();
    for (let i = 0; i < 5; i++) await button(page, 'Diminuir duração').click();
    await button(page, 'Começar relógio').click();
    await expect(page.getByLabel('Vez de Time 1')).toBeVisible();

    await button(page, 'Começar').click();
    await page.clock.fastForward(4_000);
    await expect(page.getByLabel('Time 1: 0:06', { exact: true })).toBeVisible();
    await button(page, 'Próximo').click();
    await expect(page.getByLabel('Vez de Time 2')).toBeVisible();
    await page.clock.fastForward(11_000);
    await expect(page.getByLabel('Tempo esgotado: Time 2.', { exact: true })).toBeVisible();
    // Só avisa: a vez continua passando (RF-04.7).
    await button(page, 'Próximo').click();
    await expect(page.getByLabel('Vez de Time 1')).toBeVisible();

    // Ao sair e voltar, o relógio por time volta pausado de onde parou.
    await page.goBack();
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Timer').click();
    await expect(page.getByLabel('Time 1: 0:06', { exact: true })).toBeVisible();
    await expect(button(page, 'Retomar')).toBeVisible();
  });

  test('relógio de xadrez: ritmo, incremento e tempo esgotado (RF-04.10, RF-04.13)', async ({
    page,
  }) => {
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Timer').click();
    await page.getByRole('radio', { name: 'Relógio de xadrez' }).click();
    await page.getByRole('radio', { name: '1 minutos mais 0 segundos' }).click();
    await button(page, 'Aumentar incremento').click();
    await expect(page.getByLabel('incremento: 1 s')).toBeVisible();
    await button(page, 'Começar relógio').click();

    const top = page.getByRole('button', { name: /^Lado de cima/ });
    const bottom = page.getByRole('button', { name: /^Lado de baixo/ });
    await expect(page.getByLabel('Lado de cima: 1:00')).toBeVisible();
    // O primeiro toque (de quem joga de pretas) começa o tempo do outro lado.
    await top.click();
    await page.clock.fastForward(5_000);
    await expect(page.getByLabel('Lado de baixo: 0:55')).toBeVisible();
    await bottom.click();
    await expect(page.getByLabel('Lado de baixo: 0:56')).toBeVisible();
    await page.clock.fastForward(10_000);
    await expect(page.getByLabel('Lado de cima: 0:50')).toBeVisible();

    await button(page, 'Pausar').click();
    await expect(button(page, 'Retomar')).toBeVisible();
    await button(page, 'Retomar').click();
    await page.clock.fastForward(51_000);
    await expect(page.getByLabel('Lado de cima: 0:00.0')).toBeVisible();
    await expect(visibleText(page, 'Tempo esgotado')).toBeVisible();

    await button(page, 'Reiniciar').click();
    await button(page, 'Reiniciar').last().click();
    await expect(page.getByLabel('Lado de cima: 1:00')).toBeVisible();
    // Antes de começar, "Voltar" leva direto para a configuração (RF-04.14).
    await button(page, 'Voltar para a configuração (1 | 1)').click();
    await expect(button(page, 'Começar relógio')).toBeVisible();
  });

  test('relógio de xadrez: voltar com o tempo correndo vai para a configuração (RF-04.14)', async ({
    page,
  }) => {
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Timer').click();
    await page.getByRole('radio', { name: 'Relógio de xadrez' }).click();
    await button(page, 'Começar relógio').click();
    await page.getByRole('button', { name: /^Lado de cima/ }).click();
    await page.clock.fastForward(2_000);

    // A seta do topo também volta para a configuração, pedindo confirmação.
    await page.goBack();
    await expect(visibleText(page, 'Voltar para a configuração?')).toBeVisible();
    await button(page, 'Cancelar').click();
    await expect(button(page, 'Pausar')).toBeVisible();

    // Um toque em "Voltar" e a confirmação bastam: o relógio não reaparece pausado.
    await button(page, 'Voltar para a configuração (5 | 0)').click();
    await button(page, 'Voltar').last().click();
    await expect(button(page, 'Começar relógio')).toBeVisible();
    await page.clock.fastForward(1_000);
    await expect(button(page, 'Começar relógio')).toBeVisible();
    await expect(button(page, 'Retomar')).toHaveCount(0);
  });

  test('timer por turno na partida passa a vez sozinho (RF-04.6)', async ({ page }) => {
    await button(page, OFFLINE).click();
    await openRules(page);
    await page.getByRole('checkbox', { name: 'Usar timer por turno' }).click();
    for (let i = 0; i < 5; i++) await button(page, 'Diminuir tempo de cada turno').click();
    await page.getByRole('radio', { name: 'Avisar e passar a vez' }).click();
    await button(page, 'Começar partida').click();

    await expect(page.getByLabel('Vez de Ana')).toBeVisible();
    await expect(page.getByLabel('Tempo restante: 0:10')).toBeVisible();
    // RF-04.15: só corre depois de "Começar".
    await button(page, 'Começar').click();
    await page.clock.fastForward(11_000);
    await expect(visibleText(page, 'Passe o celular para')).toBeVisible();
    await button(page, 'Pronto').click();
    await expect(page.getByLabel('Vez de Bia')).toBeVisible();
    await expect(page.getByLabel('Tempo restante: 0:10')).toBeVisible();
  });
});
