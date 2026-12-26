import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';
import { createSession, openHome, openMenuTab, visibleText } from './helpers';

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true }).filter({ visible: true });
}

/** Gira e adianta o relógio falso até o fim da animação (2,5 s). */
async function spin(page: Page): Promise<string> {
  await button(page, 'Girar').click();
  await page.clock.runFor(3000);
  const result = page.getByLabel(/^Resultado da roleta: /).filter({ visible: true });
  await expect(result).toBeVisible();
  return ((await result.getAttribute('aria-label')) ?? '').replace('Resultado da roleta: ', '');
}

test.describe('Roleta (RF-06.3, RF-06.4)', () => {
  test.beforeEach(async ({ page }) => {
    // Relógio falso: o teste não espera a animação do giro.
    await page.clock.install();
    await openHome(page);
    await createSession(page, 'Noite', ['Ana', 'Bia', 'Caio']);
    await openMenuTab(page, 'Ferramentas');
    await button(page, 'Roleta').click();
  });

  test('gira com os jogadores e sem reposição tira quem já saiu', async ({ page }) => {
    const first = await spin(page);
    expect(['Ana', 'Bia', 'Caio']).toContain(first);

    await page.getByRole('checkbox', { name: /Retirar da roleta a opção sorteada/ }).click();
    await expect(visibleText(page, 'Restam 3 de 3 opções.')).toBeVisible();
    const seen = new Set<string>();
    for (let i = 0; i < 3; i++) seen.add(await spin(page));
    expect(seen.size).toBe(3);
    await expect(visibleText(page, /Todas as opções já saíram/)).toBeVisible();
    await expect(button(page, 'Girar')).toBeDisabled();
    await button(page, 'Reiniciar roleta').click();
    await expect(visibleText(page, 'Restam 3 de 3 opções.')).toBeVisible();

    // Os giros entram no histórico da sessão.
    await button(page, 'Histórico da roleta').click();
    await expect(
      page
        .getByLabel(`Roleta (Jogadores): ${first}`, { exact: true })
        .filter({ visible: true })
        .first(),
    ).toBeVisible();
  });

  test('a última fatia conserva a cor de quem ainda não saiu (RF-01.15)', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    const disc = page.getByLabel(/^Roleta com \d+ opções$/);
    await expect(disc.locator('svg path')).toHaveCount(3);
    await page.getByRole('checkbox', { name: /Retirar da roleta a opção sorteada/ }).click();
    await page.evaluate(() => {
      Math.random = () => 0;
    });
    expect(await spin(page)).toBe('Ana');
    expect(await spin(page)).toBe('Bia');
    await expect(disc.locator('svg path').first()).toHaveAttribute('fill', '#C2410C');
    expect(await spin(page)).toBe('Caio');
    await expect(disc.locator('svg circle').first()).toHaveAttribute('fill', '#0F766E');
    await expect(
      page.getByLabel('Resultado da roleta: Caio').getByTestId('inline-player-color-mark'),
    ).toHaveCSS('color', 'rgb(0, 184, 148)');
  });

  test('cria, usa, edita e exclui uma lista', async ({ page }) => {
    await button(page, 'Nova lista').click();
    await page.getByLabel('Nome da lista').fill('Comida');
    for (let i = 4; i > 2; i--) await button(page, 'Diminuir quantidade de opções').click();
    await page.getByLabel('Opção 1').fill('Pizza');
    await page.getByLabel('Opção 2').fill('Sushi');
    await button(page, 'Criar lista').click();

    await expect(page.getByRole('radio', { name: 'Comida' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(['Pizza', 'Sushi']).toContain(await spin(page));

    await button(page, 'Editar lista').click();
    await button(page, 'Excluir lista').click();
    await button(page, 'Excluir').click();
    await expect(page.getByRole('radio', { name: 'Comida' })).toHaveCount(0);
    await expect(page.getByLabel('Roleta com 3 opções')).toBeVisible();
  });

  test('gira com as letras de A a Z sem repetir (RF-06.14)', async ({ page }) => {
    await page.getByRole('radio', { name: 'Letras' }).click();
    await page.getByRole('checkbox', { name: /Retirar da roleta a opção sorteada/ }).click();
    await expect(visibleText(page, 'Restam 26 de 26 opções.')).toBeVisible();
    const letter = await spin(page);
    expect(letter).toMatch(/^[A-Z]$/);
    await expect(visibleText(page, 'Restam 25 de 26 opções.')).toBeVisible();
    await button(page, 'Histórico da roleta').click();
    await expect(visibleText(page, `Roleta (Letras): ${letter}`).first()).toBeVisible();
    await expect(visibleText(page, 'Histórico da roleta').first()).toBeVisible();
  });
});
