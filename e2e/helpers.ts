import { expect, type Page } from '@playwright/test';

/** Abre a tela inicial e espera o banco local ficar pronto. */
export async function openHome(page: Page) {
  await page.goto('/');
  await expect(page.getByText('Iniciar sessão')).toBeVisible({ timeout: 60_000 });
}

/** Cria uma sessão pela interface e espera o menu principal. */
export async function createSession(page: Page, name: string, players: string[]) {
  await page.getByText('Iniciar sessão').click();
  const input = page.getByLabel('Nome do novo jogador');
  await expect(input).toBeVisible();
  if (name) await page.getByLabel('Nome da sessão').fill(name);
  for (const player of players) {
    await input.fill(player);
    await input.press('Enter');
    // Espera o campo limpar antes do próximo nome, senão um nome pode se perder.
    await expect(input).toHaveValue('');
  }
  await page.getByRole('button', { name: 'Começar sessão' }).click();
  await expect(page.getByRole('tab', { name: 'Jogar' }).filter({ visible: true })).toBeVisible();
}

/**
 * Texto visível na tela. Na web, telas anteriores da pilha continuam montadas
 * (ocultas), então o mesmo texto pode existir mais de uma vez no DOM.
 */
export function visibleText(page: Page, text: string | RegExp) {
  return page.getByText(text).filter({ visible: true });
}

/** Abre uma aba do menu da sessão: Jogar, Ferramentas ou Sessão (RF-01.13). */
export async function openMenuTab(page: Page, name: 'Jogar' | 'Ferramentas' | 'Sessão') {
  await page.getByRole('tab', { name, exact: true }).filter({ visible: true }).click();
}
